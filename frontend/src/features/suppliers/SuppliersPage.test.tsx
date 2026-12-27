import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { renderApp } from '@/test/renderApp'

async function register(user: UserEvent, values: Record<string, string>) {
  await user.click(await screen.findByRole('button', { name: 'Register supplier' }))
  const dialog = screen.getByRole('dialog', { name: 'Register supplier' })
  for (const [label, value] of Object.entries(values)) {
    await user.type(within(dialog).getByLabelText(label), value)
  }
  await user.click(within(dialog).getByRole('button', { name: 'Save supplier' }))
  return dialog
}

const bakery = {
  'Company name': 'Midan Bakery',
  'Contact person': 'Ziad Omar',
  Phone: '+963 11 555 0200',
  Email: 'ziad@bakery.example',
}

test('a purchasing officer registers a supplier', async () => {
  const user = await renderApp('/suppliers', 'PURCHASING')
  await register(user, bakery)
  expect(await screen.findByRole('row', { name: /Midan Bakery/ })).toHaveTextContent('Active')
})

test('phone and email are checked before saving', async () => {
  const user = await renderApp('/suppliers', 'PURCHASING')
  const dialog = await register(user, { ...bakery, Phone: '12', Email: 'ziad' })
  expect(within(dialog).getByText(/Enter a phone number/)).toBeInTheDocument()
  expect(within(dialog).getByText(/Enter an email address/)).toBeInTheDocument()
})

test('a company cannot be registered twice', async () => {
  const user = await renderApp('/suppliers', 'PURCHASING')
  await register(user, { ...bakery, 'Company name': 'barada foods trading' })
  expect(
    await screen.findByText('A supplier with this name is already registered.'),
  ).toBeInTheDocument()
})

test('a supplier with orders is only made inactive, and the dialog says so beforehand', async () => {
  const user = await renderApp('/suppliers', 'PURCHASING')
  const row = await screen.findByRole('row', { name: /Barada Foods/ })
  await user.click(within(row).getByRole('button', { name: /Remove/ }))
  const dialog = await screen.findByRole('alertdialog')
  expect(dialog).toHaveTextContent('2 purchase orders')
  await user.click(within(dialog).getByRole('button', { name: 'Make inactive' }))
  expect(await screen.findByRole('row', { name: /Barada Foods.*Inactive/ })).toBeInTheDocument()
})
