// Labelled form fields. Each one ties its hint and its error to the input for screen readers.

import { useId } from 'react'

const INPUT_CLASSES =
  'w-full min-h-10 rounded-md border border-[#8a867a] bg-sheet px-3 py-1.5 text-ink placeholder:text-[#737067] aria-[invalid=true]:border-2 aria-[invalid=true]:border-out [&[readonly]]:border-rail [&[readonly]]:bg-floor'

function useFieldIds({ hint, error }) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  return {
    id,
    inputProps: {
      id,
      'aria-describedby': describedBy || undefined,
      'aria-invalid': error ? true : undefined,
    },
  }
}

function FieldFrame(props) {
  const { id, label, hint, error, isOptional, children } = props
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
        {isOptional && <span className="font-normal text-ink-soft"> (optional)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-out">
          {error}
        </p>
      )}
    </div>
  )
}

export function TextField({ label, hint, error, isOptional, className = '', ...input }) {
  const info = { label, hint, error, isOptional }
  const { id, inputProps } = useFieldIds(info)
  return (
    <FieldFrame {...info} id={id}>
      <input
        autoComplete="off"
        {...input}
        {...inputProps}
        className={`${INPUT_CLASSES} ${className}`}
      />
    </FieldFrame>
  )
}

export function SelectField({ label, hint, error, isOptional, children, ...select }) {
  const info = { label, hint, error, isOptional }
  const { id, inputProps } = useFieldIds(info)
  return (
    <FieldFrame {...info} id={id}>
      <select {...select} {...inputProps} className={INPUT_CLASSES}>
        {children}
      </select>
    </FieldFrame>
  )
}

export function TextAreaField({ label, hint, error, isOptional, ...textarea }) {
  const info = { label, hint, error, isOptional }
  const { id, inputProps } = useFieldIds(info)
  return (
    <FieldFrame {...info} id={id}>
      <textarea rows={3} {...textarea} {...inputProps} className={INPUT_CLASSES} />
    </FieldFrame>
  )
}
