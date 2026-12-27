import { screen, waitFor, within } from '@testing-library/react'
import { db } from '@/test/fakeServer/db'
import { renderApp } from '@/test/renderApp'

test('a manager adds a cashier', async () => {
  const user = await renderApp('/users', 'MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Add user' }))
  await user.type(screen.getByLabelText('Full name'), 'Tala Rahme')
  await user.type(screen.getByLabelText('Username'), 'tala')
  await user.selectOptions(screen.getByLabelText('Role'), 'Cashier')
  await user.type(screen.getByLabelText('First password'), 'welcome2026')
  await user.click(screen.getByRole('button', { name: 'Save user' }))
  expect(await screen.findByRole('row', { name: /Tala Rahme.*Cashier/ })).toBeInTheDocument()
})

test('a weak password and a taken username are explained', async () => {
  const user = await renderApp('/users', 'MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Add user' }))
  await user.type(screen.getByLabelText('Full name'), 'Second Cashier')
  await user.type(screen.getByLabelText('Username'), 'cashier')
  await user.selectOptions(screen.getByLabelText('Role'), 'Cashier')
  await user.type(screen.getByLabelText('First password'), 'short')
  await user.click(screen.getByRole('button', { name: 'Save user' }))
  expect(
    screen.getByText('Use at least 8 characters, with a letter and a number.'),
  ).toBeInTheDocument()

  await user.type(screen.getByLabelText('First password'), 'er12345')
  await user.click(screen.getByRole('button', { name: 'Save user' }))
  expect(await screen.findByText(/Username already taken/)).toBeInTheDocument()
})

test('deactivating works at once and can be undone', async () => {
  const user = await renderApp('/users', 'MANAGER')
  const row = await screen.findByRole('row', { name: /Omar Nasser/ })
  await user.click(within(row).getByRole('button', { name: 'Deactivate Omar Nasser' }))
  const cashier = () => db.users.find((candidate) => candidate.username === 'cashier')!
  await waitFor(() => expect(cashier().status).toBe('INACTIVE'))
  await user.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(cashier().status).toBe('ACTIVE'))
})

test('the only manager cannot be deactivated', async () => {
  const user = await renderApp('/users', 'MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Deactivate Rana Haddad' }))
  expect(await screen.findByText(/This is the only active manager/)).toBeInTheDocument()
})
