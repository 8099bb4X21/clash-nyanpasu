import { useEffect } from 'react'
import {
  proxyGroupFromRoute,
  rememberProxyGroup,
  rememberRoute,
} from '@/utils/route-memory'
import { useRuntime, useWindowLabel } from '@nyanpasu/platform/react'
import { useRouterState } from '@tanstack/react-router'

/**
 * Records the page the main window shows, so the next main window can reopen
 * it. `main.tsx` restores the record before the router reads the address.
 */
export default function RouteMemorySync() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const { bridge, platform } = useRuntime()
  const windowLabel = useWindowLabel()

  const remembers =
    bridge === 'tauri' &&
    platform.surface === 'desktop' &&
    windowLabel === 'main'

  useEffect(() => {
    if (!remembers) return

    rememberRoute(pathname)

    const proxyGroup = proxyGroupFromRoute(pathname)

    if (proxyGroup !== null) rememberProxyGroup(proxyGroup)
  }, [pathname, remembers])

  return null
}
