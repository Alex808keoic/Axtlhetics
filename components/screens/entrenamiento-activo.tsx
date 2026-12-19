'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { ArrowLeft, ArrowLeftRight, Check, ChevronRight, Play, SkipForward, Undo2 } from 'lucide-react'
import { ExerciseSwap } from '@/components/workout/exercise-swap'
import { WorkoutChat } from '@/components/workout/workout-chat'
import { AxisBadge } from '@/components/axis-symbol'
import { ExerciseFigure, hasExerciseFigure } from '@/components/exercise-figure'
import { Confirmation } from '@/components/workout/confirmation'
import { RestTimer } from '@/components/workout/rest-timer'
import { useKeepScreenOn, alertSetComplete } from '@/components/workout/workout-attention'
import { CountdownRing } from '@/components/workout/countdown-ring'
import { ValueStepper } from '@/components/workout/value-stepper'
import {
  canUndoLastSet,
  completedSetsTotal,
  currentEntry,
  currentSetNumber,
  performedExercises,
  hasProgress,
  hasTrainingProgress,
  isExerciseDone,
  nextEntry,
  supersetPartner,
  nextSetAdvice,
  reserveQuestionFor,
  targetReserveOf,
  targetHoldReserveOf,
  tracksSides,
  sideReps,
  SECONDS_STEP,
  SECONDS_LONG_STEP,
  CARDIO_STEP_SECONDS,
  CARDIO_LONG_STEP_SECONDS,
  restState,
  workState,
  type WorkState,
  takesWeight,
  WEIGHT_STEP_KG,
  type ActiveExerciseEntry,
  type RestState,
} from '@/lib/domain/workouts/active-workout'
import { findExercise, isCardioExercise } from '@/lib/domain/workouts/catalog'
import { LevelPicker } from '@/components/workout/level-picker'
import { formatKg, formatMinutes, formatSets, lastPerformedExercise } from '@/lib/domain/workouts/history'
import {
  HOLD_RESERVE_LABELS,
  HOLD_RESERVE_ORDER,
  phaseLabel,
  REPS_IN_RESERVE_LABELS,
  REPS_IN_RESERVE_ORDER,
  sideWordFor,
  type HoldReserve,
  type RepsInReserve,
} from '@/lib/domain/workouts/types'
import { formatDuration } from '@/lib/domain/shared/dates'
import { workingSets } from '@/lib/domain/history/strength-marks'
import { useBackLayer } from '@/lib/navigation/use-back'
import { useAxtlhetics } from '@/lib/state/store'
import { cn } from '@/lib/utils'

