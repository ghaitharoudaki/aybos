// Demo data: a small supermarket with a few days of deliveries and sales.
// Names, people and companies are invented. Dates are relative to today, so the demo stays fresh.

import type {
  Category,
  Product,
  PurchaseOrder,
  PurchaseStatus,
  Receipt,
  Role,
  StockMovement,
  Supplier,
  TenderType,
  User,
} from '@/api/types'
import { checkDigit } from '@/domain/barcode'
import { daysFromToday, toDateText } from '@/domain/dates'
import { times } from '@/domain/money'
import { orderTotal } from '@/domain/purchasing'
import { saleTotals, taxOn } from '@/domain/tax'

export const DEMO_PASSWORD = 'demo1234'

export interface StoredUser extends User {
  password: string
}

export interface Database {
  users: StoredUser[]
  categories: Category[]
  products: Product[]
  movements: StockMovement[]
  suppliers: Supplier[]
  purchases: PurchaseOrder[]
  receipts: Receipt[]
  /** The receipt that each checkout request produced, so a repeated request is not sold twice. */
  receiptIdBySaleKey: Record<string, string>
  /** Used for every new id, so ids never repeat. */
  nextNumber: number
}

const people: [username: string, fullName: string, role: Role][] = [
  ['manager', 'Rana Haddad', 'MANAGER'],
  ['cashier', 'Omar Nasser', 'CASHIER'],
  ['inventory', 'Lina Khoury', 'INVENTORY'],
  ['purchasing', 'Sami Darwish', 'PURCHASING'],
]

export function demoUserFor(role: Role): string {
  return people.find((person) => person[2] === role)![0]
}

/** Tax in percent. Invented for the demo, so that a basket mixes different rates. */
const categoryTaxRates: Record<string, number> = {
  Bakery: 0,
  Dairy: 5,
  Drinks: 5,
  'Fruit and vegetables': 0,
  Pantry: 5,
  Household: 10,
}
const categoryNames = Object.keys(categoryTaxRates)

type ProductRow = [
  sku: string,
  name: string,
  category: string,
  cost: number,
  price: number,
  reorderLevel: number,
  stockToday: number,
]

const productRows: ProductRow[] = [
  ['BAK-001', 'Flat bread, 7 loaves', 'Bakery', 32, 40, 40, 96],
  ['BAK-002', 'Sesame rings, pack of 6', 'Bakery', 38, 55, 20, 4],
  ['BAK-003', 'Toast bread 500 g', 'Bakery', 62, 85, 15, 22],
  ['DAI-001', 'Whole milk 1 L', 'Dairy', 98, 120, 30, 64],
  ['DAI-002', 'Plain yoghurt 1 kg', 'Dairy', 105, 135, 24, 19],
  ['DAI-003', 'White cheese 400 g', 'Dairy', 240, 295, 12, 31],
  ['DAI-004', 'Labneh 500 g', 'Dairy', 175, 220, 14, 0],
  ['DAI-005', 'Eggs, tray of 30', 'Dairy', 330, 390, 10, 17],
  ['DRI-001', 'Drinking water 1.5 L', 'Drinks', 22, 35, 60, 148],
  ['DRI-002', 'Orange juice 1 L', 'Drinks', 110, 150, 18, 26],
  ['DRI-003', 'Black tea 450 g', 'Drinks', 390, 480, 10, 23],
  ['DRI-004', 'Ground coffee 200 g', 'Drinks', 310, 395, 12, 9],
  ['FRU-001', 'Tomatoes 1 kg', 'Fruit and vegetables', 45, 70, 25, 52],
  ['FRU-002', 'Cucumbers 1 kg', 'Fruit and vegetables', 40, 65, 25, 38],
  ['FRU-003', 'Bananas 1 kg', 'Fruit and vegetables', 120, 160, 20, 7],
  ['FRU-004', 'Lemons 1 kg', 'Fruit and vegetables', 85, 115, 12, 28],
  ['PAN-001', 'Long grain rice 1 kg', 'Pantry', 145, 180, 30, 73],
  ['PAN-002', 'Sunflower oil 1 L', 'Pantry', 210, 255, 24, 41],
  ['PAN-003', 'Olive oil 1 L', 'Pantry', 720, 860, 8, 15],
  ['PAN-004', 'White sugar 1 kg', 'Pantry', 95, 118, 30, 58],
  ['PAN-005', 'Red lentils 1 kg', 'Pantry', 130, 165, 16, 34],
  ['PAN-006', 'Tomato paste 430 g', 'Pantry', 88, 115, 20, 0],
  ['PAN-007', 'Spaghetti 500 g', 'Pantry', 58, 78, 24, 47],
  ['HOU-001', 'Dish soap 750 ml', 'Household', 115, 150, 12, 29],
  ['HOU-002', 'Laundry powder 3 kg', 'Household', 520, 640, 6, 11],
  ['HOU-003', 'Paper tissues, box of 200', 'Household', 60, 85, 20, 36],
]

