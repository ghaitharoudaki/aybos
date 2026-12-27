// List filters live in the web address, so a filtered list survives a reload and the Back button.

import { useSearchParams } from 'react-router-dom'

export function useFilters() {
  const [params, setParams] = useSearchParams()

  function setFilter(name, value) {
    setParams(
      (current) => {
        if (value) current.set(name, value)
        else current.delete(name)
        return current
      },
      { replace: true },
    )
  }

  return {
    filter: (name) => params.get(name) ?? '',
    setFilter,
    resetFilters: () => setParams({}, { replace: true }),
  }
}

/** True when one of the texts contains what was searched for. */
export function matchesSearch(search, ...texts) {
  const wanted = search.trim().toLowerCase()
  return texts.some((text) => text.toLowerCase().includes(wanted))
}
