// One behaviour for every form in the app:
//   - a field is checked when the user leaves it, and again on submit, never while typing
//   - errors appear at the field, and submit moves the focus to the first one
//   - if the server refuses, nothing the user typed is lost
//
// "validate" gets the values and returns the problems by field, for example { name: 'Enter a name.' }.

import { useState } from 'react'
import { ApiError, errorText } from '@/api/client'

export function useForm({ initial, validate, onSubmit }) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isDirty = Object.keys(initial).some((name) => values[name] !== initial[name])

  function setValue(name, value) {
    const nextValues = { ...values, [name]: value }
    setValues(nextValues)
    // While typing we only take an error away, we never add one.
    if (errors[name] && !validate(nextValues)[name]) setErrors({ ...errors, [name]: undefined })
  }

  function checkField(name) {
    // Leaving an untouched empty field is not a mistake yet.
    if (values[name] === '' && initial[name] === '') return
    setErrors({ ...errors, [name]: validate(values)[name] })
  }

  async function submit(event) {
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
        setErrors({ [field]: errorText(error) })
        focusField(form, field)
      } else {
        setFormError(errorText(error))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  /** Everything an input needs. Use it as <TextField label="Name" {...form.field('name')} />. */
  function field(name) {
    return {
      name,
      value: values[name],
      error: errors[name],
      onChange: (event) => setValue(name, event.target.value),
      onBlur: () => checkField(name),
    }
  }

  return { values, setValues, field, submit, isSubmitting, isDirty, formError }
}

function focusField(form, name) {
  const input = form.elements.namedItem(name)
  if (input instanceof HTMLElement) input.focus()
}