export function EntrenamientoActivo() {
  const {
    activeWorkout,
    sessions,
    adjustWeight,
    adjustReps,
    adjustSideReps,
    completeSet,
    undoLastSet,
    skipExercise,
    levelOptions,
    changeExerciseLevel,
    canSwap,
    swapZones,
    swapOptionsFor,
    swapExercise,
    skipRest,
    extendRest,
    setReserve,
    setHoldReserve,
    startWork,
    finishWork,
    cancelWork,
    finishWorkout,
    abandonWorkout,
  } = useAxtlhetics()
  const answer = { setReserve, setHoldReserve }

  const [now, setNow] = useState(() => new Date())
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [confirming, setConfirming] = useState<'exit' | 'skip' | 'swap' | 'chat' | null>(null)

  // «Atrás» hace lo mismo que la flecha: con series hechas pregunta, nunca cierra la sesión sin más (D-088).
  useBackLayer(activeWorkout !== null, () => {
    if (confirming) setConfirming(null)
    else if (activeWorkout && hasProgress(activeWorkout)) setConfirming('exit')
    else void abandonWorkout()
  })

  const startedAt = activeWorkout?.startedAt

  // Un solo reloj para la pantalla: el tiempo total y la cuenta atrás del descanso.
  useEffect(() => {
    if (!startedAt) return
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  useKeepScreenOn(activeWorkout !== null)

  // Sin ejercicios por delante, la sesión pasa al resumen. Si lo último fue una serie,
  // antes se puede contestar cómo fue o deshacerla: un toque de más no cierra el entreno (D-089).
  const finished = activeWorkout !== null && currentEntry(activeWorkout) === null
  const closing = finished && canUndoLastSet(activeWorkout)

  useEffect(() => {
    if (finished && !closing) void finishWorkout(null)
  }, [finished, closing, finishWorkout])

  // El cronómetro llega a cero (D-054): vibra, suena y la serie se registra sola.
  const workDone = activeWorkout !== null && workState(activeWorkout, now)?.finished === true
  useEffect(() => {
    if (!workDone) return
    alertSetComplete()
    finishWork()
  }, [workDone, finishWork])

  if (!activeWorkout) return null

  const entry = currentEntry(activeWorkout)
  // El cardio suave (D-120): un bloque en minutos.
  const cardio = entry !== null && isCardioExercise(entry.exerciseId)
  const upcoming = nextEntry(activeWorkout)
  const totalExercises = activeWorkout.entries.length
  const doneExercises = activeWorkout.exerciseIndex
  // Hechos de verdad: en una superserie, la primera no cuenta mientras le queden series (D-116).
  const doneCount = activeWorkout.entries.filter((_, i) => isExerciseDone(activeWorkout, i)).length
  const partner = supersetPartner(activeWorkout)
  const elapsed = Math.max(0, Math.round((now.getTime() - new Date(activeWorkout.startedAt).getTime()) / 1000))

  if (!entry) {
    if (!closing) return null
    const question = reserveFor(activeWorkout, answer)
    return (
      <section className="ax-enter px-5 pt-16 pb-12 text-center" aria-label="Última serie hecha">
        <p className="text-overline font-semibold tracking-[0.16em] text-primary">ÚLTIMA SERIE HECHA</p>
        <h1 className="mt-2 text-title-lg font-extrabold">Entreno completado</h1>
        {question && <ReservePicker question={question} final />}
        <button
          type="button"
          onClick={() => void finishWorkout(null)}
          className="ax-press mt-6 flex h-14 w-full items-center justify-center rounded-full bg-primary text-callout font-semibold text-primary-foreground"
        >
          Terminar entrenamiento
        </button>
        <UndoButton onUndo={undoLastSet} />
      </section>
    )
  }

  const rest = restState(activeWorkout, now)
  const work = workState(activeWorkout, now)
  const canUndo = canUndoLastSet(activeWorkout)

  /*
   * Las confirmaciones ocupan la pantalla en vez de superponerse. No hay nada que
   * mirar detrás mientras se decide, y así no se puede tocar «Completar serie»
   * por error con la pregunta abierta. Una pantalla, una pregunta.
   */
  if (confirming === 'exit') {
    const sets = completedSetsTotal(activeWorkout)
    // Solo calentamiento: no se guarda nada (D-096).
    const warmupOnly = !hasTrainingProgress(activeWorkout)
    return (
      <Confirmation
        title="¿Dejas el entrenamiento?"
        body={
          warmupOnly ? (
            <>Solo llevas el calentamiento, así que no se guardará como entrenamiento.</>
          ) : (
            <>
              Llevas{' '}
              <span className="font-semibold text-foreground tabular-nums">
                {sets} {sets === 1 ? 'serie' : 'series'}
              </span>{' '}
              en {formatDuration(elapsed)}. Se guardará como sesión interrumpida y no podrás
              retomarla.
            </>
          )
        }
        stayLabel="Seguir entrenando"
        leaveLabel={warmupOnly ? 'Salir' : 'Salir y guardar lo hecho'}
        leaveTone="error"
        onStay={() => setConfirming(null)}
        onLeave={() => void abandonWorkout()}
      />
    )
  }

  // AXIS en el entreno (D-104): ocupa la pantalla; el descanso y el cronómetro siguen corriendo.
  if (confirming === 'chat') {
    return <WorkoutChat workout={activeWorkout} now={now} onClose={() => setConfirming(null)} />
  }

  // Cambiar el ejercicio, con su porqué (D-095). Si deja de poderse (cronómetro en marcha), se cierra solo.
  if (confirming === 'swap' && canSwap) {
    return (
      <ExerciseSwap
        exerciseName={entry.name}
        doneSets={entry.sets.length}
        zones={swapZones}
        optionsFor={swapOptionsFor}
        onSwap={(exerciseId, reason, zone) => {
          void swapExercise(exerciseId, reason, zone)
          setConfirming(null)
        }}
        onSkip={() => {
          skipExercise()
          setConfirming(null)
        }}
        onClose={() => setConfirming(null)}
      />
    )
  }

  if (confirming === 'skip') {
    return (
      <Confirmation
        title={`¿Saltas ${entry.name.toLowerCase()}?`}
        body="Pasarás al siguiente ejercicio y este quedará registrado como no completado. No se puede deshacer."
        stayLabel="Seguir con el ejercicio"
        leaveLabel="Saltar ejercicio"
        leaveTone="muted"
        onStay={() => setConfirming(null)}
        onLeave={() => {
          skipExercise()
          setConfirming(null)
        }}
      />
    )
  }

  return (
    <div className="flex min-h-full flex-col px-5 pb-8">
      {/* Top bar */}
      <header className="flex items-center justify-between pt-2 pb-5">
        <button
          type="button"
          /*
           * Con series hechas, salir no es gratis: la sesión se cierra como
           * interrumpida y no se puede volver a ella. Se pregunta. Sin nada
           * hecho no hay nada que perder y se sale directo, sin fricción.
           */
          onClick={() => {
            if (hasProgress(activeWorkout)) setConfirming('exit')
            else void abandonWorkout()
          }}
          aria-label="Salir del entrenamiento"
          className="ax-press -ml-2 flex h-11 w-11 items-center justify-center"
        >
          <ArrowLeft className="h-[22px] w-[22px] text-foreground" strokeWidth={1.75} />
        </button>
        <h1 className="min-w-0 flex-1 truncate px-2 text-center text-callout font-semibold">
          {activeWorkout.plan.title}
        </h1>
        {/* Escribir a AXIS sin salir del entreno (D-104). */}
        <button
          type="button"
          onClick={() => setConfirming('chat')}
          aria-label="Escribir a AXIS"
          className="ax-press flex h-11 w-11 shrink-0 items-center justify-center"
        >
          <AxisBadge size="sm" />
        </button>
        <button
          type="button"
          // Saltar no se puede deshacer: se confirma en la propia pantalla (D-019).
          onClick={() => setConfirming('skip')}
          aria-label="Saltar este ejercicio"
          className="ax-press -mr-2 flex h-11 w-11 shrink-0 items-center justify-center"
        >
          <SkipForward className="h-5 w-5 text-foreground" strokeWidth={1.75} />
        </button>
      </header>

      {/* Progress */}
      {/* Un tramo fino por ejercicio: hechos en azul, el actual a medias (D-075). */}
      <div className="flex items-center gap-4">
        <div className="flex flex-1 gap-1">
          {Array.from({ length: totalExercises }).map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors duration-300',
                isExerciseDone(activeWorkout, i) ? 'bg-primary' : i <= doneExercises ? 'bg-primary/35' : 'bg-track',
              )}
            />
          ))}
        </div>
        <span className="shrink-0 text-right">
          <span className="block text-callout font-semibold tabular-nums">{formatDuration(elapsed)}</span>
          <span className="block text-overline text-muted-foreground">Tiempo total</span>
        </span>
      </div>

      {rest ? (
        <RestPanel
          rest={rest}
          entry={entry}
          setNumber={currentSetNumber(activeWorkout)}
          canUndo={canUndo}
          onSkip={skipRest}
          onExtend={extendRest}
          onUndo={undoLastSet}
          reserve={reserveFor(activeWorkout, answer)}
          onSwap={canSwap ? () => setConfirming('swap') : null}
        />
      ) : work ? (
        <WorkPanel
          work={work}
          entry={entry}
          setNumber={currentSetNumber(activeWorkout)}
          onFinish={finishWork}
          onCancel={cancelWork}
        />
      ) : (
        <>
          {/* Current exercise */}
          <p className="mt-7 text-overline font-semibold tracking-[0.16em] text-primary">
            {phaseLabel(entry)?.toUpperCase() ?? (partner ? 'SUPERSERIE' : 'EJERCICIO ACTUAL')}
          </p>
          <div key={entry.exerciseId} className="ax-enter mt-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-title font-bold text-balance">{entry.name}</h2>
              <p
                key={entry.sets.length}
                className="ax-fade mt-1 text-subhead text-muted-foreground tabular-nums"
              >
                Serie {currentSetNumber(activeWorkout)} de {entry.targetSets}
                {entry.unilateral ? ` · ${sideDetail(entry)}` : ''}
              </p>
              {!entry.phase && !entry.isTimed && (
                <p className="mt-1 text-footnote text-muted-foreground">
                  Deja {REPS_IN_RESERVE_LABELS[targetReserveOf(activeWorkout)]} en reserva
                </p>
              )}
              {/* Superserie (D-116): se alterna serie a serie con su pareja. */}
              {partner && (
                <p className="mt-1 text-footnote text-muted-foreground">Alterna con {partner.name.toLowerCase()}</p>
              )}
              <LastTime entry={entry} sessions={sessions} />
            </div>
            {hasExerciseFigure(entry.exerciseId) ? (
              <ExerciseFigure exerciseId={entry.exerciseId} className="h-24 w-32 shrink-0 rounded-2xl bg-surface" />
            ) : (
              entry.imageUrl && (
                <div className="h-24 w-32 overflow-hidden rounded-2xl bg-surface">
                  <Image
                    src={entry.imageUrl}
                    alt={`Ejecución de ${entry.name.toLowerCase()}`}
                    width={160}
                    height={120}
                    className="h-full w-full object-cover"
                  />
                </div>
              )
            )}
          </div>

          <LevelPicker
            options={levelOptions}
            kind={cardio ? 'forma' : 'nivel'}
            currentId={entry.exerciseId}
            // Por id y no por posición: un cambio a mitad de ejercicio (D-095) añade uno a la sesión.
            recommendedId={
              levelOptions.find((option) => activeWorkout.plan.exercises.some((planned) => planned.exerciseId === option.id))
                ?.id ?? null
            }
            onChange={(exerciseId) => void changeExerciseLevel(exerciseId)}
          />

          {/* Cambiar el ejercicio, diciendo por qué (D-095). También con series hechas. */}
          {canSwap && <SwapButton onClick={() => setConfirming('swap')} />}

          {/*
            Carga y repeticiones. Sin pesa no hay kilos que poner: solo repeticiones o segundos.
            En un unilateral, cada lado tiene su número (D-103): la carga va arriba, a lo ancho.
          */}
          {tracksSides(entry) ? (
            <div className="mt-6 grid gap-3">
              {takesWeight(entry) && (
                <ValueStepper
                  value={entry.weightKg === null ? '—' : formatKg(entry.weightKg)}
                  unit="kg"
                  onDecrease={() => adjustWeight(-1)}
                  onIncrease={() => adjustWeight(1)}
                  decreaseLabel={`Reducir carga ${formatKg(WEIGHT_STEP_KG)} kg`}
                  increaseLabel={`Aumentar carga ${formatKg(WEIGHT_STEP_KG)} kg`}
                />
              )}
              <div className="grid grid-cols-2 gap-3">
                {(['left', 'right'] as const).map((side) => {
                  const name = side === 'left' ? 'Izquierdo' : 'Derecho'
                  return (
                    <ValueStepper
                      key={side}
                      label={name}
                      value={String(sideReps(entry)[side])}
                      unit="reps"
                      onDecrease={() => adjustSideReps(side, -1)}
                      onIncrease={() => adjustSideReps(side, 1)}
                      decreaseLabel={`Reducir repeticiones del lado ${name.toLowerCase()}`}
                      increaseLabel={`Aumentar repeticiones del lado ${name.toLowerCase()}`}
                    />
                  )
                })}
              </div>
            </div>
          ) : (
            <div className={cn('mt-6 grid gap-3', takesWeight(entry) ? 'grid-cols-2' : 'grid-cols-1')}>
              {takesWeight(entry) && (
                <ValueStepper
                  value={entry.weightKg === null ? '—' : formatKg(entry.weightKg)}
                  unit="kg"
                  onDecrease={() => adjustWeight(-1)}
                  onIncrease={() => adjustWeight(1)}
                  decreaseLabel={`Reducir carga ${formatKg(WEIGHT_STEP_KG)} kg`}
                  increaseLabel={`Aumentar carga ${formatKg(WEIGHT_STEP_KG)} kg`}
                />
              )}
              {/* Por tiempo, de 5 en 5 segundos; manteniendo pulsado, de 10 en 10 (D-103). El cardio suave, de minuto en minuto (D-120). */}
              {cardio ? (
                <ValueStepper
                  value={String(Math.round(entry.reps / 60))}
                  unit="min"
                  onDecrease={() => adjustReps(-CARDIO_STEP_SECONDS)}
                  onIncrease={() => adjustReps(CARDIO_STEP_SECONDS)}
                  onLongDecrease={() => adjustReps(-CARDIO_LONG_STEP_SECONDS)}
                  onLongIncrease={() => adjustReps(CARDIO_LONG_STEP_SECONDS)}
                  decreaseLabel="Reducir un minuto"
                  increaseLabel="Aumentar un minuto"
                />
              ) : (
                <ValueStepper
                  value={String(entry.reps)}
                  unit={entry.isTimed ? (entry.unilateral ? `seg ${sideWord(entry)}` : 'seg') : 'reps'}
                  onDecrease={() => adjustReps(entry.isTimed ? -SECONDS_STEP : -1)}
                  onIncrease={() => adjustReps(entry.isTimed ? SECONDS_STEP : 1)}
                  onLongDecrease={entry.isTimed ? () => adjustReps(-SECONDS_LONG_STEP) : undefined}
                  onLongIncrease={entry.isTimed ? () => adjustReps(SECONDS_LONG_STEP) : undefined}
                  decreaseLabel={entry.isTimed ? `Reducir ${SECONDS_STEP} segundos` : 'Reducir repeticiones'}
                  increaseLabel={entry.isTimed ? `Aumentar ${SECONDS_STEP} segundos` : 'Aumentar repeticiones'}
                />
              )}
            </div>
          )}

          {/* Por tiempo, el cronómetro (D-054); por repeticiones, se completa la serie. */}
          {entry.isTimed ? (
            <>
              <button
                type="button"
                onClick={startWork}
                className="ax-press mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-callout font-semibold text-primary-foreground tabular-nums"
              >
                <Play className="h-[18px] w-[18px]" strokeWidth={2.25} />
                Empezar · {cardio ? formatMinutes(entry.reps) : `${entry.reps} s`}
              </button>
              <button
                type="button"
                onClick={() => {
                  alertSetComplete()
                  completeSet()
                }}
                className="ax-press mt-1 min-h-11 w-full text-footnote font-medium text-muted-foreground"
              >
                Ya lo hice: completar serie
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                alertSetComplete()
                completeSet()
              }}
              className="ax-press mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-callout font-semibold text-primary-foreground"
            >
              Completar serie
              <Check className="h-[18px] w-[18px]" strokeWidth={2.5} />
            </button>
          )}

          {canUndo && <UndoButton onUndo={undoLastSet} />}

          <HowTo exerciseId={entry.exerciseId} />
        </>
      )}

      {/* Next exercise */}
      {upcoming && (
        <>
          <p className="mt-7 text-overline font-semibold tracking-[0.16em] text-primary">
            SIGUIENTE EJERCICIO
          </p>
          <div className="mt-3 flex w-full items-center gap-3.5 rounded-2xl bg-surface shadow-card p-3 text-left">
            {hasExerciseFigure(upcoming.exerciseId) ? (
              <ExerciseFigure exerciseId={upcoming.exerciseId} animate={false} className="h-12 w-12 shrink-0 rounded-xl bg-background" />
            ) : upcoming.imageUrl ? (
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-background">
                <Image
                  src={upcoming.imageUrl}
                  alt={upcoming.name}
                  width={64}
                  height={64}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="h-12 w-12 shrink-0 rounded-xl bg-background" aria-hidden="true" />
            )}
            <span className="flex-1">
              <span className="block text-callout font-semibold">{upcoming.name}</span>
              <span className="block text-caption text-muted-foreground tabular-nums">
                {upcoming.phase
                  ? `${phaseLabel(upcoming)} · ${upcoming.targetReps} ${upcoming.isTimed ? 'seg' : 'reps'}`
                  : isCardioExercise(upcoming.exerciseId)
                    ? formatMinutes(upcoming.targetReps)
                    : `${upcoming.targetSets} series × ${upcoming.targetReps} ${upcoming.isTimed ? 'seg' : 'reps'}${upcoming.unilateral ? ` ${sideWord(upcoming)}` : ''}`}
              </span>
            </span>
          </div>
        </>
      )}

      {/*
        Stats. Se quedan, pero en segundo plano (D-019): durante la sesión manda
        qué hacer ahora, no cuánto se lleva. Nada aquí compite con el ejercicio,
        la serie o «Completar serie».
      */}
      <div className="mt-auto pt-7">
        <div className="grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
          <Stat value={`${doneCount}/${totalExercises}`} label="Ejercicios" />
          <Stat value={`${activeWorkout.plan.estimatedMinutes} min`} label="Duración estimada" />
          <Stat value={String(workingSets({ exercises: performedExercises(activeWorkout), durationSeconds: 0 }))} label="Series" />
        </div>

        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          aria-expanded={detailsOpen}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-1 text-footnote font-medium text-muted-foreground"
        >
          {detailsOpen ? 'Ocultar detalles' : 'Ver detalles del entrenamiento'}
          <ChevronRight
            className={cn('h-4 w-4 transition-transform', detailsOpen && 'rotate-90')}
          />
        </button>

        {detailsOpen && (
          <ul className="mt-1 divide-y divide-border">
            {activeWorkout.entries.map((item, index) => (
              <li key={`${item.exerciseId}-${index}`} className="flex items-center gap-3 py-3">
                <span
                  className={cn(
                    'w-4 text-footnote font-semibold tabular-nums',
                    isExerciseDone(activeWorkout, index) ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  {index + 1}
                </span>
                <span className="flex-1">
                  <span className="block text-subhead font-medium">{item.name}</span>
                  {item.phase && (
                    <span className="block text-caption text-muted-foreground">{phaseLabel(item)}</span>
                  )}
                  {!item.phase && item.superset && (
                    <span className="block text-caption text-muted-foreground">Superserie {item.superset}</span>
                  )}
                </span>
                <span className="text-footnote tabular-nums text-muted-foreground">
                  {item.sets.length}/{item.targetSets} series
                </span>
              </li>
            ))}
            <li className="py-3 text-caption text-muted-foreground tabular-nums">
              {completedSetsTotal(activeWorkout)} series completadas
            </li>
          </ul>
        )}
      </div>
    </div>
  )
}

