import { Router } from 'express'
import { z } from 'zod'
import { parseId } from '../../http/ids.js'
import { readInput, requiredText } from '../../http/readInput.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'
import type { Supplier } from './SupplierRepository.js'
import type { SupplierService } from './SupplierService.js'

const newSupplierInput = z.object({
  name: requiredText('Enter the company name.'),
  contactPerson: requiredText('Enter who to ask for.', 100),
  phone: z
    .string({ error: 'Enter a phone number.' })
    .trim()
    .regex(/^\+?[\d\s()-]{7,20}$/, 'Enter a phone number, for example +963 11 555 0100.'),
  email: z
    .string({ error: 'Enter an email address.' })
    .trim()
    .max(120)
    .regex(/^\S+@\S+\.\S+$/, 'Enter an email address, for example orders@company.com.'),
  address: z.string().trim().max(255, 'This address is too long.'),
  paymentTerms: z.enum(['COD', 'NET15', 'NET30', 'NET60'], { error: 'Choose the payment terms.' }),
})

const supplierChangesInput = newSupplierInput.partial().extend({
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})

export function createSupplierController(supplierService: SupplierService) {
  const router = Router()
  const supplierRoles = allowOnly('MANAGER', 'PURCHASING')

  router.get('/suppliers', supplierRoles, async (_request, response) => {
    const suppliers = await supplierService.findAll()
    response.json(suppliers.map(toPublicSupplier))
  })

  router.post('/suppliers', supplierRoles, async (request, response) => {
    const supplier = await supplierService.create(readInput(newSupplierInput, request.body))
    response.status(201).json(toPublicSupplier(supplier))
  })

  router.put('/suppliers/:id', supplierRoles, async (request, response) => {
    const supplierId = parseId(request.params.id, 'supplier')
    const changes = readInput(supplierChangesInput, request.body)
    response.json(toPublicSupplier(await supplierService.update(supplierId, changes)))
  })

  router.delete('/suppliers/:id', supplierRoles, async (request, response) => {
    const supplierId = parseId(request.params.id, 'supplier')
    response.json({ outcome: await supplierService.remove(supplierId) })
  })

  return router
}

function toPublicSupplier(supplier: Supplier) {
  return { ...supplier, id: String(supplier.id) }
}
