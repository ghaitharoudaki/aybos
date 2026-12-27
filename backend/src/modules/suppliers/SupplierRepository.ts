import type { Queryable } from '../../database/database.js'

export type PaymentTerms = 'COD' | 'NET15' | 'NET30' | 'NET60'

export interface Supplier {
  id: number
  name: string
  contactPerson: string
  phone: string
  email: string
  address: string
  paymentTerms: PaymentTerms
  status: 'ACTIVE' | 'INACTIVE'
}

export type NewSupplier = Omit<Supplier, 'id' | 'status'>
export type SupplierChanges = Partial<Omit<Supplier, 'id'>>

const SUPPLIER_COLUMNS = `
  supplier_id AS id,
  name,
  COALESCE(contact_name, '') AS "contactPerson",
  COALESCE(phone, '') AS phone,
  COALESCE(email, '') AS email,
  COALESCE(address, '') AS address,
  COALESCE(payment_terms, 'COD') AS "paymentTerms",
  status`

export class SupplierRepository {
  constructor(private readonly db: Queryable) {}

  async findAll(): Promise<Supplier[]> {
    const { rows } = await this.db.query(`SELECT ${SUPPLIER_COLUMNS} FROM suppliers ORDER BY name`)
    return rows
  }

  async findById(supplierId: number): Promise<Supplier | null> {
    const { rows } = await this.db.query(
      `SELECT ${SUPPLIER_COLUMNS} FROM suppliers WHERE supplier_id = $1`,
      [supplierId],
    )
    return rows[0] ?? null
  }

  async create(supplier: NewSupplier): Promise<Supplier> {
    const { rows } = await this.db.query(
      `INSERT INTO suppliers (name, contact_name, phone, email, address, payment_terms, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
       RETURNING ${SUPPLIER_COLUMNS}`,
      [
        supplier.name,
        supplier.contactPerson,
        supplier.phone,
        supplier.email,
        supplier.address,
        supplier.paymentTerms,
      ],
    )
    return rows[0]
  }

  /** Values that are left out stay as they are. Returns null when the supplier does not exist. */
  async update(supplierId: number, changes: SupplierChanges): Promise<Supplier | null> {
    const { rows } = await this.db.query(
      `UPDATE suppliers
       SET name = COALESCE($2, name),
           contact_name = COALESCE($3, contact_name),
           phone = COALESCE($4, phone),
           email = COALESCE($5, email),
           address = COALESCE($6, address),
           payment_terms = COALESCE($7, payment_terms),
           status = COALESCE($8, status)
       WHERE supplier_id = $1
       RETURNING ${SUPPLIER_COLUMNS}`,
      [
        supplierId,
        changes.name,
        changes.contactPerson,
        changes.phone,
        changes.email,
        changes.address,
        changes.paymentTerms,
        changes.status,
      ],
    )
    return rows[0] ?? null
  }

  async delete(supplierId: number): Promise<boolean> {
    const { rowCount } = await this.db.query('DELETE FROM suppliers WHERE supplier_id = $1', [
      supplierId,
    ])
    return rowCount === 1
  }
}
