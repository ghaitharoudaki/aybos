import { config } from '@/config'
import { formatMoney } from '@/domain/money'
import { Barcode } from './Barcode'

interface PriceTagProps {
  name: string
  price: number
  barcode: string
  sku: string
}

/** The yellow shelf-edge tag: what the customer sees on the shelf, repeated on screen. */
export function PriceTag({ name, price, barcode, sku }: PriceTagProps) {
  const [whole, decimals] = formatMoney(price).split('.')
  return (
    <div className="rounded-sm bg-tag px-4 pb-3 pt-2.5 text-ink shadow-[0_2px_0_theme(colors.tag.deep)]">
      <p className="line-clamp-2 text-lg font-bold">{name}</p>
      <div className="mt-1 flex items-end justify-between gap-4">
        <div className="w-28 shrink-0">
          <Barcode code={barcode} className="h-9 w-full" />
          <p className="mt-0.5 text-sm">{sku}</p>
        </div>
        <p className="whitespace-nowrap font-tag font-extrabold">
          <span className="text-6xl leading-[0.8]">{whole}</span>
          <span className="align-super text-2xl leading-none">.{decimals}</span>
          <span className="ms-1 text-xl font-semibold">{config.currency}</span>
        </p>
      </div>
    </div>
  )
}