/**
 * La última vez que se hizo este ejercicio, en una línea discreta (D-019).
 *
 * Solo si hay una sesión completada que lo tenga: sin dato no se dice nada, ni
 * «primera vez», que sería afirmar algo que el historial local no garantiza.
 */
function LastTime({
  entry,
  sessions,
}: {
  entry: ActiveExerciseEntry
  sessions: Parameters<typeof lastPerformedExercise>[1]
}) {
  // En el calentamiento no hay marca que comparar (D-032).
  if (entry.phase) return null
  const last = lastPerformedExercise(entry.exerciseId, sessions)
  if (!last) return null
  return (
    <p className="mt-1 text-footnote text-muted-foreground tabular-nums">
      La última vez: {formatSets(last.sets, { isTimed: entry.isTimed, cardio: isCardioExercise(entry.exerciseId) })}
    </p>
  )
}

/** «10 por brazo», «30 s por lado»: lo que se hace en cada lado de un unilateral (D-103). */
function sideWord(entry: Pick<ActiveExerciseEntry, 'exerciseId'>): string {
  return sideWordFor(findExercise(entry.exerciseId)?.category)
}

function sideDetail(entry: ActiveExerciseEntry): string {
  return `${entry.reps}${entry.isTimed ? ' s' : ''} ${sideWord(entry)}`
}

