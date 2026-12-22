'use client'

import { useState } from 'react'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ChoiceGroup, MultiChoiceGroup, PrimaryButton } from '@/components/profile/controls'
import { CrisisNotice } from '@/components/crisis-help'
import {
  canAddFocusGoal,
  deadlineFor,
  FOCUS_GROUP_ORDER,
  FOCUS_HORIZON_LABELS,
  FOCUS_HORIZON_ORDER,
  focusDaysLeft,
  focusPlan,
  isFocusActive,
  MAX_FOCUS_DAYS,
  MAX_FOCUS_GOALS,
  MAX_FOCUS_GROUPS,
  MAX_FOCUS_TEXT_LENGTH,
  MIN_FOCUS_DAYS,
  type FocusGoal,
  type FocusPlanItem,
  type FocusHorizon,
} from '@/lib/domain/profile/focus-goals'
import { describeFocusReading, type FocusReading } from '@/lib/domain/profile/focus-reading'
import { addDays, daysBetween, formatDayInSentence, type DayKey } from '@/lib/domain/shared/dates'
import { listNames } from '@/lib/domain/shared/text'
import { MUSCLE_GROUP_LABELS, type MuscleGroup } from '@/lib/domain/workouts/types'
import { useAxtlhetics } from '@/lib/state/store'

/** Los terminados se siguen viendo un tiempo, para quitarlos o renovarlos a mano. */
const ENDED_VISIBLE_DAYS = 30

const GROUP_OPTIONS = FOCUS_GROUP_ORDER.map((group) => ({ value: group, label: MUSCLE_GROUP_LABELS[group] }))
const HORIZON_OPTIONS = FOCUS_HORIZON_ORDER.map((horizon) => ({ value: horizon, label: FOCUS_HORIZON_LABELS[horizon] }))

function zonesText(groups: readonly MuscleGroup[]): string {
  return listNames(groups.map((group) => MUSCLE_GROUP_LABELS[group].toLowerCase()))
}

/**
 * Tus enfoques (D-123), dentro de «Tu progreso»: lo que el usuario quiere
 * conseguir, con sus palabras y un plazo. AXIS lo lee, enseña lo que ha
 * entendido y solo se guarda cuando el usuario lo confirma. Mientras dura, sus
 * zonas buscan más series y entran en cada sesión donde encajan.
 */
export function FocusSection() {
  const { profile, today, removeFocusGoal, renewFocusGoal } = useAxtlhetics()
  const goals = profile?.focusGoals ?? []
  // Primero lo que llega antes, como se entrena (D-124).
  const plan = focusPlan(goals, today)
  const shown = goals
    .filter((goal) => isFocusActive(goal, today) || (goal.deadline < today && daysBetween(goal.deadline, today) <= ENDED_VISIBLE_DAYS))
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
  const canAdd = canAddFocusGoal(goals, today)

  return (
    <>
      <p className="mt-9 text-subhead font-semibold">Tus enfoques</p>
      <p className="mt-1 mb-3 text-footnote leading-relaxed text-muted-foreground text-pretty">
        Lo que quieres conseguir, con tus palabras y para cuándo. Con dos, AXIS prioriza primero el que llega antes y mantiene el otro de base.
      </p>

      {shown.length > 0 && (
        <ul className="space-y-2.5">
          {shown.map((goal) => (
            <FocusGoalRow
              key={goal.id}
              goal={goal}
              today={today}
              planned={plan.find((item) => item.goal.id === goal.id) ?? null}
              canRenew={canAdd}
              onRemove={() => void removeFocusGoal(goal.id)}
              onRenew={() => void renewFocusGoal(goal.id)}
            />
          ))}
        </ul>
      )}

      {canAdd ? (
        <FocusForm key={shown.length} today={today} age={profile?.age ?? null} />
      ) : (
        <p className="mt-3 text-caption text-muted-foreground">
          Tienes {MAX_FOCUS_GOALS} enfoques en marcha: con más, ninguno se notaría. Quita uno para añadir otro.
        </p>
      )}
    </>
  )
}

