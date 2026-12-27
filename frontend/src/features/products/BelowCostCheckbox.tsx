interface BelowCostCheckboxProps {
  isChecked: boolean
  onChange: (isChecked: boolean) => void
}

/** The manager's explicit yes to selling at a loss. */
export function BelowCostCheckbox({ isChecked, onChange }: BelowCostCheckboxProps) {
  return (
    <label className="flex items-start gap-3 rounded border-s-4 border-low-solid bg-low-wash px-4 py-3">
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 accent-berry"
        checked={isChecked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <strong>Sell below cost.</strong> Every sale at this price loses money. The change is
        recorded under your name.
      </span>
    </label>
  )
}
