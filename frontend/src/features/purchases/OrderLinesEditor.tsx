import type { Product } from '@/api/types'
import { formatMoney } from '@/domain/money'
import { Button } from '@/ui/Button'
import { SelectField, TextField } from '@/ui/fields'
import { emptyLine, findLineProblems, lineCost, type OrderLine } from './orderLines'

interface OrderLinesEditorProps {
  lines: OrderLine[]
  products: Product[]
  /** Problems stay hidden until the first attempt to save. */
  showsProblems: boolean
  onChange: (lines: OrderLine[]) => void
}

export function OrderLinesEditor(props: OrderLinesEditorProps) {
  const { lines, products, showsProblems, onChange } = props
  const sortedProducts = products
    .filter((product) => product.status === 'ACTIVE')
    .toSorted((a, b) => a.name.localeCompare(b.name))

  function changeLine(key: number, changes: Partial<OrderLine>) {
    onChange(lines.map((line) => (line.key === key ? { ...line, ...changes } : line)))
  }

  function chooseProduct(line: OrderLine, productId: string) {
    const product = products.find((candidate) => candidate.id === productId)
    // The known cost is a good first guess. The officer can overwrite it with the agreed price.
    changeLine(line.key, { productId, unitCost: product ? String(product.costPrice) : '' })
  }

  return (
    <div>
      <ul className="divide-y divide-rail">
        {lines.map((line, index) => {
          const position = index + 1
          const problems = showsProblems ? findLineProblems(line, lines) : {}
          const cost = lineCost(line)
          return (
            <li
              key={line.key}
              className="grid items-start gap-3 py-4 sm:grid-cols-[1fr_7rem_9rem_8rem_auto]"
            >
              <SelectField
                label={`Product ${position}`}
                // Saving with a mistake in the lines moves the focus to the first line.
                name={index === 0 ? 'lines' : undefined}
                value={line.productId}
                error={problems.productId}
                onChange={(event) => chooseProduct(line, event.target.value)}
              >
                <option value="">Choose a product</option>
                {sortedProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({product.currentStock} in stock)
                  </option>
                ))}
              </SelectField>
              <TextField
                label={`Quantity ${position}`}
                inputMode="numeric"
                placeholder="e.g. 24"
                value={line.qty}
                error={problems.qty}
                onChange={(event) => changeLine(line.key, { qty: event.target.value })}
              />
              <TextField
                label={`Unit cost ${position}`}
                inputMode="decimal"
                placeholder="e.g. 98"
                value={line.unitCost}
                error={problems.unitCost}
                onChange={(event) => changeLine(line.key, { unitCost: event.target.value })}
              />
              <p className="text-end sm:pt-9">
                <span className="sm:sr-only">Cost </span>
                {cost === null ? '–' : formatMoney(cost)}
              </p>
              <Button
                look="quiet"
                className="sm:mt-7"
                aria-label={`Remove product ${position}`}
                onClick={() => {
                  const remaining = lines.filter((other) => other.key !== line.key)
                  onChange(remaining.length > 0 ? remaining : [emptyLine()])
                }}
              >
                Remove
              </Button>
            </li>
          )
        })}
      </ul>
      <Button onClick={() => onChange([...lines, emptyLine()])}>Add another product</Button>
    </div>
  )
}
