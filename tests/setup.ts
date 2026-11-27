import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => cleanup());

// next/navigation stand-ins for component tests (no Next router in jsdom).
const nav = { pathname: '/dashboard', search: new URLSearchParams(), push: vi.fn(), replace: vi.fn() };
export const testNav = nav;

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => nav.search,
  useRouter: () => ({
    push: (u: string) => {
      nav.push(u);
      const [p, q] = u.split('?');
      nav.pathname = p;
      nav.search = new URLSearchParams(q ?? '');
    },
    replace: (u: string) => {
      nav.replace(u);
      const [p, q] = u.split('?');
      nav.pathname = p;
      nav.search = new URLSearchParams(q ?? '');
    },
    back: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock('next/link', async () => {
  const React = await import('react');
  return {
    default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => React.createElement('a', { href, ...rest }, children),
  };
});
