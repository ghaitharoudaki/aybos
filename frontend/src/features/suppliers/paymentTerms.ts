import type { Supplier } from '@/api/types'

export const PAYMENT_TERMS: Record<Supplier['paymentTerms'], string> = {
  COD: 'Cash on delivery',
  NET15: 'Within 15 days',
  NET30: 'Within 30 days',
  NET60: 'Within 60 days',
}
