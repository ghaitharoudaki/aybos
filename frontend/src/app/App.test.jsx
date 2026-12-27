import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { DEMO_PASSWORD } from '@/test/fakeServer/seed'
import { renderApp } from '@/test/renderApp'
import { server } from '@/test/server'

test('a cashier signs in, lands on the checkout and has no menu to other pages', async () => {
  const user = await renderApp('/')
  await user.type(await screen.findByLabelText('Username'), 'cashier')
  await user.type(screen.getByLabelText('Password'), `${DEMO_PASSWORD}{Enter}`)

  expect(await screen.findByRole('heading', { name: 'Checkout' })).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
})

test.each([
  ['Manager', 'Rana Haddad'],
  ['Cashier', 'Omar Nasser'],
  ['Inventory clerk', 'Lina Khoury'],
  ['Purchasing officer', 'Sami Darwish'],
])('one click signs in the demo account of the role %s', async (role, fullName) => {
  const user = await renderApp('/')
  await user.click(await screen.findByRole('button', { name: role }))
  expect((await screen.findAllByText(fullName))[0]).toBeInTheDocument()
})

test('a demo sign-in that fails says why and can be tried again', async () => {
  server.use(http.post('*/api/v1/auth/login', () => HttpResponse.error(), { once: true }))
  const user = await renderApp('/')
  await user.click(await screen.findByRole('button', { name: 'Cashier' }))
  expect(await screen.findByText(/server cannot be reached/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Cashier' }))
  expect(await screen.findByRole('heading', { name: 'Checkout' })).toBeInTheDocument()
})

test('a purchasing officer only sees the pages of that role', async () => {
  await renderApp('/today', 'PURCHASING')
  const menu = await screen.findByRole('navigation', { name: 'Main' })
  const pages = within(menu)
    .getAllByRole('link')
    .map((link) => link.textContent)
  expect(pages).toEqual(['Today', 'Products', 'Purchase orders', 'Suppliers'])
})

test('a wrong password explains itself and keeps the username', async () => {
  const user = await renderApp('/')
  await user.type(await screen.findByLabelText('Username'), 'cashier')
  await user.type(screen.getByLabelText('Password'), 'nope{Enter}')

  expect(await screen.findByText('Invalid username or password.')).toBeInTheDocument()
  expect(screen.getByLabelText('Username')).toHaveValue('cashier')
})

test('opening a page without permission says so and offers the way back', async () => {
  await renderApp('/users', 'CASHIER')
  expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to Checkout' })).toHaveAttribute('href', '/checkout')
})

test('when the session runs out the user is asked to sign in again', async () => {
  server.use(
    http.get('*/api/v1/alerts/low-stock', () =>
      HttpResponse.json({ code: 'UNAUTHENTICATED', message: 'ended' }, { status: 401 }),
    ),
  )
  await renderApp('/today', 'MANAGER')
  expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument()
  expect(screen.getByLabelText('Username')).toBeInTheDocument()
})

test('when the server is unreachable the login says what to check', async () => {
  server.use(http.post('*/api/v1/auth/login', () => HttpResponse.error()))
  const user = await renderApp('/')
  await user.type(await screen.findByLabelText('Username'), 'cashier')
  await user.type(screen.getByLabelText('Password'), `${DEMO_PASSWORD}{Enter}`)
  expect(await screen.findByText(/server cannot be reached/)).toBeInTheDocument()
})

test('signing out returns to the login', async () => {
  const user = await renderApp('/checkout', 'CASHIER')
  await user.click(await screen.findByRole('button', { name: 'Sign out' }))
  await waitFor(() => expect(screen.getByLabelText('Username')).toBeInTheDocument())
})
