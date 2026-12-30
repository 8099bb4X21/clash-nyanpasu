import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import '@/assets/styles/tailwind.css'
import '@nyanpasu/theme/styles/theme.css'
import { page } from 'vitest/browser'
import { ScrollArea } from '@nyanpasu/ui/scroll-area'
import { SharedTooltip } from '@nyanpasu/ui/shared-tooltip'
import { SnackbarProvider } from '@nyanpasu/ui/snackbar'
import { TooltipProvider } from '@nyanpasu/ui/tooltip'
import { ImportUrlProvider } from '@/components/profile-import/import-url-provider'
import { BlockTaskProvider } from '@/components/providers/block-task-provider'
import ContextMenuProvider from '@/components/providers/context-menu-provider'
import ProfilesDndProvider from '@/pages/(main)/main/profiles/_modules/profiles-dnd-provider'
import ProfilesLayoutProvider from '@/pages/(main)/main/profiles/_modules/profiles-layout-provider'
import ProfilesHeader from '@/pages/(main)/main/profiles/$type/_modules/profiles-header'
import ProfilesList from '@/pages/(main)/main/profiles/$type/_modules/profiles-list'
import { m } from '@/paraglide/messages'
import type { ProfileItem_Serialize } from '@nyanpasu/rpc/types'
import { QueryClient } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { mockIPC } from '@tauri-apps/api/mocks'
import { TestQueryProvider } from './query-provider'

vi.hoisted(() => {
  vi.stubGlobal('isTauri', true)
})
vi.mock('@/pages/(main)/main/profiles/$type/index', () => ({
  Route: { useParams: () => ({ type: 'profile' }) },
}))
vi.mock('@/utils/notification', () => ({ message: vi.fn(), ask: vi.fn() }))

vi.mock('@/components/providers/theme-provider', async () => {
  const { themeOf } = await import('./theme-backend')
  const themePalette = themeOf('#1867C0')
  return {
    useExperimentalThemeContext: () => ({
      themePalette,
    }),
  }
})

type ConfigProfile = Extract<ProfileItem_Serialize, { type: 'config' }>

const remoteProfile = (
  uid: string,
  name: string,
  extra: { updateInterval?: number; overage?: boolean } = {},
): ConfigProfile => ({
  type: 'config',
  uid,
  name,
  config: {
    type: 'file',
    transforms: [],
    source: {
      type: 'remote',
      file: `${uid}.yaml`,
      url: `https://example.com/${uid}`,
      updated_at: 1780000000,
      option: {
        with_proxy: false,
        self_proxy: false,
        update_interval_minutes: extra.updateInterval ?? 0,
      },
      subscription: {
        upload: 4 * 1024 ** 3,
        download: extra.overage ? 6 * 1024 ** 3 : 60 * 1024 ** 3,
        total: extra.overage ? 10 * 1024 ** 3 : 200 * 1024 ** 3,
        expire: 1800000000,
      },
    },
  },
})