type ReserveQuestion = {
  /** «¿Cuántas más…?» por repeticiones; «¿Cuánto más…?» por tiempo (D-103). */
  title: string
  name: string
  options: { value: string; label: string }[]
  value: string | null
  targetLabel: string
  /** La respuesta que dice «hasta no poder más»: alarga el descanso (D-086). */
  limitValue: string
  /** La última serie del ejercicio: lo contestado cuenta para la próxima sesión. */
  last: boolean
  /** Lo que AXIS cambió en la siguiente serie, si cambió algo (D-055). */
  advice: string | null
  onSelect: (value: string) => void
}

/** La pregunta de la serie recién hecha, si toca (D-052, D-055; por tiempo, D-103). */
function reserveFor(
  workout: Parameters<typeof reserveQuestionFor>[0],
  answer: {
    setReserve: (index: number, value: RepsInReserve) => void
    setHoldReserve: (index: number, value: HoldReserve) => void
  },
): ReserveQuestion | null {
  const index = reserveQuestionFor(workout)
  if (index === null) return null
  const done = workout.entries[index]
  const lastSet = done.sets[done.sets.length - 1]
  const common = {
    name: done.name,
    last: done.sets.length >= done.targetSets,
    advice: nextSetAdvice(workout, index),
  }
  if (done.isTimed) {
    return {
      ...common,
      title: '¿Cuánto más podrías haber aguantado?',
      options: HOLD_RESERVE_ORDER.map((value) => ({ value, label: HOLD_RESERVE_LABELS[value] })),
      value: lastSet?.holdReserve ?? null,
      targetLabel: HOLD_RESERVE_LABELS[targetHoldReserveOf(workout)],
      limitValue: 'ninguno',
      onSelect: (value) => answer.setHoldReserve(index, value as HoldReserve),
    }
  }
  return {
    ...common,
    title: '¿Cuántas más podrías haber hecho?',
    options: REPS_IN_RESERVE_ORDER.map((value) => ({ value, label: REPS_IN_RESERVE_LABELS[value] })),
    value: lastSet?.reserve ?? null,
    targetLabel: REPS_IN_RESERVE_LABELS[targetReserveOf(workout)],
    limitValue: 'ninguna',
    onSelect: (value) => answer.setReserve(index, value as RepsInReserve),
  }
}

