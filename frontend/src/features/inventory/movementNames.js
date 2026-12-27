export const MOVEMENT_NAMES = {
  SALE: 'Sale',
  PURCHASE_RECEIPT: 'Delivery',
  DAMAGE: 'Damaged',
  EXPIRY: 'Expired',
  ADJUSTMENT: 'Missing',
}

/** Reasons for a write-off (UC-08). Shrinkage is stored as ADJUSTMENT. */
export const WRITE_OFF_REASONS = ['DAMAGE', 'EXPIRY', 'ADJUSTMENT']