test('profile cards share one compact size without clipping their content', async ({
  onTestFinished,
}) => {
  await page.viewport(1400, 900)
  vi.stubGlobal('isTauri', true)
  const items: ProfileItem_Serialize[] = [
    {
      ...remoteProfile('active', 'Active remote profile', {
        updateInterval: 120,
        overage: true,
      }),
      config: {
        type: 'file',
        transforms: ['t1', 't2'],
        source: {
          type: 'remote',
          file: 'active.yaml',
          url: 'https://example.com/active',
          updated_at: 1780000000,
          option: {
            with_proxy: false,
            self_proxy: false,
            update_interval_minutes: 120,
          },
          subscription: {
            upload: 6 * 1024 ** 3,
            download: 6 * 1024 ** 3,
            total: 10 * 1024 ** 3,
            expire: 1800000000,
          },
        },
      },
    },
    {
      uid: 't1',
      name: 'Transform 1',
      type: 'transform',
      transform: {
        type: 'script',
        runtime: 'javascript',
        source: {
          type: 'local',
          binding: { type: 'managed', file: 't1.js' },
        },
      },
    },
    {
      uid: 't2',
      name: 'Transform 2',
      type: 'transform',
      transform: {
        type: 'overlay',
        source: {
          type: 'local',
          binding: { type: 'managed', file: 't2.yaml' },
        },
      },
    },
    {
      type: 'config',
      uid: 'composition',
      name: 'Composition profile',
      config: {
        type: 'composition',
        base: 'comp-base',
        extend_proxies_from: ['comp-first'],
        transforms: ['t1', 't2'],
      },
    },
    remoteProfile('comp-base', 'Quota Base'),
    remoteProfile('comp-first', 'Quota First'),
    remoteProfile('idle-a', 'Idle remote profile A'),
    remoteProfile('idle-b', 'Idle remote profile B'),
    remoteProfile('idle-c', 'Idle remote profile C'),
    remoteProfile('idle-d', 'Idle remote profile D'),
  ]
  mockIPC(
    (command, args) => {
      const wire = args as { method: string }
      const method = command === 'call_rpc' ? wire.method : command
      if (method === 'get_storage_item') return { value: null, revision: 0 }
      if (method === 'get_profiles' || method === 'get_profiles_listing')
        return {
          current: 'active',
          items,
          global_transforms: ['active', 'composition'],
          valid: [],
        }
      throw new Error(`Unexpected RPC ${method}`)
    },
    { shouldMockEvents: true },
  )
  const queries = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  // Models the user's window: ~1024 logical px at 150% display scaling,
  // minus the app nav (~64), the 224px profiles sidebar, the list's own
  // p-2 (16) and the scrollbar (~17) — the grid gets ~703px, which must
  // fit three 216px-minimum cards.
  const container = document.createElement('div')
  container.style.width = '703px'
  container.className =
    'bg-surface-container-low dark:bg-surface text-on-surface'
  document.body.append(container)
  const root = createRoot(container)
  const route = createRootRoute({
    component: () => (
      <TestQueryProvider client={queries}>
        <BlockTaskProvider>
          <TooltipProvider>
            <SharedTooltip>
              <ImportUrlProvider>
                <SnackbarProvider>
                  <ContextMenuProvider>
                    <ProfilesLayoutProvider>
                      <ProfilesDndProvider>
                        <ScrollArea>
                          <ProfilesHeader />
                          <ProfilesList className="p-4 pt-0" />
                        </ScrollArea>
                      </ProfilesDndProvider>
                    </ProfilesLayoutProvider>
                  </ContextMenuProvider>
                </SnackbarProvider>
              </ImportUrlProvider>
            </SharedTooltip>
          </TooltipProvider>
        </BlockTaskProvider>
      </TestQueryProvider>
    ),
  })
  const router = createRouter({
    routeTree: route,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  root.render(<RouterProvider router={router} />)
  onTestFinished(() => {
    root.unmount()
    container.remove()
    queries.clear()
    vi.unstubAllGlobals()
  })

  const card = (uid: string) =>
    container.querySelector<HTMLElement>(`[data-profile-uid="${uid}"]`)!
  const content = (uid: string) =>
    card(uid).querySelector<HTMLElement>(
      '[data-slot="profile-card-title"] + div',
    )!
  await expect.poll(() => card('active')).not.toBeNull()
  await expect.poll(() => card('idle-a')).not.toBeNull()
  await expect.poll(() => card('composition')).not.toBeNull()

  const active = card('active').getBoundingClientRect()
  const idle = card('idle-a').getBoundingClientRect()
  expect(active.width).toBeGreaterThanOrEqual(216)
  // Typical cards sit at the 176px shared height; a heavy card grows.
  expect(active.height).toBeGreaterThanOrEqual(176)
  expect(idle.height).toBe(176)
  expect(idle.width).toBe(active.width)

  // The user's resolution fits exactly three cards per row.
  const firstRow = ['active', 'composition', 'comp-base'].map((uid) =>
    card(uid).getBoundingClientRect(),
  )
  expect(firstRow[0].top).toBe(firstRow[1].top)
  expect(firstRow[1].top).toBe(firstRow[2].top)
  expect(firstRow[0].left).toBeLessThan(firstRow[1].left)
  expect(firstRow[1].left).toBeLessThan(firstRow[2].left)
  expect(card('comp-first').getBoundingClientRect().top).toBeGreaterThan(
    firstRow[0].top,
  )

  // The footer's buttons keep sharing one row at the narrowest width.
  const footer = card('idle-a').querySelector<HTMLElement>(
    '[data-slot="profile-card-footer"]',
  )!
  expect(footer.scrollHeight).toBeLessThanOrEqual(footer.clientHeight + 1)
  expect(footer.scrollWidth).toBeLessThanOrEqual(footer.clientWidth + 1)

  // A composition is at least the shared height and grows with its members.
  const composition = card('composition').getBoundingClientRect()
  expect(composition.height).toBeGreaterThanOrEqual(176)
  expect(content('active').scrollHeight).toBeLessThanOrEqual(
    content('active').clientHeight,
  )
  expect(content('idle-a').scrollHeight).toBeLessThanOrEqual(
    content('idle-a').clientHeight,
  )
  expect(content('composition').scrollHeight).toBeLessThanOrEqual(
    content('composition').clientHeight,
  )

  expect(container.querySelector('[data-slot="page-title"]')).toBeNull()
  expect(
    card('idle-a').querySelector(`[aria-label="${m.profile_active_title()}"]`)
      ?.textContent,
  ).toContain(m.profile_active_action())
  expect(
    card('active').querySelector(
      `[aria-label="${m.profile_deactivate_title()}"]`,
    )?.textContent,
  ).toContain(m.profile_deactivate_action())
})
