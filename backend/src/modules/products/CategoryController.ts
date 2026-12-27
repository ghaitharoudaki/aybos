// Product categories (UC-04). They only have a name, so this small module needs no separate service.

import { Router } from 'express'
import { z } from 'zod'
import { violatedConstraint, type Database } from '../../database/database.js'
import { duplicate, notFound } from '../../http/ApiError.js'
import { parseId } from '../../http/ids.js'
import { readInput, requiredText } from '../../http/readInput.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'

const categoryInput = z.object({ name: requiredText('Enter a name.', 80) })
const COLUMNS = 'category_id::text AS id, name'

export function createCategoryController(database: Database) {
  const router = Router()

  router.get(
    '/categories',
    allowOnly('MANAGER', 'INVENTORY', 'PURCHASING'),
    async (_request, response) => {
      const { rows } = await database.query(`SELECT ${COLUMNS} FROM categories ORDER BY name`)
      response.json(rows)
    },
  )

  router.post('/categories', allowOnly('MANAGER'), async (request, response) => {
    const { name } = readInput(categoryInput, request.body)
    const { rows } = await explainTakenName(() =>
      database.query(`INSERT INTO categories (name) VALUES ($1) RETURNING ${COLUMNS}`, [name]),
    )
    response.status(201).json(rows[0])
  })

  router.put('/categories/:id', allowOnly('MANAGER'), async (request, response) => {
    const categoryId = parseId(request.params.id, 'category')
    const { name } = readInput(categoryInput, request.body)
    const { rows } = await explainTakenName(() =>
      database.query(
        `UPDATE categories SET name = $2 WHERE category_id = $1 RETURNING ${COLUMNS}`,
        [categoryId, name],
      ),
    )
    if (rows.length === 0) throw notFound('category')
    response.json(rows[0])
  })

  return router
}

async function explainTakenName<Result>(save: () => Promise<Result>): Promise<Result> {
  try {
    return await save()
  } catch (error) {
    const constraint = violatedConstraint(error)
    if (constraint === 'uq_categories_name' || constraint === 'categories_name_key') {
      throw duplicate('name', 'A category with this name already exists.')
    }
    throw error
  }
}
