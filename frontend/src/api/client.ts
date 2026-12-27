// The only place that talks to the server. Screens call `api.something()` and get typed data back,
// or an ApiError whose message can be shown to the user as it is.

import { clearSession, getSession } from '@/app/session'
import { config } from '@/config'
import type {
  ApiErrorBody,
  Category,
  CheckoutInput,
  DailyReport,
  Product,
  ProductDetailsInput,
  ProductInput,
  PurchaseInput,
  PurchaseOrder,
  Receipt,
  SessionUser,
  StockAlert,
  StockMovement,
  Supplier,
  SupplierInput,
  User,
  UserInput,
  WriteOffType,
} from './types'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

type Query = Record<string, string | undefined>

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  query: Query = {},
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const url = new URL(config.apiBase + path, window.location.origin)
  for (const [key, value] of Object.entries(query)) if (value) url.searchParams.set(key, value)

  const token = getSession()?.token
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...extraHeaders,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(
      0,
      'OFFLINE',
      'The store server cannot be reached. Check the network cable or Wi-Fi, then try again.',
    )
  }

  if (response.ok)
    return response.status === 204 ? (undefined as T) : ((await response.json()) as T)

  const error = (await response.json().catch(() => null)) as ApiErrorBody | null
  // The token ran out or was withdrawn. A failed login is also 401 but has no token.
  if (response.status === 401 && token && getSession()?.token === token) clearSession('expired')
  throw new ApiError(
    response.status,
    error?.code ?? 'UNKNOWN',
    error?.message ??
      `The server could not finish this (error ${response.status}). Try again in a moment.`,
    error?.details,
  )
}

export const errorText = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : 'Something unexpected happened. Reload the page and try again.'

/** Makes an id safe to place inside a web address. */
const inPath = encodeURIComponent

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: SessionUser }>('POST', '/auth/login', { username, password }),

  users: () => request<User[]>('GET', '/users'),
  createUser: (input: UserInput) => request<User>('POST', '/users', input),
  updateUser: (
    userId: string,
    input: Partial<Pick<User, 'fullName' | 'role' | 'status'>> & { password?: string },
  ) => request<User>('PATCH', `/users/${inPath(userId)}`, input),

  categories: () => request<Category[]>('GET', '/categories'),
  createCategory: (name: string) => request<Category>('POST', '/categories', { name }),
  renameCategory: (categoryId: string, name: string) =>
    request<Category>('PUT', `/categories/${inPath(categoryId)}`, { name }),

  products: () => request<Product[]>('GET', '/products'),
  /** Exact barcode or SKU. Used by the till, so it must be fast. */
  findProduct: async (code: string) =>
    (await request<Product[]>('GET', '/products', undefined, { code }))[0] ?? null,
  createProduct: (input: ProductInput) => request<Product>('POST', '/products', input),
  updateProduct: (
    productId: string,
    input: Partial<ProductDetailsInput & Pick<Product, 'status'>>,
  ) => request<Product>('PUT', `/products/${inPath(productId)}`, input),
  setPrice: (productId: string, sellingPrice: number, managerOverride: boolean) =>
    request<Product>('PUT', `/products/${inPath(productId)}/price`, {
      sellingPrice,
      managerOverride,
    }),

  /**
   * If the connection drops, the till cannot know whether the sale went through. Sending the same
   * saleKey again lets the server return the first receipt instead of selling twice.
   */
  checkout: (input: CheckoutInput, saleKey: string) =>
    request<Receipt>('POST', '/sales/checkout', input, {}, { 'Idempotency-Key': saleKey }),

  movements: (productId: string) =>
    request<StockMovement[]>('GET', `/inventory/${inPath(productId)}/movements`),
  adjustStock: (input: {
    productId: string
    type: WriteOffType
    quantityDelta: number
    note: string
  }) => request<{ newBalance: number }>('POST', '/inventory/adjust', input),

  suppliers: () => request<Supplier[]>('GET', '/suppliers'),
  createSupplier: (input: SupplierInput) => request<Supplier>('POST', '/suppliers', input),
  updateSupplier: (supplierId: string, input: Partial<SupplierInput & Pick<Supplier, 'status'>>) =>
    request<Supplier>('PUT', `/suppliers/${inPath(supplierId)}`, input),
  removeSupplier: (supplierId: string) =>
    request<{ outcome: 'DELETED' | 'INACTIVE' }>('DELETE', `/suppliers/${inPath(supplierId)}`),

  purchases: () => request<PurchaseOrder[]>('GET', '/purchases'),
  purchase: (purchaseId: string) =>
    request<PurchaseOrder>('GET', `/purchases/${inPath(purchaseId)}`),
  createPurchase: (input: PurchaseInput) => request<PurchaseOrder>('POST', '/purchases', input),
  updatePurchase: (purchaseId: string, input: PurchaseInput) =>
    request<PurchaseOrder>('PUT', `/purchases/${inPath(purchaseId)}`, input),
  submitPurchase: (purchaseId: string) =>
    request<PurchaseOrder>('POST', `/purchases/${inPath(purchaseId)}/submit`),
  approvePurchase: (purchaseId: string) =>
    request<PurchaseOrder>('POST', `/purchases/${inPath(purchaseId)}/approve`),
  rejectPurchase: (purchaseId: string, reason: string) =>
    request<PurchaseOrder>('POST', `/purchases/${inPath(purchaseId)}/reject`, { reason }),
  receivePurchase: (
    purchaseId: string,
    items: { productId: string; receivedQty: number }[],
    managerSignOff: boolean,
  ) =>
    request<PurchaseOrder>('PUT', `/purchases/${inPath(purchaseId)}/receive`, {
      items,
      managerSignOff,
    }),

  lowStock: () => request<StockAlert[]>('GET', '/alerts/low-stock'),
  dailyReport: (date: string) => request<DailyReport>('GET', '/reports/daily', undefined, { date }),
}
