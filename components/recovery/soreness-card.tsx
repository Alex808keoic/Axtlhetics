'use client'

import { useState, type CSSProperties } from 'react'
import { ChevronDown, PersonStanding, X } from 'lucide-react'
import { AxisBadge } from '@/components/axis-symbol'
import { CATEGORY_TILE } from '@/components/category-tone'
import { BodyMap } from '@/components/recovery/body-map'
import { BODY_VIEWS, type BodySide } from '@/lib/body-map/paths'
import { SORE_MUSCLE_LABELS, soreMuscleNames, type SoreMuscle } from '@/lib/domain/workouts/soreness'
import { useAxtlhetics } from '@/lib/state/store'
import { cn } from '@/lib/utils'

const SIDES: readonly { id: BodySide; label: string }[] = [
  { id: 'front', label: 'Delante' },
  { id: 'back', label: 'Detrás' },
]

/**
 * «¿Tienes agujetas?» (D-117): se despliega el cuerpo y se tocan los músculos.
 * AXIS los deja descansar en la sesión de hoy.
 */
export function SorenessCard({ index }: { index: number }) {
  const { recoveryInputs, soreMusclesYesterday, proposal, activeWorkout, updateRecovery, toggleSoreMuscle } =
    useAxtlhetics()
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState<BodySide>('front')

  const registered = recoveryInputs.soreMuscles !== undefined
  const sore = recoveryInputs.soreMuscles ?? []
  const setSore = (muscles: SoreMuscle[]) => void updateRecovery({ soreMuscles: muscles })
  const countOn = (view: BodySide) => BODY_VIEWS[view].muscles.filter(({ muscle }) => sore.includes(muscle)).length

  // Lo que AXIS hace con ello sale de la propuesta de hoy, no de una frase aparte.
  const effect = activeWorkout
    ? 'Apuntado. El entreno que tienes en marcha no cambia.'
    : (proposal?.factors.find((factor) => factor.key === 'soreness')?.detail ??
      'Apuntado. Si al final hoy entrenas, lo tendré en cuenta.')

  return (
    <section
      className="ax-stagger mt-3 overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
      style={{ '--ax-index': index } as CSSProperties}
    >
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls="soreness-panel"
        className="flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left transition-colors duration-150 active:bg-fill"
      >
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', CATEGORY_TILE.brand)}>
          <PersonStanding className="h-5 w-5" strokeWidth={2} />
        </span>
        <span className="flex-1 text-callout font-semibold">¿Tienes agujetas?</span>
        {registered ? (
          <span className="text-right text-subhead font-semibold">{summaryOf(sore)}</span>
        ) : (
          <span className="rounded-full bg-secondary px-3 py-1.5 text-caption font-semibold text-primary">Registrar</span>
        )}
        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 shrink-0 text-muted-nontext transition-transform duration-200', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div id="soreness-panel" className="ax-fade px-4 pb-4">
          {!registered && soreMusclesYesterday.length > 0 && (
            <div className="mb-4 rounded-2xl bg-fill px-3.5 py-3">
              <p className="text-subhead text-pretty">
                Ayer tenías en {soreMuscleNames(soreMusclesYesterday)}. ¿Siguen?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSore(soreMusclesYesterday)}
                  className="ax-press min-h-11 flex-1 rounded-full bg-primary px-4 text-subhead font-semibold text-primary-foreground"
                >
                  Siguen igual
                </button>
                <button
                  type="button"
                  onClick={() => setSore([])}
                  className="ax-press min-h-11 flex-1 rounded-full border border-border-strong bg-surface px-4 text-subhead font-semibold"
                >
                  Ya no
                </button>
              </div>
            </div>
          )}

          <div className="relative mx-auto flex max-w-[280px] rounded-full bg-fill p-1">
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] rounded-full bg-secondary transition-transform duration-[var(--ax-slide)] ease-[var(--ax-spring)]"
              style={{ transform: side === 'back' ? 'translateX(100%)' : 'none' }}
            />
            {SIDES.map(({ id, label }) => {
              const count = countOn(id)
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSide(id)}
                  aria-pressed={side === id}
                  aria-label={count > 0 ? `${label}, ${count} ${count === 1 ? 'músculo marcado' : 'músculos marcados'}` : label}
                  className={cn(
                    'ax-press relative flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-subhead transition-colors duration-200',
                    side === id ? 'font-bold text-primary' : 'font-medium text-muted-foreground',
                  )}
                >
                  {label}
                  {count > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-overline font-bold tabular-nums text-primary-foreground">
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <BodyMap
            key={side}
            side={side}
            selected={sore}
            onToggle={(muscle) => void toggleSoreMuscle(muscle)}
            className="ax-fade mx-auto mt-4 block h-[480px] w-auto max-w-full"
          />

          <div className="mt-4" aria-live="polite">
            {sore.length > 0 ? (
              <>
                <ul className="flex flex-wrap justify-center gap-x-2">
                  {sore.map((muscle) => (
                    <li key={muscle}>
                      <button
                        type="button"
                        onClick={() => void toggleSoreMuscle(muscle)}
                        aria-label={`Quitar ${SORE_MUSCLE_LABELS[muscle].toLowerCase()}`}
                        className="ax-press flex min-h-11 items-center"
                      >
                        <span className="flex items-center gap-1.5 rounded-full bg-secondary py-1.5 pr-2.5 pl-3 text-footnote font-semibold text-primary">
                          {SORE_MUSCLE_LABELS[muscle]}
                          <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-start gap-3 rounded-2xl bg-axis-soft px-3.5 py-3">
                  <AxisBadge />
                  <p className="text-subhead text-foreground/85 text-pretty">
                    <span className="font-bold text-axis-ink">AXIS · </span>
                    {effect}
                  </p>
                </div>
              </>
            ) : (
              <p className="text-center text-footnote text-muted-foreground">
                {registered ? 'Sin agujetas hoy. Si notas alguna, toca el músculo.' : 'Toca los músculos donde tengas agujetas.'}
              </p>
            )}
          </div>

          {(sore.length > 0 || !registered) && (
            <button
              type="button"
              onClick={() => setSore([])}
              className="ax-press mx-auto mt-1 block min-h-11 px-4 text-subhead font-semibold text-primary"
            >
              {sore.length > 0 ? 'Quitar todas' : 'No tengo agujetas'}
            </button>
          )}

          <p className="mt-1 text-center text-caption text-muted-foreground text-pretty">
            Un dolor punzante o en una articulación no son agujetas: que lo vea un profesional.
          </p>
        </div>
      )}
    </section>
  )
}

function summaryOf(sore: readonly SoreMuscle[]): string {
  if (sore.length === 0) return 'Ninguna'
  if (sore.length === 1) return SORE_MUSCLE_LABELS[sore[0]]
  return `${sore.length} músculos`
}
