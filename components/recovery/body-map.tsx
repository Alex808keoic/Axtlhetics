'use client'

import type { KeyboardEvent } from 'react'
import { BODY_VIEWS, type BodySide } from '@/lib/body-map/paths'
import { SORE_MUSCLE_LABELS, type SoreMuscle } from '@/lib/domain/workouts/soreness'
import { cn } from '@/lib/utils'

const SIDE_LABELS: Record<BodySide, string> = { front: 'por delante', back: 'por detrás' }

/**
 * El cuerpo con sus músculos, para marcar dónde hay agujetas (D-117).
 *
 * Cada músculo es un botón: los dos lados van juntos. Debajo de todos hay una
 * capa invisible con un borde ancho, para que en el móvil baste con tocar cerca
 * de los estrechos; al ir debajo, nunca le roba el toque al músculo de al lado.
 */
export function BodyMap({
  side,
  selected,
  onToggle,
  className,
}: {
  side: BodySide
  selected: readonly SoreMuscle[]
  onToggle: (muscle: SoreMuscle) => void
  className?: string
}) {
  const view = BODY_VIEWS[side]

  const onKeyDown = (event: KeyboardEvent, muscle: SoreMuscle) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onToggle(muscle)
  }

  return (
    <svg
      viewBox={view.viewBox}
      role="group"
      aria-label={`Cuerpo ${SIDE_LABELS[side]}`}
      className={cn('touch-manipulation select-none', className)}
    >
      <path d={view.rest} className="fill-track" />

      <g aria-hidden="true">
        {view.muscles.map(({ muscle, d }) => (
          <path
            key={muscle}
            d={d}
            fill="transparent"
            stroke="transparent"
            strokeWidth={36}
            strokeLinejoin="round"
            pointerEvents="all"
            onClick={() => onToggle(muscle)}
            className="cursor-pointer"
          />
        ))}
      </g>

      {view.muscles.map(({ muscle, d }) => {
        const marked = selected.includes(muscle)
        return (
          <path
            key={muscle}
            d={d}
            role="button"
            tabIndex={0}
            aria-pressed={marked}
            aria-label={SORE_MUSCLE_LABELS[muscle]}
            onClick={() => onToggle(muscle)}
            onKeyDown={(event) => onKeyDown(event, muscle)}
            className={cn(
              'cursor-pointer outline-none transition-[fill] duration-200',
              'focus-visible:stroke-foreground focus-visible:[stroke-width:6]',
              marked ? 'fill-primary' : 'fill-body-muscle [@media(hover:hover)]:hover:fill-body-muscle-hover',
            )}
          />
        )
      })}
    </svg>
  )
}
