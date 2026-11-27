import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { server } from '@/mocks/server'
import { resetDb } from '@/mocks/db'
import { seedCache } from './seedCache'

// Lazy routes + MSW are slow when files run in parallel
configure({ asyncUtilTimeout: 8000 })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => resetDb(structuredClone(seedCache())))
afterEach(() => {
  cleanup()
  server.resetHandlers()
})
afterAll(() => server.close())

// Radix primitives need these in jsdom
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.setPointerCapture = () => {}
  Element.prototype.releasePointerCapture = () => {}
}
Element.prototype.scrollIntoView ??= () => {}
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver
