// One behaviour for every form in the app:
//   - a field is checked when the user leaves it, and again on submit, never while typing
//   - errors appear at the field, and submit moves the focus to the first one
//   - if the server refuses, nothing the user typed is lost

import { useState, type FormEvent } from 'react'
import { ApiError, errorText } from '@/api/client'

type Values = Record<string, string>
export type Errors<V extends Values> = Partial<Record<keyof V, string>>

interface FormOptions<V extends Values> {
  initial: V
  validate: (values: V) => Errors<V>
  onSubmit: (values: V) => Promise<unknown>
}

export function useForm<V extends Values>({ initial, validate, onSubmit }: FormOptions<V>) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Errors<V>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isDirty = Object.keys(initial).some((name) => values[name] !== initial[name])

  function setValue(name: keyof V, value: string) {
    const nextValues = { ...values, [name]: value }
    setValues(nextValues)
    // While typing we only take an error away, we never add one.
    if (errors[name] && !validate(nextValues)[name]) setErrors({ ...errors, [name]: undefined })
  }

  function checkField(name: keyof V) {
    // Leaving an untouched empty field is not a mistake yet.
    if (values[name] === '' && initial[name] === '') return
    setErrors({ ...errors, [name]: validate(values)[name] })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return
    const form = event.currentTarget

    const found = validate(values)
    setErrors(found)
    setFormError(null)
    const firstInvalid = Object.keys(initial).find((name) => found[name])
    if (firstInvalid) {
      focusField(form, firstInvalid)
      return
    }

    setIsSubmitting(true)
    try {
      await onSubmit(values)
    } catch (error) {
      const field = error instanceof ApiError ? error.details.field : undefined
      if (typeof field === 'string' && field in initial) {
        setErrors({ [field]: errorText(error) } as Errors<V>)
        focusField(form, field)
      } else {
        setFormError(errorText(error))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  /** Everything an input needs. Use it as <TextField label="Name" {...form.field('name')} />. */
  function field(name: keyof V & string) {
    return {
      name,
      value: values[name],
      error: errors[name],
      onChange: (event: { target: { value: string } }) => setValue(name, event.target.value),
      onBlur: () => checkField(name),
    }
  }

  return { values, setValues, field, setValue, submit, isSubmitting, isDirty, formError }
}

function focusField(form: HTMLFormElement, name: string) {
  const input = form.elements.namedItem(name)
  if (input instanceof HTMLElement) input.focus()
}
