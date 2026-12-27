import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface PageHeaderProps {
  title: string
  /** One line under the title, for example a date or a supplier. */
  detail?: ReactNode
  /** Where this page belongs, for pages below a list. */
  backTo?: { path: string; label: string }
  actions?: ReactNode
}

export function PageHeader({ title, detail, backTo, actions }: PageHeaderProps) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        {backTo && (
          <Link to={backTo.path} className="font-semibold text-berry underline underline-offset-4">
            {backTo.label}
          </Link>
        )}
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {detail && <div className="text-ink-soft">{detail}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}