function FocusGoalRow({
  goal,
  today,
  planned,
  canRenew,
  onRemove,
  onRenew,
}: {
  goal: FocusGoal
  today: DayKey
  planned: FocusPlanItem | null
  canRenew: boolean
  onRemove: () => void
  onRenew: () => void
}) {
  const active = isFocusActive(goal, today)
  const left = focusDaysLeft(goal, today)
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-card">
      <span className="min-w-0 flex-1">
        <span className="block text-callout font-semibold text-pretty">«{goal.text}»</span>
        <span className="mt-0.5 block text-caption text-muted-foreground">
          {active ? (
            <>
              {planned?.phase === 'base' ? (
                <span>De base hasta el {formatDayInSentence(planned.priorityFrom)}, luego lo priorizo</span>
              ) : (
                <span className="text-primary">Ahora priorizo {zonesText(goal.groups)}</span>
              )}{' '}
              · hasta el {formatDayInSentence(goal.deadline)} ·{' '}
              {left === 1 ? 'último día' : `quedan ${left} días`}
            </>
          ) : (
            <>Terminó el {formatDayInSentence(goal.deadline)}.</>
          )}
        </span>
      </span>
      {!active && canRenew && (
        <button
          type="button"
          onClick={onRenew}
          aria-label={`Renovar el enfoque «${goal.text}»`}
          className="ax-press flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-subhead font-semibold text-primary"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={2} />
          Renovar
        </button>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Quitar el enfoque «${goal.text}»`}
        className="ax-press flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground"
      >
        <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </button>
    </li>
  )
}

function FocusForm({ today, age }: { today: DayKey; age: number | null }) {
  const { readFocusText, addFocusGoal } = useAxtlhetics()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [horizon, setHorizon] = useState<FocusHorizon | null>(null)
  const [custom, setCustom] = useState<DayKey>(addDays(today, 60))
  const [reading, setReading] = useState<FocusReading | null>(null)
  const [groups, setGroups] = useState<MuscleGroup[]>([])
  const [busy, setBusy] = useState<'reading' | 'saving' | null>(null)
  const [failed, setFailed] = useState(false)

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ax-press mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-surface text-subhead font-semibold text-primary"
      >
        <Plus className="h-4 w-4" strokeWidth={2.25} />
        Añadir enfoque
      </button>
    )
  }

  const read = async () => {
    setBusy('reading')
    const result = await readFocusText(text)
    setReading(result)
    setGroups(result.groups)
    // Si lo dijo («para el verano») y aún no eligió plazo, se marca solo.
    if (result.horizon && horizon === null) setHorizon(result.horizon)
    setBusy(null)
  }

  const save = async () => {
    if (!reading || !horizon) return
    setBusy('saving')
    const saved = await addFocusGoal({
      text,
      groups,
      aesthetic: reading.aesthetic,
      horizon,
      deadline: deadlineFor(horizon, today, custom),
    })
    setBusy(null)
    if (saved) {
      setOpen(false)
      setText('')
      setReading(null)
      setHorizon(null)
    } else {
      setFailed(true)
    }
  }

  const toggleGroup = (group: MuscleGroup) =>
    setGroups((current) => (current.includes(group) ? current.filter((item) => item !== group) : [...current, group]))

  const lines = reading ? describeFocusReading({ groups, aesthetic: reading.aesthetic }, age) : []

  return (
    <div className="ax-enter mt-3">
      <textarea
        value={text}
        maxLength={MAX_FOCUS_TEXT_LENGTH}
        rows={3}
        aria-label="Tu enfoque, con tus palabras"
        placeholder="Por ejemplo: este mes me quiero centrar en los brazos, o quiero tener six pack para el verano."
        onChange={(event) => {
          setText(event.target.value)
          // Otro texto, otra lectura.
          setReading(null)
          setFailed(false)
        }}
        className="w-full resize-none rounded-2xl border border-transparent bg-surface px-4 py-3 text-callout leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-primary"
      />
      {/* Riesgo para la vida (D-127): el aviso, sin impedir guardar; esa vez el texto no sale del dispositivo. */}
      {reading?.crisis && <CrisisNotice className="mt-3 mb-1" />}

      <ChoiceGroup label="Para cuándo" options={HORIZON_OPTIONS} value={horizon} onChange={setHorizon} />
      {horizon === 'fecha' && (
        <input
          type="date"
          value={custom}
          min={addDays(today, MIN_FOCUS_DAYS)}
          max={addDays(today, MAX_FOCUS_DAYS)}
          aria-label="Fecha del enfoque"
          onChange={(event) => event.target.value && setCustom(event.target.value)}
          className="mb-3 h-12 w-full rounded-2xl border border-transparent bg-surface px-4 text-callout outline-none focus-visible:border-primary"
        />
      )}
      {horizon && (
        <p className="pb-3 text-caption text-muted-foreground">Hasta el {formatDayInSentence(deadlineFor(horizon, today, custom))}.</p>
      )}

      {!reading ? (
        <PrimaryButton onClick={() => void read()} disabled={text.trim().length === 0 || busy !== null}>
          {busy === 'reading' ? 'Leyendo…' : 'Que lo lea AXIS'}
        </PrimaryButton>
      ) : (
        <>
          {/* Lo que AXIS ha entendido: se corrige antes de guardar. */}
          <div className="mt-1 rounded-2xl bg-axis-soft p-4">
            <p className="text-footnote font-semibold text-axis-ink">AXIS · Lo he entendido así</p>
            {lines.map((line) => (
              <p key={line} className="mt-1.5 text-footnote leading-relaxed text-foreground text-pretty">
                {line}
              </p>
            ))}
          </div>
          <MultiChoiceGroup
            label="Zonas"
            hint={`Corrige lo que haga falta: hasta ${MAX_FOCUS_GROUPS}.`}
            options={GROUP_OPTIONS}
            value={groups}
            max={MAX_FOCUS_GROUPS}
            onToggle={toggleGroup}
          />
          {failed && <p className="pb-3 text-caption text-foreground">No se ha podido guardar. Inténtalo otra vez.</p>}
          <PrimaryButton onClick={() => void save()} disabled={groups.length === 0 || !horizon || busy !== null}>
            {busy === 'saving' ? 'Guardando…' : horizon ? 'Guardar enfoque' : 'Elige para cuándo'}
          </PrimaryButton>
        </>
      )}
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="ax-press mt-2 flex min-h-11 w-full items-center justify-center text-subhead font-medium text-muted-foreground"
      >
        Cancelar
      </button>
    </div>
  )
}