/** Descanso entre series (D-019): el RestTimer compartido, con deshacer y, tras la última serie, la pregunta de D-052. */
function RestPanel({
  rest,
  entry,
  setNumber,
  canUndo,
  onSkip,
  onExtend,
  onUndo,
  reserve,
  onSwap,
}: {
  rest: RestState
  entry: ActiveExerciseEntry
  setNumber: number
  canUndo: boolean
  onSkip: () => void
  onExtend: () => void
  onUndo: () => void
  reserve: ReserveQuestion | null
  /** Cambiar el ejercicio que viene (D-095), si se puede. */
  onSwap: (() => void) | null
}) {
  const next = [
    `Serie ${setNumber} de ${entry.targetSets}`,
    entry.unilateral ? sideDetail(entry) : `${entry.reps} ${entry.isTimed ? 's' : 'reps'}`,
    entry.weightKg === null ? null : `${formatKg(entry.weightKg)} kg`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <RestTimer rest={rest} nextName={entry.name} nextDetail={next} onSkip={onSkip} onExtend={onExtend}>
      {reserve && <ReservePicker question={reserve} />}
      {canUndo && <UndoButton onUndo={onUndo} />}
      {onSwap && (
        <div className="mt-2 flex justify-center">
          <SwapButton onClick={onSwap} />
        </div>
      )}
    </RestTimer>
  )
}

