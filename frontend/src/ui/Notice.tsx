import type { ReactNode } from 'react'

type Tone = 'info' | 'good' | 'warning' | 'error'

const TONES: Record<Tone, string> = {
  info: 'border-berry/30 bg-berry-wash',
  good: 'border-ok/30 bg-ok-wash',
  warning: 'border-low/40 bg-low-wash',
  error: 'border-out/40 bg-out-wash',
}

/** A message that sits next to the thing it is about. Errors are read out at once. */
export function Notice(props: { tone: Tone; children: ReactNode; action?: ReactNode }) {
  return (
    <div
      role={props.tone === 'error' ? 'alert' : 'status'}
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border px-4 py-2.5 ${TONES[props.tone]}`}
    >
      <div className="min-w-0 flex-1">{props.children}</div>
      {props.action}
    </div>
  )
}
