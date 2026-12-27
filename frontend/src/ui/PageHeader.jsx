import { Link } from 'react-router-dom'

export function PageHeader({ title, detail, backTo, actions }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        {backTo && (
          <Link to={backTo.path} className="text-link">
            {backTo.label}
          </Link>
        )}
        <h1 className="text-2xl font-semibold">{title}</h1>
        {detail && <div className="text-ink-soft">{detail}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}
