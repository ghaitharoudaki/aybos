import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { clearSession } from '@/app/session'
import { resetDb } from '@/test/fakeServer/db'
import { server } from './server'

// jsdom has no modal dialogs. These stand-ins only open and close.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open')
  this.dispatchEvent(new Event('close'))
}
// jsdom has no layout, so there is nothing to scroll to.
Element.prototype.scrollIntoView = () => {}
// Like current Chrome, where scrollTo answers with a promise.
window.scrollTo = (() => Promise.resolve()) as unknown as typeof window.scrollTo

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => {
  resetDb()
  clearSession()
  window.history.replaceState(null, '', '/')
})
afterEach(() => {
  cleanup()
  server.resetHandlers()
})
afterAll(() => server.close())
