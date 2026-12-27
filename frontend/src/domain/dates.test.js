import { daysFromToday, dueText, toDateText } from './dates'

test.each([
  [0, 'due today'],
  [-1, '1 day late'],
  [-4, '4 days late'],
])('a delivery expected in %i days is "%s"', (days, text) => {
  expect(dueText(toDateText(daysFromToday(days)))).toBe(text)
})

test('a later delivery shows its date', () => {
  expect(dueText('2099-05-01')).toBe('expected 1 May 2099')
})
