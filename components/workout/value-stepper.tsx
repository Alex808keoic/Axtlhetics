'use client'

import { useRef } from 'react'
import { Minus, Plus } from 'lucide-react'

/**
 * Selector de un valor con − y + (Design System §23, «Set Stepper»). Lo
 * comparten el entrenamiento (carga y repeticiones) y el test de evolución
 * (resultado).
 *
 * Con `onInput`, el valor además se puede escribir: el resultado de un test no
 * tiene el tope de 50 del entrenamiento y llegar a 120 segundos a toques no
 * tiene sentido.
 *
 * Con `onLongDecrease` / `onLongIncrease`, mantener pulsado un botón hace un
 * salto mayor en lugar del toque (D-103: ±10 s en vez de ±5 s).
 */
export function ValueStepper({
  value,
  unit,
  onDecrease,
  onIncrease,
  onLongDecrease,
  onLongIncrease,
  decreaseLabel,
  increaseLabel,
  onInput,
  inputLabel,
  label,
}: {
  value: string
  unit: string
  onDecrease: () => void
  onIncrease: () => void
  onLongDecrease?: () => void
  onLongIncrease?: () => void
  decreaseLabel: string
  increaseLabel: string
  /** Si se da, el valor es un campo numérico editable. */
  onInput?: (text: string) => void
  inputLabel?: string
  /** Un rótulo encima de la cifra, como «Izquierdo» en un unilateral (D-103). */
  label?: string
}) {
  return (
    // El número entre sus dos botones, en una fila (D-075): se ajusta con el
    // pulgar sin mover la mano y la cifra queda en el centro de la mirada.
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface shadow-card px-3 py-4">
      <StepperButton label={decreaseLabel} onClick={onDecrease} onLongPress={onLongDecrease}>
        <Minus className="h-[18px] w-[18px] text-foreground" strokeWidth={2} />
      </StepperButton>
      <div className="min-w-0 flex-1 text-center">
        {label && <p className="mb-1 text-caption font-semibold text-muted-foreground">{label}</p>}
        {onInput ? (
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label={inputLabel}
            value={value}
            onChange={(event) => onInput(event.target.value)}
            className="mx-auto block w-full bg-transparent text-center text-title-lg font-extrabold leading-none tabular-nums outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        ) : (
          <p className="text-title-lg font-extrabold leading-none tabular-nums">{value}</p>
        )}
        <p className="mt-1 text-footnote text-muted-foreground">{unit}</p>
      </div>
      <StepperButton label={increaseLabel} onClick={onIncrease} onLongPress={onLongIncrease}>
        <Plus className="h-[18px] w-[18px] text-foreground" strokeWidth={2} />
      </StepperButton>
    </div>
  )
}

/** Lo que hay que mantener el dedo para que cuente como pulsación larga. */
const LONG_PRESS_MS = 450

function StepperButton({
  label,
  onClick,
  onLongPress,
  children,
}: {
  label: string
  onClick: () => void
  onLongPress?: () => void
  children: React.ReactNode
}) {
  const timer = useRef<number | null>(null)
  // Si ya saltó la pulsación larga, el clic que llega al soltar no suma otra vez.
  const longFired = useRef(false)

  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (longFired.current) {
          longFired.current = false
          return
        }
        onClick()
      }}
      onPointerDown={
        onLongPress
          ? () => {
              longFired.current = false
              clear()
              timer.current = window.setTimeout(() => {
                longFired.current = true
                timer.current = null
                if ('vibrate' in navigator) navigator.vibrate(15)
                onLongPress()
              }, LONG_PRESS_MS)
            }
          : undefined
      }
      onPointerUp={onLongPress ? clear : undefined}
      onPointerLeave={onLongPress ? clear : undefined}
      onPointerCancel={onLongPress ? clear : undefined}
      // Mantener pulsado en el móvil no debe abrir el menú del navegador.
      onContextMenu={onLongPress ? (event) => event.preventDefault() : undefined}
      aria-label={label}
      className="ax-press flex h-12 w-12 shrink-0 touch-manipulation select-none items-center justify-center rounded-full bg-background"
    >
      {children}
    </button>
  )
}