const supplierRows: [name: string, contact: string, terms: Supplier['paymentTerms']][] = [
  ['Ghouta Dairy Farms', 'Hala Mansour', 'COD'],
  ['Barada Foods Trading', 'Karim Aswad', 'NET30'],
  ['Qasioun Drinks', 'Nour Shami', 'NET15'],
  ['Clean Home Supplies', 'Fadi Issa', 'NET30'],
]

/** Sales of this morning, as [minutes after midnight, tender, [sku, quantity], ...]. */
type SaleRow = [minute: number, tenderType: TenderType, ...sold: [sku: string, qty: number][]]

const salesToday: SaleRow[] = [
  [1, 'CASH', ['BAK-001', 3], ['DAI-002', 2], ['FRU-001', 1]],
  [2, 'CARD', ['PAN-003', 2], ['PAN-001', 2], ['DAI-003', 1]],
  [3, 'CASH', ['DRI-001', 4], ['DRI-004', 1], ['BAK-003', 1]],
  [4, 'CASH', ['DAI-005', 1], ['DAI-001', 3], ['BAK-001', 2]],
  [5, 'CARD', ['HOU-002', 1], ['HOU-001', 1], ['PAN-002', 1]],
]

const DAYS_OF_HISTORY = 27
const SALES_PER_DAY = 6

export function createSeed(): Database {
  const categories = categoryNames.map((name, index) => ({ id: `cat-${index + 1}`, name }))
  const products = productRows.map((row, index) => createProduct(row, index, categories))
  const receipts = createReceipts(products)
  const suppliers = supplierRows.map(createSupplier)

  return {
    users: createUsers(),
    categories,
    products,
    receipts,
    receiptIdBySaleKey: {},
    movements: products.flatMap((product) => createLedger(product, receipts)),
    suppliers,
    purchases: createPurchases(suppliers, products),
    nextNumber: 5001,
  }
}

function createUsers(): StoredUser[] {
  const active = people.map(([username, fullName, role], index): StoredUser => {
    return {
      id: `user-${index + 1}`,
      username,
      fullName,
      role,
      status: 'ACTIVE',
      password: DEMO_PASSWORD,
    }
  })
  const formerCashier: StoredUser = {
    id: 'user-5',
    username: 'former',
    fullName: 'Maya Saleh',
    role: 'CASHIER',
    status: 'INACTIVE',
    password: DEMO_PASSWORD,
  }
  return [...active, formerCashier]
}

function createProduct(row: ProductRow, index: number, categories: Category[]): Product {
  const [sku, name, categoryName, costPrice, sellingPrice, reorderLevel, currentStock] = row
  // 621 is the barcode prefix for Syria. The rest is a made-up running number.
  const first12Digits = `621${String(100_200_000 + index * 137)}`
  return {
    id: `product-${index + 1}`,
    name,
    sku,
    barcode: first12Digits + checkDigit(first12Digits),
    categoryId: categories.find((category) => category.name === categoryName)!.id,
    categoryName,
    costPrice,
    sellingPrice,
    taxRate: categoryTaxRates[categoryName]!,
    reorderLevel,
    currentStock,
    status: 'ACTIVE',
  }
}

/** Four weeks of sales, oldest first, ending with this morning. */
function createReceipts(products: Product[]): Receipt[] {
  const receipts: Receipt[] = []
  for (let daysAgo = DAYS_OF_HISTORY; daysAgo >= 1; daysAgo--) {
    receipts.push(...createPastDay(daysAgo, products))
  }
  for (const [minute, tenderType, ...sold] of salesToday) {
    const items = sold.map(([sku, qty]) => {
      return { product: products.find((product) => product.sku === sku)!, qty }
    })
    receipts.push(createReceipt(timeOfDay(0, 0, minute), tenderType, items))
  }
  return receipts.map((receipt, index) => ({ ...receipt, receiptId: `R-${4001 + index}` }))
}

/** Spreads a day's sales over a few receipts. The same day always looks the same. */
function createPastDay(daysAgo: number, products: Product[]): Receipt[] {
  const baskets: SoldItem[][] = Array.from({ length: SALES_PER_DAY }, () => [])
  products.forEach((product, index) => {
    // Popular products have a high reorder level, and some days are busier than others.
    const usualUnits = product.reorderLevel / 6
    const busyness = 0.6 + ((index * 7 + daysAgo * 5) % 9) / 10
    const qty = Math.round(usualUnits * busyness)
    if (qty > 0) baskets[(index + daysAgo) % SALES_PER_DAY]!.push({ product, qty })
  })
  return baskets
    .filter((items) => items.length > 0)
    .map((items, index) => {
      const tenderType = (index + daysAgo) % 3 === 0 ? 'CARD' : 'CASH'
      return createReceipt(timeOfDay(daysAgo, 9 + index * 2, 20), tenderType, items)
    })
}

function timeOfDay(daysAgo: number, hour: number, minute: number): Date {
  const time = daysFromToday(-daysAgo)
  time.setHours(hour, minute, 0, 0)
  return time
}

