import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { AppRoutes } from './routes';

describe('AppRoutes', () => {
  it.each([
    ['/', 'LocalMind'],
    ['/app', '工作台'],
    ['/library', '文档库'],
    ['/benchmark', '评测台'],
    ['/settings', '设置'],
    ['/about', '架构说明'],
  ])('renders %s', (path, heading) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  });
});
