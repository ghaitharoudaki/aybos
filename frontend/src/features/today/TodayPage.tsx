// The first page of the day. It answers one question: what needs me now? Each role sees only the
// tasks it can act on.

import { Link } from 'react-router-dom'
import { useDailyReport, useLowStock, usePurchases } from '@/api/queries'
import { useUser } from '@/app/session'
import { config } from '@/config'
import { formatDay, todayText } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import { can } from '@/domain/permissions'
import { TenderSplit } from '@/features/reports/TenderSplit'
import { buttonClasses } from '@/ui/Button'
import { PageHeader } from '@/ui/PageHeader'
import { PageError, PageLoading } from '@/ui/PageStates'
import { LowStockSection } from './LowStockSection'
import { findTasks, type Task } from './tasks'

export function TodayPage() {
  const user = useUser()
  const purchases = usePurchases()
  const alerts = useLowStock()

  if (purchases.isPending || alerts.isPending) return <PageLoading />
  if (purchases.isError || alerts.isError) {
    return (
      <PageError
        error={purchases.error ?? alerts.error}
        onReload={() => {
          void purchases.refetch()
          void alerts.refetch()
        }}
      />
    )
  }

  const tasks = findTasks(user.role, purchases.data, alerts.data)
  const firstName = user.fullName.split(' ')[0]

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}. ${countTasks(tasks.length)}`}
        detail={formatDay(todayText())}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
        <TaskList tasks={tasks} />
        <div className="space-y-6">
          {can(user.role, 'report.view') && <SalesToday />}
          <LowStockSection alerts={alerts.data} orders={purchases.data} />
        </div>
      </div>
    </>
  )
}

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  return hour < 18 ? 'Good afternoon' : 'Good evening'
}

function countTasks(count: number): string {
  if (count === 0) return 'Nothing needs you right now.'
  return count === 1 ? '1 thing needs you.' : `${count} things need you.`
}

function TaskList({ tasks }: { tasks: Task[] }) {
  if (tasks.length === 0) {
    return (
      <p className="panel px-5 py-10 text-center">
        You are all caught up. New orders, deliveries and low stock will appear here.
      </p>
    )
  }
  return (
    <ul className="panel divide-y divide-rail">
      {tasks.map((task, index) => (
        <li key={task.id} className="px-5 py-4">
          <h2 className="text-lg font-semibold leading-snug">{task.title}</h2>
          <p className="mb-3 mt-1 max-w-prose text-ink-soft">{task.detail}</p>
          {/* Only the first task gets the strong button, so there is one clear place to start. */}
          <Link to={task.path} className={buttonClasses(index === 0 ? 'primary' : 'secondary')}>
            {task.actionLabel}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function SalesToday() {
  const report = useDailyReport(todayText())
  if (report.isPending) return <PageLoading />
  if (report.isError) return <PageError error={report.error} onReload={() => report.refetch()} />

  const { revenue, count } = report.data
  return (
    <section className="panel p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-medium text-ink-soft">Sales today</h2>
        <Link to="/reports" className="text-link">
          Daily report
        </Link>
      </div>
      {count === 0 ? (
        <p className="mt-1">No sales yet. The first receipt will show up here.</p>
      ) : (
        <>
          <p className="mb-4 mt-1">
            <span className="text-3xl font-semibold tracking-tight">{formatMoney(revenue)}</span>{' '}
            {config.currency} from {count} sales
          </p>
          <TenderSplit report={report.data} />
        </>
      )}
    </section>
  )
}
