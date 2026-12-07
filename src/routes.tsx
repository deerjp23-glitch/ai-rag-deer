import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';

/**
 * 6 条路由的占位实现（T00 验收：`#/` 到 `#/about` 均可直达）。
 * 页面文件由各自 owner 实现后，把 element 换成对应页面组件即可，路径不要改：
 *   /         Landing      ← T22
 *   /app      Workspace    ← T17
 *   /library  Library      ← T18
 *   /benchmark Benchmark   ← T21
 *   /settings Settings     ← T20
 *   /about    About        ← T22
 */
const ROUTES = [
  { path: '/', label: '首页', owner: 'T22' },
  { path: '/app', label: '工作台', owner: 'T17' },
  { path: '/library', label: '文档库', owner: 'T18' },
  { path: '/benchmark', label: '评测台', owner: 'T21' },
  { path: '/settings', label: '设置', owner: 'T20' },
  { path: '/about', label: '架构说明', owner: 'T22' },
] as const;

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <header className="border-b border-white/10">
        <nav
          aria-label="主导航"
          className="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-6 py-4"
        >
          <Link to="/" className="mr-4 text-sm font-semibold tracking-wide text-white">
            LocalMind
          </Link>
          {ROUTES.map((route) => (
            <NavLink
              key={route.path}
              to={route.path}
              end={route.path === '/'}
              className={({ isActive }) =>
                clsx(
                  'rounded px-3 py-1.5 text-sm',
                  isActive ? 'bg-cyan-400/15 text-cyan-200' : 'text-slate-400 hover:text-slate-100',
                )
              }
            >
              {route.label}
            </NavLink>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}

function PagePlaceholder({ label, owner }: { label: string; owner: string }) {
  const { pathname } = useLocation();
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-16">
      <p className="font-mono text-xs tracking-[0.2em] text-cyan-300 uppercase">
        LocalMind · M0 骨架
      </p>
      <h1 className="text-3xl font-semibold text-slate-50">{label}</h1>
      <p className="text-slate-400">
        路由{' '}
        <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-cyan-200">
          {pathname}
        </code>{' '}
        已就绪，页面实现由 <strong className="text-slate-200">{owner}</strong> 交付。
      </p>
      <Link
        to="/"
        className="w-fit rounded-md border border-cyan-400/40 px-4 py-2 text-sm text-cyan-200 hover:bg-cyan-400/10"
      >
        返回首页
      </Link>
    </main>
  );
}

function NotFound() {
  const { pathname } = useLocation();
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold text-slate-50">页面不存在</h1>
      <p className="text-slate-400">
        没有匹配到路由{' '}
        <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-cyan-200">
          {pathname}
        </code>
        。
      </p>
      <Link
        to="/"
        className="w-fit rounded-md border border-cyan-400/40 px-4 py-2 text-sm text-cyan-200 hover:bg-cyan-400/10"
      >
        返回首页
      </Link>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Shell>
      <Routes>
        {ROUTES.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={<PagePlaceholder label={route.label} owner={route.owner} />}
          />
        ))}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Shell>
  );
}

export { ROUTES };
