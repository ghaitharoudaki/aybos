// The only place that talks to the server. Screens call `api.something()` and get the data back,
// or an ApiError whose message can be shown to the user as it is.

import { clearSession, getSession } from '@/app/session'

export class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request(method, path, body, query = {}, extraHeaders = {}) {
  const url = new URL('/api/v1' + path, window.location.origin)
  for (const name in query) url.searchParams.set(name, query[name])

  const token = getSession()?.token
  const options = { method, headers: { ...extraHeaders } }
  if (token) options.headers.Authorization = `Bearer ${token}`
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(url, options)
  } catch {
    throw new ApiError(
      0,
      'OFFLINE',
      'The store server cannot be reached. Check the network cable or Wi-Fi, then try again.',
    )
  }

  if (response.ok) return response.json()

  // An error that does not come from our own API may not be JSON.
  const error = await response.json().catch(() => null)
  // The token ran out or was withdrawn. A failed login is also 401 but has no token.
  if (response.status === 401 && token && getSession()?.token === token) clearSession('expired')
  if (!error?.message) {
    const message = `The server could not finish this (error ${response.status}). Try again in a moment.`
    throw new ApiError(response.status, 'UNKNOWN', message)
  }
  throw new ApiError(response.status, error.code, error.message, error.details)
}

/** What to show the user when something failed. */
export function errorText(error) {
  if (error instanceof ApiError) return error.message
  return 'Something unexpected happened. Reload the page and try again.'
}

/** Makes an id safe to place inside a web address. */
const inPath = encodeURIComponent

export const api = {
  login: (username, password) => request('POST', '/auth/login', { username, password }),

  users: () => request('GET', '/users'),
  createUser: (input) => request('POST', '/users', input),
  updateUser: (userId, input) => request('PATCH', `/users/${inPath(userId)}`, input),

  categories: () => request('GET', '/categories'),
  createCategory: (name) => request('POST', '/categories', { name }),
  renameCategory: (categoryId, name) =>
    request('PUT', `/categories/${inPath(categoryId)}`, { name }),

  products: () => request('GET', '/products'),
  /** Exact barcode or SKU. Used by the till, so it must be fast. */
  findProduct: async (code) => {
    const matches = await request('GET', '/products', undefined, { code })
    return matches[0] ?? null
  },
  createProduct: (input) => request('POST', '/products', input),
  updateProduct: (productId, input) => request('PUT', `/products/${inPath(productId)}`, input),
  setPrice: (productId, sellingPrice, managerOverride) =>
    request('PUT', `/products/${inPath(productId)}/price`, {
      sellingPrice,
      managerOverride,
    }),

  /**
   * If the connection drops, the till cannot know whether the sale went through. Sending the same
   * saleKey again lets the server return the first receipt instead of selling twice.
   */
  checkout: (input, saleKey) =>
    request('POST', '/sales/checkout', input, {}, { 'Idempotency-Key': saleKey }),

  movements: (productId) => request('GET', `/inventory/${inPath(productId)}/movements`),
  adjustStock: (input) => request('POST', '/inventory/adjust', input),

  suppliers: () => request('GET', '/suppliers'),
  createSupplier: (input) => request('POST', '/suppliers', input),
  updateSupplier: (supplierId, input) => request('PUT', `/suppliers/${inPath(supplierId)}`, input),
  removeSupplier: (supplierId) => request('DELETE', `/suppliers/${inPath(supplierId)}`),

  purchases: () => request('GET', '/purchases'),
  purchase: (purchaseId) => request('GET', `/purchases/${inPath(purchaseId)}`),
  createPurchase: (input) => request('POST', '/purchases', input),
  updatePurchase: (purchaseId, input) => request('PUT', `/purchases/${inPath(purchaseId)}`, input),
  submitPurchase: (purchaseId) => request('POST', `/purchases/${inPath(purchaseId)}/submit`),
  approvePurchase: (purchaseId) => request('POST', `/purchases/${inPath(purchaseId)}/approve`),
  rejectPurchase: (purchaseId, reason) =>
    request('POST', `/purchases/${inPath(purchaseId)}/reject`, { reason }),
  receivePurchase: (purchaseId, items, managerSignOff) =>
    request('PUT', `/purchases/${inPath(purchaseId)}/receive`, {
      items,
      managerSignOff,
    }),

  lowStock: () => request('GET', '/alerts/low-stock'),
  dailyReport: (date) => request('GET', '/reports/daily', undefined, { date }),
}
