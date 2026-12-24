'use client'

import { useMemo } from 'react'
import { ArrowLeft } from 'lucide-react'
import { CircularMetric } from '@/components/circular-metric'
import { LOAD_COLOR, LOAD_TONE } from '@/components/recovery-band'
import { EmptyNote, SectionHeader } from '@/components/section-header'
import { WEEKDAY_INITIALS, WEEKDAY_LABELS, formatRelativeDay, weekdayOfKey } from '@/lib/domain/shared/dates'
import {
  TRAINING_LOAD_BAND_LABELS,
  TRAINING_LOAD_THRESHOLDS,
  TRAINING_LOAD_WINDOW_DAYS,
  trainingLoadBreakdown,
  type TrainingLoadBand,
} from '@/lib/domain/workouts/load'
import { EFFORT_LABELS, type SessionIntensity } from '@/lib/domain/workouts/types'
import { useAxtlhetics } from '@/lib/state/store'
import { cn } from '@/lib/utils'

/** Qué significa cada banda. En la Carga «más» no es «mejor» (D-008). */
const BAND_MEANING: Record<TrainingLoadBand, string> = {
  baja: 'Has entrenado poco estos días. Hay margen para sumar.',
  moderada: 'Estás en la zona buscada: entrenas con constancia sin pasarte.',
  alta: 'Has acumulado mucho trabajo estos días. Con la carga alta, AXIS aligera el día para que lo asimiles.',
}

const INTENSITY_LABELS: Record<SessionIntensity, string> = {
  ligera: 'Ligera',
  moderada: 'Moderada',
  alta: 'Alta',
}

const SCALE: { band: TrainingLoadBand; range: string }[] = [
  { band: 'baja', range: `0–${TRAINING_LOAD_THRESHOLDS.moderada - 1}` },
  { band: 'moderada', range: `${TRAINING_LOAD_THRESHOLDS.moderada}–${TRAINING_LOAD_THRESHOLDS.alta - 1}` },
  { band: 'alta', range: `${TRAINING_LOAD_THRESHOLDS.alta}–100` },
]

/** Puntos para enseñar: enteros, y «<1» para lo que suma algo pero menos de uno. */
function formatPoints(points: number): string {
  if (points > 0 && points < 1) return '<1'
  return String(Math.round(points))
}

/**
 * El detalle de la Carga, al que se llega tocándola en Inicio: el número, qué quiere
 * decir, día a día de dónde sale, qué sesiones lo suman y cómo se calcula.
 * Usa la misma fórmula que la Carga (`lib/domain/workouts/load.ts`), no una propia.
 */
