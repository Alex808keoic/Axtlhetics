'use client'

import { useState } from 'react'
import { Trophy } from 'lucide-react'
import { CATEGORY_TILE } from '@/components/category-tone'
import {
  describeSportLog,
  SPORT_AMOUNT_LABELS,
  SPORT_EFFORT_LABELS,
  type LoggableSport,
} from '@/lib/domain/profile/sport-log'
import type { SportAmount, SportEffort } from '@/lib/domain/profile/types'
import { useAxtlhetics } from '@/lib/state/store'
import { cn } from '@/lib/utils'

const AMOUNTS = Object.keys(SPORT_AMOUNT_LABELS) as SportAmount[]
const EFFORTS = Object.keys(SPORT_EFFORT_LABELS) as SportEffort[]

/**
 * «¿Cómo fue el baloncesto?» (D-147): cuánto y cómo de duro, en dos toques.
 * En Inicio solo sale lo que falta por contar; en Recuperación se puede corregir.
 */
export function SportLogCards({ pendingOnly = false, className }: { pendingOnly?: boolean; className?: string }) {
  const { loggableSports, today } = useAxtlhetics()
  // Lo contestado en esta visita se queda a la vista, con lo que AXIS hace con ello.
  const [answered, setAnswered] = useState<readonly string[]>([])
  const keyOf = (item: LoggableSport) => `${item.activity.id}·${item.day}`
  const shown = loggableSports.filter((item) => !pendingOnly || item.log === null || answered.includes(keyOf(item)))
  if (shown.length === 0) return null
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {shown.map((item) => (
        <SportLogCard
          key={keyOf(item)}
          item={item}
          isToday={item.day === today}
          onAnswered={() => setAnswered((current) => [...current, keyOf(item)])}
        />
      ))}
    </div>
  )
}

function SportLogCard({ item, isToday, onAnswered }: { item: LoggableSport; isToday: boolean; onAnswered: () => void }) {
  const { logSport } = useAxtlhetics()
  const { activity, day, log } = item
  // El primer toque aún no se guarda: falta decir cómo de duro.
  const [amount, setAmount] = useState<SportAmount | null>(log?.amount ?? null)

  const save = (next: SportAmount, effort: SportEffort | null) => {
    onAnswered()
    void logSport(activity.id, { dayKey: day, amount: next, effort })
  }
  const pickAmount = (next: SportAmount) => {
    setAmount(next)
    if (next === 'nada') save(next, null)
    else if (log?.effort) save(next, log.effort)
  }

  return (
    <section className="rounded-2xl border border-border bg-surface px-4 py-4 shadow-card" aria-label={`Cómo fue ${activity.name}`}>
      <div className="flex items-center gap-3.5">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', CATEGORY_TILE.brand)}>
          <Trophy className="h-5 w-5" strokeWidth={2} />
        </span>
        <span className="flex-1">
          <span className="block text-callout font-semibold">
            {activity.name} de {isToday ? 'hoy' : 'ayer'}
          </span>
          <span className="block text-footnote text-muted-foreground">¿Cuánto hiciste?</span>
        </span>
      </div>
      <Choices label="Cuánto hiciste" options={AMOUNTS} labels={SPORT_AMOUNT_LABELS} value={amount} onPick={pickAmount} />
      {amount !== null && amount !== 'nada' && (
        <div className="ax-fade">
          <p className="mt-3 text-footnote text-muted-foreground">¿Cómo de duro fue?</p>
          <Choices
            label="Cómo de duro fue"
            options={EFFORTS}
            labels={SPORT_EFFORT_LABELS}
            value={log?.effort ?? null}
            onPick={(effort) => save(amount, effort)}
          />
        </div>
      )}
      <p className="text-footnote text-muted-foreground text-pretty" aria-live="polite">
        {log && log.amount === amount && <span className="mt-3 block">{describeSportLog(log, activity)}</span>}
      </p>
    </section>
  )
}

function Choices<T extends string>({
  label,
  options,
  labels,
  value,
  onPick,
}: {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  value: T | null
  onPick: (option: T) => void
}) {
  return (
    <div className="mt-2 flex gap-2" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onPick(option)}
          className={cn(
            'ax-press min-h-11 flex-1 rounded-full px-2 text-subhead font-semibold transition-colors',
            value === option ? 'bg-primary text-primary-foreground' : 'bg-fill text-foreground',
          )}
        >
          {labels[option]}
        </button>
      ))}
    </div>
  )
}
