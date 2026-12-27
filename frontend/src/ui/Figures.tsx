import type { ReactNode } from 'react'

export interface FigureInfo {
  label: string
  value: ReactNode
  /** What the number means for the reader, in a few words. */
  meaning: string
}

/** A strip of a few key figures above a page. */
export function Figures({ figures }: { figures: FigureInfo[] }) {
  return (
    <dl className="panel grid grid-cols-2 overflow-hidden lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {figures.map((figure) => (
        // The outline trick draws one thin line between neighbours, however the strip wraps.
        <div key={figure.label} className="px-5 py-4 outline outline-1 outline-rail">
          <dt className="text-sm text-ink-soft">{figure.label}</dt>
          <dd>
            <span className="block text-2xl font-semibold tracking-tight">{figure.value}</span>
            <span className="text-sm text-ink-soft">{figure.meaning}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
