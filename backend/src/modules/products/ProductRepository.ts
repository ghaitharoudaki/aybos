import type { Queryable } from '../../database/database.js'

export interface Product {
  id: number
  name: string
  sku: string
  barcode: string
  categoryId: number
  categoryName: string
  costPrice: number
  sellingPrice: number
  taxRate: number
  reorderLevel: number
  currentStock: number
  isActive: boolean
}

export type NewProduct = Omit<Product, 'id' | 'categoryName' | 'currentStock' | 'isActive'>
export type ProductChanges = Partial<Omit<NewProduct, 'sellingPrice'> & { isActive: boolean }>

const SELECT_PRODUCT = `
  SELECT products.product_id AS id,
         products.name,
         products.sku,
         products.barcode,
         products.category_id AS "categoryId",
         categories.name AS "categoryName",
         products.cost_price AS "costPrice",
         products.selling_price AS "sellingPrice",
         products.tax_rate AS "taxRate",
         products.reorder_level AS "reorderLevel",
         inventory.current_stock AS "currentStock",
         products.is_active AS "isActive"
  FROM products
  JOIN categories ON categories.category_id = products.category_id
  JOIN inventory ON inventory.product_id = products.product_id`

export class ProductRepository {
  constructor(private readonly db: Queryable) {}

  async findAll(): Promise<Product[]> {
    const { rows } = await this.db.query(`${SELECT_PRODUCT} ORDER BY products.name`)
    return rows
  }

  async findAllOnSale(): Promise<Product[]> {
    const { rows } = await this.db.query(
      `${SELECT_PRODUCT} WHERE products.is_active ORDER BY products.name`,
    )
    return rows
  }

  /** What the till asks: exactly this barcode or SKU, and only products on sale. */
  async findOnSaleByCode(code: string): Promise<Product[]> {
    const { rows } = await this.db.query(
      `${SELECT_PRODUCT}
       WHERE products.is_active AND (products.barcode = $1 OR products.sku = UPPER($1))`,
      [code],
    )
    return rows
  }

  async findById(productId: number): Promise<Product | null> {
    const { rows } = await this.db.query(`${SELECT_PRODUCT} WHERE products.product_id = $1`, [
      productId,
    ])
    return rows[0] ?? null
  }

  async findByIds(productIds: number[]): Promise<Product[]> {
    const { rows } = await this.db.query(
      `${SELECT_PRODUCT} WHERE products.product_id = ANY($1::bigint[])`,
      [productIds],
    )
    return rows
  }

  /** Like findById, but nobody else can change the product until the transaction ends. */
  async findByIdAndLock(productId: number): Promise<Product | null> {
    const { rows } = await this.db.query(
      `${SELECT_PRODUCT} WHERE products.product_id = $1 FOR UPDATE OF products`,
      [productId],
    )
    return rows[0] ?? null
  }

  async findNameByBarcodeOrSku(column: 'barcode' | 'sku', value: string): Promise<string> {
    const { rows } = await this.db.query(`SELECT name FROM products WHERE ${column} = $1`, [value])
    return rows[0]?.name ?? 'another product'
  }

  /** The database adds the matching inventory row, with stock 0, by itself. */
  async create(product: NewProduct): Promise<number> {
    const { rows } = await this.db.query(
      `INSERT INTO products
         (name, sku, barcode, category_id, cost_price, selling_price, tax_rate, reorder_level)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING product_id`,
      [
        product.name,
        product.sku,
        product.barcode,
        product.categoryId,
        product.costPrice,
        product.sellingPrice,
        product.taxRate,
        product.reorderLevel,
      ],
    )
    return rows[0].product_id
  }

  /** Values that are left out stay as they are. */
  async update(productId: number, changes: ProductChanges) {
    await this.db.query(
      `UPDATE products
       SET name = COALESCE($2, name),
           sku = COALESCE($3, sku),
           barcode = COALESCE($4, barcode),
           category_id = COALESCE($5, category_id),
           cost_price = COALESCE($6, cost_price),
           tax_rate = COALESCE($7, tax_rate),
           reorder_level = COALESCE($8, reorder_level),
           is_active = COALESCE($9, is_active)
       WHERE product_id = $1`,
      [
        productId,
        changes.name,
        changes.sku,
        changes.barcode,
        changes.categoryId,
        changes.costPrice,
        changes.taxRate,
        changes.reorderLevel,
        changes.isActive,
      ],
    )
  }

  async setPrice(productId: number, sellingPrice: number) {
    await this.db.query('UPDATE products SET selling_price = $2 WHERE product_id = $1', [
      productId,
      sellingPrice,
    ])
  }
}
