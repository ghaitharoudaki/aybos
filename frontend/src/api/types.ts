// The API contract as types. Prose version for the backend: docs/api-contract.md.

export type Role = 'MANAGER' | 'CASHIER' | 'INVENTORY' | 'PURCHASING'
export type AccountStatus = 'ACTIVE' | 'INACTIVE'
export type TenderType = 'CASH' | 'CARD'
export type MovementType = 'SALE' | 'PURCHASE_RECEIPT' | 'DAMAGE' | 'EXPIRY' | 'ADJUSTMENT'
export type WriteOffType = 'DAMAGE' | 'EXPIRY' | 'ADJUSTMENT'
export type AlertLevel = 'OUT_OF_STOCK' | 'CRITICAL' | 'LOW'
export type PurchaseStatus =
  'DRAFT' | 'PENDING' | 'ISSUED' | 'PARTIALLY_RECEIVED' | 'COMPLETED' | 'REJECTED'

export interface SessionUser {
  id: string
  username: string
  fullName: string
  role: Role
}

export interface User extends SessionUser {
  status: AccountStatus
}

export interface UserInput {
  fullName: string
  username: string
  password: string
  role: Role
}

export interface Category {
  id: string
  name: string
}

export interface Product {
  id: string
  name: string
  sku: string
  barcode: string
  categoryId: string
  categoryName: string
  costPrice: number
  sellingPrice: number
  /** In percent, for example 5 for 5%. */
  taxRate: number
  reorderLevel: number
  currentStock: number
  status: 'ACTIVE' | 'ARCHIVED'
}

/** A product as the till knows it. The server does not tell a cashier what the store paid. */
export type ProductOnSale = Omit<Product, 'costPrice'>

export interface ProductDetailsInput {
  name: string
  sku: string
  barcode: string
  categoryId: string
  costPrice: number
  taxRate: number
  reorderLevel: number
}

export interface ProductInput extends ProductDetailsInput {
  sellingPrice: number
  managerOverride?: boolean
}

export interface CheckoutInput {
  items: { productId: string; qty: number }[]
  tenderType: TenderType
  tenderAmount: number
}

export interface ReceiptItem {
  productId: string
  name: string
  qty: number
  unitPrice: number
  /** Price times quantity, before tax. */
  lineTotal: number
  taxAmount: number
}

export interface Receipt {
  receiptId: string
  createdAt: string
  cashierName: string
  items: ReceiptItem[]
  subtotal: number
  tax: number
  total: number
  tenderType: TenderType
  tenderAmount: number
  changeDue: number
}

export interface StockMovement {
  id: string
  productId: string
  type: MovementType
  quantityDelta: number
  balanceAfter: number
  referenceId: string | null
  note: string | null
  userName: string
  createdAt: string
}

export interface Supplier {
  id: string
  name: string
  contactPerson: string
  phone: string
  email: string
  address: string
  paymentTerms: 'COD' | 'NET15' | 'NET30' | 'NET60'
  status: AccountStatus
}

export type SupplierInput = Omit<Supplier, 'id' | 'status'>

export interface PurchaseItem {
  productId: string
  productName: string
  sku: string
  qty: number
  unitCost: number
  receivedQty: number
}

export interface GoodsReceivedNote {
  id: string
  createdAt: string
  receivedBy: string
  items: { productId: string; productName: string; receivedQty: number }[]
}

export interface PurchaseOrder {
  id: string
  supplierId: string
  supplierName: string
  status: PurchaseStatus
  expectedDate: string
  createdAt: string
  createdBy: string
  decidedBy: string | null
  rejectionReason: string | null
  totalCost: number
  items: PurchaseItem[]
  goodsReceivedNotes: GoodsReceivedNote[]
}

export interface PurchaseInput {
  supplierId: string
  expectedDate: string
  items: { productId: string; qty: number; unitCost: number }[]
  /** true sends it for approval at once (PENDING); false keeps it as DRAFT. */
  submit: boolean
}

export interface StockAlert {
  productId: string
  productName: string
  sku: string
  currentStock: number
  reorderLevel: number
  costPrice: number
  level: AlertLevel
  /** Units sold in the last 28 days, divided by 28. */
  soldPerDay: number
}

export interface DailyReport {
  date: string
  revenue: number
  cashTotal: number
  cardTotal: number
  tax: number
  count: number
  averageBasket: number
  topProducts: { productId: string; name: string; qty: number; revenue: number }[]
}

export interface ApiErrorBody {
  code: string
  message: string
  details?: Record<string, unknown>
}
