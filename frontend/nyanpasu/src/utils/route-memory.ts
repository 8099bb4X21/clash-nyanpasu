/**
 * The last main-window page, remembered across window destruction so a new
 * main window can open where the old one left off.
 */
export const LAST_ROUTE_STORAGE_KEY = 'main-last-route' as const

/** The last proxy group shown in the main window. */
export const LAST_PROXY_GROUP_STORAGE_KEY = 'main-last-proxy-group' as const

const MAIN_ENTRY_PATH = '/main'

const PROXY_GROUP_PATH_PREFIX = `${MAIN_ENTRY_PATH}/proxies/group/`

// `/main` and `/main/more` are entries that only redirect elsewhere; saving
// them would restore a redirect instead of the page it leads to.
const NON_RESTORABLE_PATHS: ReadonlySet<string> = new Set([
  MAIN_ENTRY_PATH,
  `${MAIN_ENTRY_PATH}/`,
  `${MAIN_ENTRY_PATH}/more`,
])

/** Whether `pathname` names a main-window page worth restoring. */
export function isRememberedRoute(pathname: string): boolean {
  return (
    pathname.startsWith(`${MAIN_ENTRY_PATH}/`) &&
    !NON_RESTORABLE_PATHS.has(pathname)
  )
}

/** The remembered main-window page, or `null` when there is none. */
export function readRememberedRoute(): string | null {
  try {
    const pathname = localStorage.getItem(LAST_ROUTE_STORAGE_KEY)

    return pathname !== null && isRememberedRoute(pathname) ? pathname : null
  } catch {
    return null
  }
}

/** Records `pathname` as the page the main window is showing. */
export function rememberRoute(pathname: string): void {
  if (!isRememberedRoute(pathname)) return

  try {
    localStorage.setItem(LAST_ROUTE_STORAGE_KEY, pathname)
  } catch {
    // ignore quota / security errors
  }
}

/** The proxy group named by a `/main/proxies/group/<name>` path, or `null`. */
export function proxyGroupFromRoute(pathname: string): string | null {
  if (!pathname.startsWith(PROXY_GROUP_PATH_PREFIX)) return null

  const encoded = pathname.slice(PROXY_GROUP_PATH_PREFIX.length)

  if (!encoded) return null

  try {
    return decodeURIComponent(encoded)
  } catch {
    return null
  }
}

/** The remembered main-window proxy group, or `null` when there is none. */
export function readRememberedProxyGroup(): string | null {
  try {
    const name = localStorage.getItem(LAST_PROXY_GROUP_STORAGE_KEY)

    return name !== null && name.length > 0 ? name : null
  } catch {
    return null
  }
}

/** Records `name` as the proxy group the main window is showing. */
export function rememberProxyGroup(name: string): void {
  if (!name) return

  try {
    localStorage.setItem(LAST_PROXY_GROUP_STORAGE_KEY, name)
  } catch {
    // ignore quota / security errors
  }
}

/**
 * The proxy group a proxies entry opens: the page's own group, then the last
 * shown group while it still exists, then the first group.
 */
export function proxyGroupTarget(
  pathname: string,
  groupNames: readonly string[] | undefined,
): string | null {
  if (!groupNames?.length) return null

  const current = proxyGroupFromRoute(pathname)

  if (current !== null && groupNames.includes(current)) return current

  const remembered = readRememberedProxyGroup()

  if (remembered !== null && groupNames.includes(remembered)) {
    return remembered
  }

  return groupNames[0] ?? null
}

/** The remembered page the main window's default entry should open instead. */
export function rememberedEntryTarget(pathname: string): string | null {
  if (pathname !== MAIN_ENTRY_PATH && pathname !== `${MAIN_ENTRY_PATH}/`) {
    return null
  }

  return readRememberedRoute()
}

/**
 * Replaces the main window's default entry with the remembered page before the
 * router reads the address. Returns whether the address was replaced.
 */
export function restoreRememberedRoute(pathname: string): boolean {
  const remembered = rememberedEntryTarget(pathname)

  if (remembered === null) return false

  try {
    window.history.replaceState(null, '', remembered)
    return true
  } catch {
    return false
  }
}
