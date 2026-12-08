import * as ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * 分层守卫（02 §2.1）：
 * - **R2**：`src/domain/**` 源码中不得出现 `window` / `document` / `React` / `indexedDB`；
 * - **R6**：`src/pages|components|usecases|stores` 中不得出现 `kind === 'proxy'` /
 *   `providerId ===` 之类 provider 条件分支（只允许在 `infra/llm/registry.ts`）。
 *
 * 实现说明：源码用 Vite 的 `import.meta.glob(?raw)` 读入，再交给 TypeScript AST 判定，
 * 因此不会误伤注释/字符串/`chunkDocument` 这类命名，也不需要 fs/DOM。
 */
const SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const TEST_FILE = /\.test\.(?:ts|tsx)$/;
const FORBIDDEN_GLOBALS = new Set(['window', 'document', 'indexedDB', 'React']);
const PROVIDER_KINDS = new Set(['proxy', 'openai-compat']);
const UI_LAYERS = ['/src/pages/', '/src/components/', '/src/usecases/', '/src/stores/'];
const L1_LAYERS = ['/src/pages/', '/src/components/', '/src/stores/'];
const COMPARISONS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
]);

function scriptKind(file: string): ts.ScriptKind {
  return file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
}

function lineOf(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

function describeHit(file: string, sf: ts.SourceFile, node: ts.Node, message: string): string {
  return `${file}:${lineOf(sf, node)} ${message}`;
}

/** 属性名、声明名、导入绑定不是「使用全局」，跳过。 */
function isMemberOrBindingName(node: ts.Identifier): boolean {
  const parent = node.parent;
  if (!parent) return false;

  if (ts.isQualifiedName(parent)) return parent.right === node;
  if (ts.isBindingElement(parent) && parent.name === node) return true;
  if (
    ts.isImportSpecifier(parent) ||
    ts.isImportClause(parent) ||
    ts.isNamespaceImport(parent) ||
    ts.isExportSpecifier(parent)
  ) {
    return true;
  }
  if (
    ts.isPropertyAccessExpression(parent) ||
    ts.isPropertyAssignment(parent) ||
    ts.isPropertyDeclaration(parent) ||
    ts.isPropertySignature(parent) ||
    ts.isMethodDeclaration(parent) ||
    ts.isMethodSignature(parent) ||
    ts.isGetAccessorDeclaration(parent) ||
    ts.isSetAccessorDeclaration(parent) ||
    ts.isEnumMember(parent)
  ) {
    return parent.name === node;
  }
  return false;
}

function isReactModule(moduleName: string): boolean {
  return moduleName === 'react' || moduleName === 'react-dom' || moduleName.startsWith('react/');
}

/** R2：返回领域层文件里所有「碰到浏览器全局 / React」的位置。 */
function scanDomainGlobals(file: string, code: string): string[] {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, scriptKind(file));
  const hits: string[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && FORBIDDEN_GLOBALS.has(node.text) && !isMemberOrBindingName(node)) {
      hits.push(describeHit(file, sf, node, `领域层不得使用 "${node.text}"`));
    }

    // globalThis.window / globalThis.document 的成员名不会被上面的标识符规则覆盖
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'globalThis' &&
      FORBIDDEN_GLOBALS.has(node.name.text)
    ) {
      hits.push(describeHit(file, sf, node, `领域层不得使用 "globalThis.${node.name.text}"`));
    }

    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const moduleName = node.moduleSpecifier.text;
      if (isReactModule(moduleName)) {
        hits.push(describeHit(file, sf, node, `领域层不得从 "${moduleName}" 导入`));
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
}

function isProviderLiteral(node: ts.Node): node is ts.StringLiteral {
  return ts.isStringLiteral(node) && PROVIDER_KINDS.has(node.text);
}

function isKindAccess(node: ts.Node): boolean {
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text === 'kind' || node.name.text === 'providerId';
  }
  return ts.isIdentifier(node) && (node.text === 'kind' || node.text === 'providerId');
}

/** R1：L1 不得直接 import L4（`infra/`）。 */
function isInfraModule(moduleName: string): boolean {
  return moduleName.startsWith('@/infra') || /(^|\/)infra(\/|$)/.test(moduleName);
}

