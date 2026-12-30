import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import RouteMemorySync from '@/components/providers/route-memory-sync'
import {
  LAST_PROXY_GROUP_STORAGE_KEY,
  LAST_ROUTE_STORAGE_KEY,
} from '@/utils/route-memory'
import type { WindowAdapter } from '@nyanpasu/platform'
import { PlatformProvider } from '@nyanpasu/platform/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'

const platform = { surface: 'desktop', clientOs: 'windows' } as const

const createWindow = (label: string): WindowAdapter => ({
  label: () => label,
  close: vi.fn().mockResolvedValue(undefined),
  show: vi.fn().mockResolvedValue(undefined),
  minimize: vi.fn().mockResolvedValue(undefined),
  maximize: vi.fn().mockResolvedValue(undefined),
  setAlwaysOnTop: vi.fn().mockResolvedValue(undefined),
  isMaximized: vi.fn().mockResolvedValue(false),
  isFullscreen: vi.fn().mockResolvedValue(false),
  toggleMaximize: vi.fn().mockResolvedValue(undefined),
  isMinimized: vi.fn().mockResolvedValue(false),
  theme: vi.fn().mockResolvedValue(null),
  setTheme: vi.fn().mockResolvedValue(undefined),
  onThemeChanged: vi.fn().mockResolvedValue(() => {}),
})

function createMemoryRouter(initial: string) {
  const root = createRootRoute({
    component: () => (
      <>
        <RouteMemorySync />
        <Outlet />
      </>
    ),
  })
  return createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: '/main/dashboard',
      }),
      createRoute({
        getParentRoute: () => root,
        path: '/main/proxies/group/$name',
      }),
      createRoute({
        getParentRoute: () => root,
        path: '/main/settings',
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [initial] }),
  })
}

test('the main window remembers the page it shows and each navigation', async ({
  onTestFinished,
}) => {
  localStorage.clear()
  onTestFinished(() => localStorage.clear())

  const router = createMemoryRouter('/main/dashboard')
  const view = await render(
    <PlatformProvider
      platform={platform}
      bridge="tauri"
      window={createWindow('main')}
    >
      <RouterProvider router={router} />
    </PlatformProvider>,
  )
  onTestFinished(() => view.unmount())

  await expect
    .poll(() => localStorage.getItem(LAST_ROUTE_STORAGE_KEY))
    .toBe('/main/dashboard')

  router.history.push('/main/proxies/group/group-a')
  await expect
    .poll(() => localStorage.getItem(LAST_ROUTE_STORAGE_KEY))
    .toBe('/main/proxies/group/group-a')
  await expect
    .poll(() => localStorage.getItem(LAST_PROXY_GROUP_STORAGE_KEY))
    .toBe('group-a')

  router.history.push('/main/settings')
  await expect
    .poll(() => localStorage.getItem(LAST_ROUTE_STORAGE_KEY))
    .toBe('/main/settings')
  expect(localStorage.getItem(LAST_PROXY_GROUP_STORAGE_KEY)).toBe('group-a')
})

test('other windows do not remember pages', async ({ onTestFinished }) => {
  localStorage.clear()
  onTestFinished(() => localStorage.clear())

  const router = createMemoryRouter('/main/dashboard')
  const view = await render(
    <PlatformProvider
      platform={platform}
      bridge="tauri"
      window={createWindow('editor-profile-a')}
    >
      <RouterProvider router={router} />
    </PlatformProvider>,
  )
  onTestFinished(() => view.unmount())

  await expect.poll(() => router.state.status).toBe('idle')
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(localStorage.getItem(LAST_ROUTE_STORAGE_KEY)).toBeNull()
  expect(localStorage.getItem(LAST_PROXY_GROUP_STORAGE_KEY)).toBeNull()
})
