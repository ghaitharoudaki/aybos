/** The row of filters above a list. */
export function Toolbar({ children }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-4 *:w-64 max-sm:*:w-full">{children}</div>
  )
}
