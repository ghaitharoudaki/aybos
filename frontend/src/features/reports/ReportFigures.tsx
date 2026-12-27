import type { ReactNode } from 'react'
import type { DailyReport } from '@/api/types'
import { config } from '@/config'
import { formatMoney } from '@/domain/money'
import { TenderSplit } from './TenderSplit'

/** The figures of one day. Shown on the page and used again for printing. */
export function ReportFigures({ report }: { report: DailyReport }) {
  return (
    <div className="space-y-6">
      <section className="rounded-md bg-sheet p-5">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <h2 className="text-lg font-bold">Revenue</h2>
            <p>
              <span className="text-5xl font-extrabold">{formatMoney(report.revenue)}</span>{' '}
              {config.currency}
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            <Figure label="Tax included">{formatMoney(report.tax)}</Figure>
            <Figure label="Sales">{report.count}</Figure>
            <Figure label="Average basket">{formatMoney(report.averageBasket)}</Figure>
          </dl>
        </div>
        <TenderSplit report={report} />
        <p className="mt-4 text-ink-soft">
          Compare the cash figure with the drawer, without the change you started the day with.
        </p>
      </section>
      <TopProducts products={report.topProducts} />
    </div>
  )
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="text-xl font-bold">{children}</dd>
    </div>
  )
}

function TopProducts({ products }: { products: DailyReport['topProducts'] }) {
  const highestRevenue = products[0]?.revenue ?? 0
  return (
    <section className="rounded-md bg-sheet">
      <h2 className="px-5 pb-1 pt-4 text-lg font-bold">Best sellers, before tax</h2>
      <table className="w-full">
        <thead className="border-b-2 border-ink text-sm">
          <tr>
            <th className="px-5 py-2 text-start">Product</th>
            <th className="px-4 py-2 text-end">Units</th>
            <th className="px-5 py-2 text-end">Revenue</th>
            <th className="w-1/3 max-sm:hidden">
              <span className="sr-only">Compared with the best seller</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.productId} className="border-b border-rail last:border-0">
              <td className="px-5 py-2.5 font-semibold">{product.name}</td>
              <td className="px-4 text-end">{product.qty}</td>
              <td className="px-5 text-end">{formatMoney(product.revenue)}</td>
              <td className="pe-5 max-sm:hidden">
                <span
                  aria-hidden
                  className="block h-3 rounded-e bg-ink-soft"
                  style={{ width: `${(product.revenue / highestRevenue) * 100}%` }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
