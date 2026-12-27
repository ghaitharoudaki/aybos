import { Router } from 'express'
import { z } from 'zod'
import { day, readInput } from '../../http/readInput.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'
import type { AlertService } from './AlertService.js'
import type { ReportingService } from './ReportingService.js'

const reportInput = z.object({ date: day('Choose a day, for example 2026-03-14.') })

export function createReportController(
  alertService: AlertService,
  reportingService: ReportingService,
) {
  const router = Router()

  router.get(
    '/alerts/low-stock',
    allowOnly('MANAGER', 'INVENTORY', 'PURCHASING'),
    async (_request, response) => {
      const alerts = await alertService.findLowStock()
      response.json(alerts.map((alert) => ({ ...alert, productId: String(alert.productId) })))
    },
  )

  router.get('/reports/daily', allowOnly('MANAGER'), async (request, response) => {
    const { date } = readInput(reportInput, request.query)
    response.json(await reportingService.createDailyReport(date))
  })

  return router
}