interface SoldItem {
  product: Product
  qty: number
}

function createReceipt(time: Date, tenderType: TenderType, sold: SoldItem[]): Receipt {
  const lines = sold.map(({ product, qty }) => ({
    product,
    qty,
    taxRate: product.taxRate,
    lineTotal: times(product.sellingPrice, qty),
  }))
  const totals = saleTotals(lines)
  return {
    receiptId: '',
    createdAt: time.toISOString(),
    cashierName: 'Omar Nasser',
    items: lines.map(({ product, qty, taxRate, lineTotal }) => ({
      productId: product.id,
      name: product.name,
      qty,
      unitPrice: product.sellingPrice,
      lineTotal,
      taxAmount: taxOn(lineTotal, taxRate),
    })),
    ...totals,
    tenderType,
    tenderAmount: totals.total,
    changeDue: 0,
  }
}

function createSupplier(row: (typeof supplierRows)[number], index: number): Supplier {
  const [name, contactPerson, paymentTerms] = row
  return {
    id: `supplier-${index + 1}`,
    name,
    contactPerson,
    phone: `+963 11 555 01${10 + index}`,
    email: `orders@supplier${index + 1}.example`,
    address: 'Damascus',
    paymentTerms,
    status: 'ACTIVE',
  }
}

/**
 * Rebuilds a product's history so that it ends exactly at today's stock: each week starts with a
 * delivery of what was sold during that week.
 */
function createLedger(product: Product, receipts: Receipt[]): StockMovement[] {
  const ledger: StockMovement[] = []
  let balance = product.currentStock

  function add(
    entry: Pick<StockMovement, 'type' | 'quantityDelta' | 'referenceId' | 'userName'>,
    time: string,
  ) {
    balance += entry.quantityDelta
    ledger.push({
      ...entry,
      id: `move-${product.id}-${ledger.length}`,
      productId: product.id,
      balanceAfter: balance,
      note: null,
      createdAt: time,
    })
  }

  for (let week = 4; week >= 1; week--) {
    const weekStart = timeOfDay(week * 7, 7, 30).toISOString()
    const weekEnd = timeOfDay((week - 1) * 7, 7, 30).toISOString()
    const isLastWeek = week === 1
    const sales = receipts
      .filter((receipt) => receipt.createdAt >= weekStart)
      .filter((receipt) => isLastWeek || receipt.createdAt < weekEnd)
      .flatMap((receipt) => receipt.items.map((item) => ({ receipt, item })))
      .filter((sale) => sale.item.productId === product.id)

    const unitsSold = sales.reduce((total, sale) => total + sale.item.qty, 0)
    if (unitsSold === 0) continue
    add(
      {
        type: 'PURCHASE_RECEIPT',
        quantityDelta: unitsSold,
        referenceId: `GRN-${2005 - week}`,
        userName: 'Lina Khoury',
      },
      weekStart,
    )
    for (const { receipt, item } of sales) {
      add(
        {
          type: 'SALE',
          quantityDelta: -item.qty,
          referenceId: receipt.receiptId,
          userName: receipt.cashierName,
        },
        receipt.createdAt,
      )
    }
  }
  return ledger
}

function createPurchases(suppliers: Supplier[], products: Product[]): PurchaseOrder[] {
  function order(
    id: string,
    supplier: Supplier,
    status: PurchaseStatus,
    arrivesInDays: number,
    lines: [sku: string, qty: number][],
  ): PurchaseOrder {
    const items = lines.map(([sku, qty]) => {
      const product = products.find((candidate) => candidate.sku === sku)!
      return {
        productId: product.id,
        productName: product.name,
        sku,
        qty,
        unitCost: product.costPrice,
        receivedQty: 0,
      }
    })
    const isDecided = status !== 'DRAFT' && status !== 'PENDING'
    return {
      id,
      supplierId: supplier.id,
      supplierName: supplier.name,
      status,
      expectedDate: toDateText(daysFromToday(arrivesInDays)),
      createdAt: daysFromToday(-2).toISOString(),
      createdBy: 'Sami Darwish',
      decidedBy: isDecided ? 'Rana Haddad' : null,
      rejectionReason: status === 'REJECTED' ? 'We still have enough rice for two weeks.' : null,
      totalCost: orderTotal(items),
      items,
      goodsReceivedNotes: [],
    }
  }

  const [dairy, foods, drinks, household] = suppliers as [Supplier, Supplier, Supplier, Supplier]
  return [
    order('PO-1006', dairy, 'PENDING', 1, [
      ['DAI-004', 30],
      ['DAI-002', 24],
    ]),
    order('PO-1005', foods, 'ISSUED', 0, [
      ['PAN-006', 48],
      ['PAN-007', 24],
    ]),
    order('PO-1004', household, 'DRAFT', 5, [['HOU-002', 10]]),
    order('PO-1003', foods, 'REJECTED', 2, [['PAN-001', 200]]),
    order('PO-1002', drinks, 'ISSUED', 2, [['DRI-004', 24]]),
  ]
}