/**
 * El cronómetro de un ejercicio por tiempo (D-054): la misma cuenta atrás que el
 * descanso. Al llegar a cero la serie se registra sola; «Terminar ya» registra
 * los segundos hechos y «Cancelar» vuelve sin registrar nada.
 */
function WorkPanel({
  work,
  entry,
  setNumber,
  onFinish,
  onCancel,
}: {
  work: WorkState
  entry: ActiveExerciseEntry
  setNumber: number
  onFinish: () => void
  onCancel: () => void
}) {
  return (
    <section className="ax-enter" aria-label="Cronómetro">
      <p className="mt-7 text-overline font-semibold tracking-[0.16em] text-primary">EN MARCHA</p>
      <CountdownRing remainingSeconds={work.remainingSeconds} totalSeconds={work.totalSeconds} />
      <p className="mt-6 text-headline font-semibold">{entry.name}</p>
      <p className="mt-0.5 text-subhead text-muted-foreground tabular-nums">
        Serie {setNumber} de {entry.targetSets}
        {entry.unilateral ? ` · ${sideDetail(entry)}` : ''}
      </p>
      <button
        type="button"
        onClick={onFinish}
        className="ax-press mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-callout font-semibold text-primary-foreground"
      >
        Terminar ya
        <Check className="h-[18px] w-[18px]" strokeWidth={2.5} />
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="ax-press mt-2 min-h-11 w-full text-footnote font-semibold text-muted-foreground"
      >
        Cancelar
      </button>
      <HowTo exerciseId={entry.exerciseId} />
    </section>
  )
}