export function CargaScreen({ onBack }: { onBack: () => void }) {
  const { trainingLoad, sessions, today } = useAxtlhetics()
  const breakdown = useMemo(() => trainingLoadBreakdown(sessions, today), [sessions, today])
  const ok = trainingLoad.status === 'ok'
  const maxDay = Math.max(...breakdown.days.map((day) => day.points), 1)
  const oldest = breakdown.days[0]

  return (
    <div className="px-5 pb-12">
      <header className="flex items-center pt-2 pb-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver a Inicio"
          className="ax-press -ml-2 flex h-11 w-11 items-center justify-center"
        >
          <ArrowLeft className="h-[22px] w-[22px] text-foreground" strokeWidth={1.75} />
        </button>
      </header>

      <p className="mt-3 text-caption font-bold tracking-[0.08em] text-primary uppercase">
        Últimos {TRAINING_LOAD_WINDOW_DAYS} días
      </p>
      <h1 className="mt-1 text-title-lg font-extrabold">Tu carga</h1>

      {/* Protagonista: el número y lo que significa. */}
      <section className="mt-6 flex items-center gap-5 rounded-[28px] bg-surface px-5 py-6 shadow-card-lg">
        <CircularMetric
          value={ok ? trainingLoad.value : 0}
          tone={ok ? LOAD_TONE[trainingLoad.band] : 'neutral'}
          size={112}
          stroke={6}
        >
          <span className="flex flex-col items-center leading-none">
            <span className="text-display font-bold tabular-nums">{ok ? trainingLoad.value : '—'}</span>
            <span className="mt-1 text-caption text-muted-foreground">/100</span>
          </span>
        </CircularMetric>
        <div className="min-w-0 flex-1">
          <p className={cn('text-headline font-bold', ok ? LOAD_COLOR[trainingLoad.band] : 'text-muted-foreground')}>
            {ok ? TRAINING_LOAD_BAND_LABELS[trainingLoad.band] : 'Sin datos'}
          </p>
          <p className="mt-1 text-subhead text-muted-foreground text-pretty">
            {ok ? BAND_MEANING[trainingLoad.band] : trainingLoad.reason}
          </p>
          {ok && (
            <p className="mt-2 text-footnote tabular-nums text-muted-foreground">
              {trainingLoad.sessionCount === 1 ? '1 sesión' : `${trainingLoad.sessionCount} sesiones`} en la cuenta
            </p>
          )}
        </div>
      </section>

      {ok && (
        <>
          {/* Día a día: de dónde sale el número. */}
          <SectionHeader title="Día a día" />
          <div className="rounded-2xl border border-border bg-surface px-4 pt-5 pb-4 shadow-card">
            <div className="flex h-28 items-end justify-between gap-2" role="list">
              {breakdown.days.map((day) => {
                const share = day.points / maxDay
                return (
                  <div
                    key={day.dayKey}
                    role="listitem"
                    aria-label={`${WEEKDAY_LABELS[weekdayOfKey(day.dayKey)]}: ${formatPoints(day.points)} puntos`}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  >
                    {day.points > 0 && (
                      <span className="text-caption font-semibold tabular-nums text-foreground/80">
                        {formatPoints(day.points)}
                      </span>
                    )}
                    <span
                      className={cn('w-full max-w-7 rounded-md', day.points > 0 ? 'bg-primary' : 'bg-track')}
                      style={{ height: day.points > 0 ? `${Math.max(8, Math.round(share * 72))}px` : '4px' }}
                    />
                  </div>
                )
              })}
            </div>
            <div className="mt-2 flex justify-between gap-2">
              {breakdown.days.map((day) => (
                <span
                  key={day.dayKey}
                  className={cn(
                    'flex-1 text-center text-caption',
                    day.dayKey === today ? 'font-bold text-primary' : 'text-muted-foreground',
                  )}
                >
                  {WEEKDAY_INITIALS[weekdayOfKey(day.dayKey)]}
                </span>
              ))}
            </div>
          </div>
          {oldest && (
            <p className="mt-3 text-footnote text-muted-foreground text-pretty">
              {breakdown.leavingTomorrow > 0
                ? `Mañana deja de contar el ${WEEKDAY_LABELS[weekdayOfKey(oldest.dayKey)].toLowerCase()}: si no entrenas, tu carga bajará unos ${formatPoints(breakdown.leavingTomorrow)} puntos.`
                : `Mañana deja de contar el ${WEEKDAY_LABELS[weekdayOfKey(oldest.dayKey)].toLowerCase()}, que no suma nada: tu carga no bajará por eso.`}
            </p>
          )}

          {/* Lo que suma cada sesión. */}
          <SectionHeader title="Lo que suma" detail="puntos" />
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            {breakdown.sessions.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-callout font-medium">{item.title}</span>
                  <span className="block text-footnote text-muted-foreground tabular-nums">
                    {formatRelativeDay(item.dayKey, today)} · {item.minutes} min · {INTENSITY_LABELS[item.intensity]}
                    {item.effort !== null && ` · ${EFFORT_LABELS[item.effort as keyof typeof EFFORT_LABELS]}`}
                  </span>
                </span>
                <span className="shrink-0 text-callout font-semibold tabular-nums text-foreground">
                  +{formatPoints(item.points)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {!ok && (
        <EmptyNote className="mt-6">
          En cuanto completes un entrenamiento, aquí verás de dónde sale tu carga día a día.
        </EmptyNote>
      )}

      {/* Cómo se calcula: corto y sin fórmulas. */}
      <SectionHeader title="Cómo se calcula" />
      <p className="text-subhead text-muted-foreground text-pretty">
        Suma tus entrenamientos completados de los últimos {TRAINING_LOAD_WINDOW_DAYS} días: cuántos minutos duraron,
        con qué intensidad y cuánto te costaron. Una semana muy exigente, de cinco sesiones largas e intensas, llega a
        100. Es una orientación, no una medida médica.
      </p>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {SCALE.map(({ band, range }) => {
          const current = ok && trainingLoad.band === band
          return (
            <li
              key={band}
              className={cn(
                'rounded-2xl border px-2 py-3 text-center',
                current ? 'border-border-strong bg-surface shadow-card' : 'border-border',
              )}
            >
              <p className={cn('text-subhead font-semibold', current ? LOAD_COLOR[band] : 'text-foreground')}>
                {TRAINING_LOAD_BAND_LABELS[band]}
              </p>
              <p className="mt-0.5 text-caption tabular-nums text-muted-foreground">{range}</p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
