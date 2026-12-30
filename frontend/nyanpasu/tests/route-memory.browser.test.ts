import { afterEach, beforeEach, expect, test } from 'vitest'
import {
  isRememberedRoute,
  LAST_PROXY_GROUP_STORAGE_KEY,
  LAST_ROUTE_STORAGE_KEY,
  proxyGroupFromRoute,
  proxyGroupTarget,
  readRememberedProxyGroup,
  readRememberedRoute,
  rememberProxyGroup,
  rememberRoute,
  restoreRememberedRoute,
} from '@/utils/route-memory'

const originalUrl = window.location.href

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', originalUrl)
})

test.each([
  ['/main/dashboard', true],
  ['/main/proxies/group/%E8%8A%82%E7%82%B9', true],
  ['/main/settings/nyanpasu/tray', true],
  ['/main', false],
  ['/main/', false],
  ['/main/more', false],
  ['/first-run', false],
  ['/editor/profile', false],
])('isRememberedRoute(%s) is %s', (pathname, expected) => {
  expect(isRememberedRoute(pathname)).toBe(expected)
})

test('remembers main pages and ignores redirect entries', () => {
  rememberRoute('/main/proxies/group/%E8%8A%82%E7%82%B9')
  expect(readRememberedRoute()).toBe('/main/proxies/group/%E8%8A%82%E7%82%B9')

  rememberRoute('/main')
  rememberRoute('/main/more')
  expect(readRememberedRoute()).toBe('/main/proxies/group/%E8%8A%82%E7%82%B9')
})

test('an invalid record is not restored', () => {
  localStorage.setItem(LAST_ROUTE_STORAGE_KEY, '/first-run')
  expect(readRememberedRoute()).toBeNull()

  localStorage.removeItem(LAST_ROUTE_STORAGE_KEY)
  expect(readRememberedRoute()).toBeNull()
})

test('the main entry reopens the remembered page but other entries are kept', () => {
  rememberRoute('/main/proxies/group/group-a')

  expect(restoreRememberedRoute('/main/proxies/group/group-b')).toBe(false)
  expect(window.location.pathname + window.location.search).toBe(
    new URL(originalUrl).pathname + new URL(originalUrl).search,
  )

  expect(restoreRememberedRoute('/main')).toBe(true)
  expect(window.location.pathname).toBe('/main/proxies/group/group-a')
})

test('without a record the main entry is left alone', () => {
  expect(restoreRememberedRoute('/main')).toBe(false)
  expect(window.location.pathname + window.location.search).toBe(
    new URL(originalUrl).pathname + new URL(originalUrl).search,
  )
})

test('proxyGroupFromRoute reads the group name from group routes', () => {
  expect(proxyGroupFromRoute('/main/proxies/group/group-a')).toBe('group-a')
  expect(proxyGroupFromRoute('/main/proxies/group/%E8%8A%82%E7%82%B9')).toBe(
    '节点',
  )
  expect(proxyGroupFromRoute('/main/proxies')).toBeNull()
  expect(proxyGroupFromRoute('/main/proxies/group/')).toBeNull()
  expect(proxyGroupFromRoute('/main/proxies/group/%E0%A4%A')).toBeNull()
})

test('remembers the last proxy group', () => {
  expect(readRememberedProxyGroup()).toBeNull()

  rememberProxyGroup('group-c')
  expect(readRememberedProxyGroup()).toBe('group-c')

  rememberProxyGroup('')
  expect(readRememberedProxyGroup()).toBe('group-c')

  localStorage.setItem(LAST_PROXY_GROUP_STORAGE_KEY, '')
  expect(readRememberedProxyGroup()).toBeNull()
})

test('the proxy group target prefers the page route, then the remembered group', () => {
  const groups = ['group-a', 'group-b', 'group-c']

  expect(proxyGroupTarget('/main/profiles/profile', groups)).toBe('group-a')
  expect(proxyGroupTarget('/main/proxies/group/group-b', groups)).toBe(
    'group-b',
  )

  rememberProxyGroup('group-c')
  expect(proxyGroupTarget('/main/profiles/profile', groups)).toBe('group-c')
  expect(proxyGroupTarget('/main/proxies', groups)).toBe('group-c')

  rememberProxyGroup('deleted')
  expect(proxyGroupTarget('/main/profiles/profile', groups)).toBe('group-a')
  expect(proxyGroupTarget('/main/proxies/group/deleted', groups)).toBe(
    'group-a',
  )
  expect(proxyGroupTarget('/main/proxies', [])).toBeNull()
  expect(proxyGroupTarget('/main/proxies', undefined)).toBeNull()
})