function scanL1InfraImports(file: string, code: string): string[] {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, scriptKind(file));
  const hits: string[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const moduleName = node.moduleSpecifier.text;
      if (isInfraModule(moduleName)) {
        hits.push(
          describeHit(
            file,
            sf,
            node,
            `L1 不得直接 import L4 "${moduleName}"（应经 usecase/store）`,
          ),
        );
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
}

function isProviderIdAccess(node: ts.Node): boolean {
  if (ts.isPropertyAccessExpression(node)) return node.name.text === 'providerId';
  return ts.isIdentifier(node) && node.text === 'providerId';
}

/** R6：返回表现/应用层里所有 provider 条件分支。 */
function scanProviderBranches(file: string, code: string): string[] {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, scriptKind(file));
  const hits: string[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isBinaryExpression(node) && COMPARISONS.has(node.operatorToken.kind)) {
      const { left, right } = node;
      if (
        (isProviderLiteral(right) && isKindAccess(left)) ||
        (isProviderLiteral(left) && isKindAccess(right))
      ) {
        hits.push(describeHit(file, sf, node, '不得按 kind 逐项判断 provider（应走 LLMRegistry）'));
      }
      if (isProviderIdAccess(left) || isProviderIdAccess(right)) {
        hits.push(describeHit(file, sf, node, '不得直接比较 providerId（应走 LLMRegistry）'));
      }
    }

    if (ts.isCaseClause(node) && isProviderLiteral(node.expression)) {
      const switchStatement = node.parent.parent;
      if (ts.isSwitchStatement(switchStatement) && isKindAccess(switchStatement.expression)) {
        hits.push(
          describeHit(file, sf, node, '不得 switch 到具体 provider kind（应走 LLMRegistry）'),
        );
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
}

function filesUnder(prefixes: string[]): string[] {
  return Object.keys(SOURCES).filter(
    (file) => prefixes.some((prefix) => file.startsWith(prefix)) && !TEST_FILE.test(file),
  );
}

function scanAll(files: string[], scan: (file: string, code: string) => string[]): string[] {
  return files.flatMap((file) => scan(file, SOURCES[file] ?? ''));
}

describe('R1 · L1 不得直接 import L4 infra', () => {
  const l1Files = filesUnder(L1_LAYERS);

  it('src/{pages,components,stores} 不直接 import infra', () => {
    const violations = scanAll(l1Files, scanL1InfraImports);
    expect(violations, violations.join('\n')).toEqual([]);
  });

  it('守卫本身有效：合成样例能被抓出，组件内部 import 不会被误伤', () => {
    expect(
      scanL1InfraImports(
        '/src/pages/probe.ts',
        "import { openDb } from '@/infra/storage/idb';\nexport { openDb };",
      ),
    ).toHaveLength(1);
    expect(
      scanL1InfraImports(
        '/src/components/probe.ts',
        "import type { DocRepo } from '../../infra/storage/idb';\nexport type { DocRepo };",
      ),
    ).toHaveLength(1);
    expect(
      scanL1InfraImports(
        '/src/components/probe.ts',
        "import { Button } from '@/components/ui';\nexport { Button };",
      ),
    ).toEqual([]);
  });
});

describe('R2 · 领域层不得出现 window/document/React/indexedDB', () => {
  const domainFiles = filesUnder(['/src/domain/']);

  it('扫描范围覆盖领域层源码', () => {
    expect(domainFiles.length).toBeGreaterThan(0);
  });

  it('src/domain/** 源码干净', () => {
    const violations = scanAll(domainFiles, scanDomainGlobals);
    expect(violations, violations.join('\n')).toEqual([]);
  });

  it('守卫本身有效：合成样例能被抓出，正常领域代码不会被误伤', () => {
    expect(
      scanDomainGlobals('/src/domain/probe.ts', 'export const t = document.title;'),
    ).toHaveLength(1);
    expect(
      scanDomainGlobals(
        '/src/domain/probe.ts',
        "import { useState } from 'react';\nexport { useState };",
      ),
    ).toHaveLength(1);
    expect(
      scanDomainGlobals('/src/domain/probe.ts', 'export const t = globalThis.indexedDB;'),
    ).toHaveLength(1);
    // 命名与注释不应误伤
    expect(
      scanDomainGlobals(
        '/src/domain/document/chunker.ts',
        '// 领域层不接触 document\n/** 把 ParsedDoc 切块 */\nexport function chunkDocument(doc: Document): Chunk[] { return []; }',
      ),
    ).toEqual([]);
  });
});

describe('R6 · provider 条件分支只允许出现在 infra/llm/registry.ts', () => {
  const uiFiles = filesUnder(UI_LAYERS);

  it('src/{pages,components,usecases,stores} 无 provider 判断（目录建好后自动纳入扫描）', () => {
    const violations = scanAll(uiFiles, scanProviderBranches);
    expect(violations, violations.join('\n')).toEqual([]);
  });

  it('infra 中除 registry.ts 外不得按 provider 分支', () => {
    const infraFiles = filesUnder(['/src/infra/']).filter(
      (file) => !file.endsWith('/llm/registry.ts'),
    );
    const violations = scanAll(infraFiles, scanProviderBranches);
    expect(violations, violations.join('\n')).toEqual([]);
  });

  it('守卫本身有效：合成样例能被抓出，普通字符串比较不会被误伤', () => {
    expect(
      scanProviderBranches(
        '/src/components/probe.ts',
        "export const f = (kind: string) => kind === 'replay';",
      ),
    ).toEqual([]);
    expect(
      scanProviderBranches(
        '/src/components/probe.ts',
        "export const f = (kind: string) => kind === 'proxy';",
      ),
    ).toHaveLength(1);
    expect(
      scanProviderBranches(
        '/src/pages/probe.ts',
        "export const f = (providerId: string) => providerId === 'deepseek';",
      ),
    ).toHaveLength(1);
    expect(
      scanProviderBranches(
        '/src/stores/probe.ts',
        "export const f = (label: string) => label === 'proxy';",
      ),
    ).toEqual([]);
  });
});
