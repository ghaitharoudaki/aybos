import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { DEMO_PASSWORD } from '@/mocks/seed'
import { renderApp } from '@/test/renderApp'
import { server } from '@/test/server'

test('a cashier signs in, lands on the checkout and sees nothing else in the menu', async () => {
  const user = await renderApp('/')
  await user.type(await screen.findByLabelText('Username'), 'cashier')
  await user.type(screen.getByLabelText('Password'), `${DEMO_PASSWORD}{Enter}`)

  expect(await screen.findByRole('heading', { name: 'Checkout' })).toBeInTheDocument()
  const menu = screen.getByRole('navigation', { name: 'Main' })
  expect(
    within(menu)
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Checkout'])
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