/**
 * «¿Cuántas más podrías haber hecho?» tras cada serie (D-052, D-055, D-084), o
 * «¿Cuánto más podrías haber aguantado?» en los ejercicios por tiempo (D-103). Opcional.
 */
function ReservePicker({ question, final = false }: { question: ReserveQuestion; final?: boolean }) {
  // Cuatro opciones de segundos no caben en una fila con letra legible: van en dos.
  const wide = question.options.length > 3
  return (
    <div className="ax-fade mt-5 rounded-2xl bg-surface shadow-card p-4 text-left">
      <p className="text-footnote font-semibold">{question.title}</p>
      <p className="mt-0.5 text-caption text-muted-foreground">
        {question.name} · buscamos {question.targetLabel} ·{' '}
        {question.last ? 'AXIS ajusta la próxima vez' : 'AXIS ajusta la siguiente serie'}
      </p>
      <div className={cn('mt-3 gap-1.5', wide ? 'grid grid-cols-2' : 'flex')}>
        {question.options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => question.onSelect(option.value)}
            aria-pressed={question.value === option.value}
            className={cn(
              'ax-press h-11 flex-1 rounded-full text-subhead font-semibold transition-colors duration-200',
              question.value === option.value ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {question.advice && (
        <p key={question.advice} className="ax-fade mt-3 text-footnote font-medium text-primary">
          {question.advice}
        </p>
      )}
      {question.value === question.limitValue && !final && (
        <p className="ax-fade mt-3 text-footnote font-medium text-primary">Descansas 30 s más.</p>
      )}
    </div>
  )
}

/** Deshacer la última serie: para el toque por error, sin confirmar (D-019). */
function UndoButton({ onUndo }: { onUndo: () => void }) {
  return (
    <button
      type="button"
      onClick={onUndo}
      className="ax-press mt-1 flex min-h-11 w-full items-center justify-center gap-1.5 text-footnote font-medium text-muted-foreground"
    >
      <Undo2 className="h-4 w-4" strokeWidth={1.75} />
      Deshacer última serie
    </button>
  )
}

/** Cómo se hace el ejercicio actual (D-043): posición, movimiento y el detalle clave, del catálogo. */
function HowTo({ exerciseId }: { exerciseId: string }) {
  const instructions = findExercise(exerciseId)?.instructions
  if (!instructions) return null
  return (
    <section key={exerciseId} className="ax-fade mt-6 rounded-2xl bg-surface shadow-card p-4">
      <h3 className="text-overline font-semibold tracking-[0.16em] text-muted-foreground">CÓMO SE HACE</h3>
      <p className="mt-2 text-subhead text-pretty">{instructions}</p>
    </section>
  )
}

/** Dato secundario de la sesión: legible, pero sin peso visual (D-019). */
function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-subhead font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-overline leading-tight text-muted-foreground text-pretty">
        {label}
      </p>
    </div>
  )
}

/** «Cambiar ejercicio» (D-095): secundario, sin competir con «Completar serie». */
function SwapButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="ax-press mt-4 flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-subhead font-medium text-foreground shadow-card"
    >
      <ArrowLeftRight className="h-4 w-4 text-primary" strokeWidth={2} />
      Cambiar ejercicio
    </button>
  )
}
