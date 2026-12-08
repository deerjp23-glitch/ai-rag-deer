/**
 * G7：构建期资产准备。
 *
 * - 下载浏览器 embedding 模型到 `public/models/`（同源，避免运行时依赖第三方 CDN）；
 * - 检查 T23 生成的 seed 快照是否存在；不存在只警告，不阻塞不依赖示例库的构建。
 *
 * 用法：
 *   tsx scripts/prepare-assets.ts          # 缺什么补什么
 *   tsx scripts/prepare-assets.ts --check  # 只检查，不下载
 */
import { access, mkdir, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = process.cwd();
const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';
const MODEL_DIR = join(ROOT, 'public', 'models', ...MODEL_ID.split('/'));
const MODEL_BASE = `https://huggingface.co/${MODEL_ID}/resolve/main`;
const MODEL_FILES = [
  'config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'special_tokens_map.json',
  'onnx/model_quantized.onnx',
] as const;

const SEED_SNAPSHOT = join(ROOT, 'public', 'seed', 'index.snapshot.json');
const checkOnly = process.argv.includes('--check');

async function exists(file: string): Promise<boolean> {
  try {
    await access(file, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function prepareModel(): Promise<string[]> {
  const missing: string[] = [];

  for (const file of MODEL_FILES) {
    const target = join(MODEL_DIR, file);
    if (await exists(target)) {
      console.log(`✓ ${file}`);
      continue;
    }

    if (checkOnly) {
      missing.push(file);
      continue;
    }

    console.log(`↓ ${file}`);
    const res = await fetch(`${MODEL_BASE}/${file}`);
    if (!res.ok) {
      throw new Error(`下载失败 ${file}: HTTP ${res.status}`);
    }
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, Buffer.from(await res.arrayBuffer()));
  }

  return missing;
}

async function main(): Promise<void> {
  const missing = await prepareModel();
  if (missing.length > 0) {
    throw new Error(`模型文件缺失：${missing.join(', ')}；去掉 --check 重新运行`);
  }

  if (await exists(SEED_SNAPSHOT)) {
    console.log('✓ seed/index.snapshot.json');
  } else {
    console.warn('! 缺少 public/seed/index.snapshot.json；由 T23 生成，示例知识库在生成前不可用');
  }

  console.log(`模型目录：${MODEL_DIR}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
