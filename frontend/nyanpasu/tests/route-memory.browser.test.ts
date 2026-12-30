import { afterEach, beforeEach, expect, test } from 'vitest'
import {
  isRememberedRoute,
  LAST_ROUTE_STORAGE_KEY,
  readRememberedRoute,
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
