// The daily sales summary and cash reconciliation (UC-13).

import { useDailyReport } from '@/api/queries'
import { config } from '@/config'
import { daysFromToday, formatDay, toDateText, todayText } from '@/domain/dates'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/fields'
import { PageHeader } from '@/ui/PageHeader'
import { PageError, PageLoading } from '@/ui/PageStates'
import { useFilters } from '@/ui/useFilters'
import { usePrint } from '@/ui/usePrint'
import { ReportFigures } from './ReportFigures'

export function DailyReportPage() {
  const { filter, setFilter } = useFilters()
  const day = filter('date') || todayText()
  const report = useDailyReport(day)
  const hasSales = report.isSuccess && report.data.count > 0

  const { print, printout } = usePrint(
    hasSales && (
      <>
        <p className="text-xl font-bold">{config.storeName}</p>
        <h1 className="mb-6 text-2xl font-extrabold">Daily report, {formatDay(day)}</h1>
        <ReportFigures report={report.data} />
      </>
    ),
  )

  return (
    <>
      <PageHeader
        title="Daily report"
        detail={formatDay(day)}
        actions={hasSales && <Button onClick={print}>Print report</Button>}
      />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <TextField
          label="Day"
          type="date"
          max={todayText()}
          value={day}
          onChange={(event) => setFilter('date', event.target.value)}
        />
        <Button onClick={() => setFilter('date', '')}>Today</Button>
        <Button onClick={() => setFilter('date', toDateText(daysFromToday(-1)))}>Yesterday</Button>
      </div>
      <div className="max-w-4xl">
        {report.isPending && <PageLoading />}
        {report.isError && <PageError error={report.error} onReload={() => report.refetch()} />}
        {report.isSuccess && !hasSales && (
          <p className="rounded-md bg-sheet px-6 py-12 text-center">
            No sales activity recorded for {formatDay(day)}. Choose another day above.
          </p>
        )}
        {hasSales && <ReportFigures report={report.data} />}
      </div>
      {printout}
    </>
  )
}
