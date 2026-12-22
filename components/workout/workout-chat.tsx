'use client'

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowLeftRight, ArrowUp, Check } from 'lucide-react'
import { AxisBadge, AxisSymbol } from '@/components/axis-symbol'
import { CallCrisisLine } from '@/components/crisis-help'
import { isCrisisReply } from '@/lib/domain/axis/conversation/crisis'
import { formatClock, WORKOUT_CHAT_SUGGESTIONS, workoutSituationOf } from '@/lib/domain/axis/workout-chat'
import type { ActiveWorkout, WorkoutChatMessage } from '@/lib/domain/workouts/active-workout'
import { useAxtlhetics } from '@/lib/state/store'
import { cn } from '@/lib/utils'

/**
 * AXIS en mitad del entreno (D-104): escrito, con el ejercicio y la serie a la
 * vista. Puede ofrecer cambiar el ejercicio (con botones: no cambia nada hasta
 * pulsar uno) y apunta lo que cuentas de cómo te sientes en las notas de la
 * sesión. El descanso sigue corriendo mientras escribes.
 */
export function WorkoutChat({
  workout,
  now,
  onClose,
}: {
  workout: ActiveWorkout
  now: Date
  onClose: () => void
}) {
  const { askWorkoutAxis, workoutAxisThinking, answerWorkoutSwap, removeWorkoutNote } = useAxtlhetics()
  const [draft, setDraft] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const messages = workout.chat ?? []
  const situation = workoutSituationOf(workout, now)
  const noteIds = new Set((workout.notes ?? []).map((note) => note.id))

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages.length, workoutAxisThinking])

  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 128)}px`
  }, [draft])

  const send = (text: string) => {
    if (workoutAxisThinking || text.trim().length === 0) return
    setDraft('')
    void askWorkoutAxis(text)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    send(draft)
  }

  // Intro envía; Mayús+Intro, salto de línea, como en el chat de AXIS (D-094).
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(draft)
    }
  }

  return (
    <div className="ax-enter flex flex-1 flex-col px-5">
      <header className="sticky top-0 z-10 -mx-5 flex items-center gap-2 bg-background px-5 pt-2 pb-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Volver al entrenamiento"
          className="ax-press -ml-2 flex h-11 w-11 shrink-0 items-center justify-center"
        >
          <ArrowLeft className="h-[22px] w-[22px] text-foreground" strokeWidth={1.75} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <AxisBadge size="sm" />
            <h1 className="text-callout font-extrabold tracking-[0.08em]">AXIS</h1>
          </div>
          {/* Dónde vas: el ejercicio, la serie y, si descansas, lo que queda. */}
          {situation && (
            <p className="mt-0.5 truncate text-caption text-muted-foreground tabular-nums">
              {situation.exercise} · serie {situation.setNumber} de {situation.targetSets}
              {situation.restSeconds !== null && ` · descanso ${formatClock(situation.restSeconds)}`}
            </p>
          )}
        </div>
      </header>

      {messages.length === 0 ? (
        <div className="flex flex-1 flex-col justify-end py-6">
          <p className="text-title font-extrabold text-balance">¿Qué necesitas?</p>
          <p className="mt-2 text-subhead text-muted-foreground text-pretty">
            Sé por qué ejercicio y serie vas. Puedo cambiarte el ejercicio, apuntar cómo te sientes o decirte qué te queda.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {WORKOUT_CHAT_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => send(suggestion)}
                className="ax-press min-h-11 rounded-full border border-secondary bg-background px-4 text-footnote font-medium text-primary"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 space-y-5 py-3">
          {messages.map((message) =>
            message.role === 'user' ? (
              <div key={message.id} className="ax-enter flex justify-end">
                <p className="max-w-[85%] whitespace-pre-line rounded-3xl rounded-br-lg bg-surface px-4 py-3 text-callout text-pretty">
                  {message.text}
                </p>
              </div>
            ) : (
              <div key={message.id} className="ax-enter flex gap-3">
                <AxisBadge size="md" className="shrink-0" />
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="whitespace-pre-line text-callout leading-relaxed text-pretty">{message.text}</p>
                  {isCrisisReply(message.text) && <CallCrisisLine className="mt-3" />}
                  {message.swap && <SwapChoices message={message} onAnswer={answerWorkoutSwap} />}
                  {message.noteId && noteIds.has(message.noteId) && (
                    <button
                      type="button"
                      onClick={() => removeWorkoutNote(message.noteId!)}
                      className="ax-press mt-1 min-h-11 px-1 text-footnote font-semibold text-muted-foreground"
                    >
                      Quitar nota
                    </button>
                  )}
                  {message.source === 'ia' && (
                    <p className="mt-2">
                      <span className="rounded-full bg-axis-soft px-2 py-0.5 text-caption font-semibold text-primary">IA</span>
                    </p>
                  )}
                </div>
              </div>
            ),
          )}
          {workoutAxisThinking && (
            <div className="ax-enter flex items-center gap-3 text-subhead text-muted-foreground" role="status">
              <AxisSymbol className="ax-spin h-7 w-7" />
              Pensando…
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      <form onSubmit={onSubmit} className="sticky bottom-0 -mx-5 bg-background px-5 pt-2 pb-4">
        <div className="flex items-end gap-2 rounded-3xl border border-transparent bg-surface py-1.5 pr-1.5 pl-5 transition-colors focus-within:border-primary/40">
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Escribe a AXIS…"
            aria-label="Escribe tu mensaje"
            enterKeyHint="send"
            className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-callout leading-snug outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={workoutAxisThinking || draft.trim().length === 0}
            aria-label="Enviar"
            className="ax-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity duration-200 disabled:opacity-30"
          >
            <ArrowUp className="h-5 w-5" strokeWidth={2.25} />
          </button>
        </div>
      </form>
    </div>
  )
}

/** Las alternativas que ofrece AXIS: solo al pulsar una cambia el ejercicio. */
function SwapChoices({
  message,
  onAnswer,
}: {
  message: WorkoutChatMessage
  onAnswer: (messageId: string, exerciseId: string | null) => Promise<void>
}) {
  const swap = message.swap!
  const [working, setWorking] = useState(false)

  if (swap.chosen !== undefined) {
    const chosen = swap.options.find((option) => option.id === swap.chosen)
    return chosen ? (
      <p className="ax-enter mt-2 flex min-h-11 items-center gap-2 rounded-full bg-success/10 px-4 text-subhead font-semibold text-success">
        <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} />
        Cambiado por {chosen.name}
      </p>
    ) : (
      <p className="mt-2 px-1 text-footnote text-muted-foreground">No se ha cambiado nada.</p>
    )
  }

  const answer = async (exerciseId: string | null) => {
    setWorking(true)
    await onAnswer(message.id, exerciseId)
    setWorking(false)
  }

  return (
    <div className="mt-2 space-y-2">
      {swap.options.map((option) => (
        <button
          key={option.id}
          type="button"
          disabled={working}
          onClick={() => void answer(option.id)}
          className="ax-press flex min-h-12 w-full items-center gap-3 rounded-2xl bg-surface px-4 text-left text-subhead font-semibold disabled:opacity-50"
        >
          <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" strokeWidth={2} />
          <span className="flex-1">{option.name}</span>
        </button>
      ))}
      <button
        type="button"
        disabled={working}
        onClick={() => void answer(null)}
        className={cn('ax-press min-h-11 px-1 text-footnote font-semibold text-muted-foreground disabled:opacity-50')}
      >
        Mejor sigo con este
      </button>
    </div>
  )
}
