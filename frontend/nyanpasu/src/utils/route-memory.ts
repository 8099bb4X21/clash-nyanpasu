/**
 * The last main-window page, remembered across window destruction so a new
 * main window can open where the old one left off.
 */
export const LAST_ROUTE_STORAGE_KEY = 'main-last-route' as const

const MAIN_ENTRY_PATH = '/main'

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
