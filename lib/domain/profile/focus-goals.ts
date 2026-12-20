/**
 * Tus enfoques (D-123): lo que el usuario quiere conseguir con su cuerpo, dicho
 * con sus palabras y con un plazo.
 *
 * No es un objetivo medible (D-035, un ejercicio y una cifra) ni uno general
 * (D-047, fuerza o hipertrofia): es «este mes me quiero centrar en los brazos» o
 * «quiero un six pack para el verano». AXIS lo traduce a **zonas** (los siete
 * grupos musculares) y, mientras dura, esas zonas buscan más series a la semana
 * y entran en cada sesión donde encajan. Al pasar el plazo deja de aplicarse.
 *
 * Los estéticos se aceptan (decisión de Alex en D-123) y se traducen igual a
 * zonas; AXIS dice una vez, con sinceridad, que lo que se ve depende también de
 * la grasa, y nunca propone dietas ni déficit (menos aún a un menor, D-066).
 *
 * Este módulo solo sabe de fechas y de forma: no importa valores de
 * `workouts/types` (que importa el perfil) para no crear un ciclo.
 */

import { addDays, addMonths, addYears, daysBetween, fromDayKey, toDayKey, type DayKey } from '../shared/dates'
import { isArrayOf, isDayKey, isIsoDate, isOneOf, isRecord } from '../shared/guards'
import type { MuscleGroup } from '../workouts/types'

/** Plazos que se eligen con un toque; `fecha` es uno a mano. */
export type FocusHorizon = '1_mes' | '2_meses' | '3_meses' | '6_meses' | '1_ano' | 'verano' | 'fecha'

export const FOCUS_HORIZON_ORDER: readonly FocusHorizon[] = ['1_mes', '2_meses', '3_meses', '6_meses', '1_ano', 'verano', 'fecha']

export const FOCUS_HORIZON_LABELS: Record<FocusHorizon, string> = {
  '1_mes': '1 mes',
  '2_meses': '2 meses',
  '3_meses': '3 meses',
  '6_meses': '6 meses',
  '1_ano': '1 año',
  verano: 'Para el verano',
  fecha: 'Otra fecha',
}

export type FocusGoal = {
  id: string
  /** Lo que escribió el usuario, tal cual (recortado). */
  text: string
  /** Las zonas que AXIS entendió y el usuario confirmó: entre 1 y `MAX_FOCUS_GROUPS`. */
  groups: MuscleGroup[]
  /** Habla de cómo se ve (six pack, definir, marcar): AXIS lo dice con sinceridad, sin dietas. */
  aesthetic: boolean
  horizon: FocusHorizon
  startDate: DayKey
  /** Último día en que se aplica. */
  deadline: DayKey
  createdAt: string
}

/** Con más de dos a la vez ninguno se nota de verdad en los entrenos (D-123). */
export const MAX_FOCUS_GOALS = 2

/** Más de tres zonas ya no es enfocarse: es todo el cuerpo. */
export const MAX_FOCUS_GROUPS = 3

export const MAX_FOCUS_TEXT_LENGTH = 200

/**
 * Cuánto más buscan sus zonas a la semana: un 50 % más de series (D-123,
 * «fuerte»). El escaneo (D-041) pide un 25 %; si coinciden, manda el mayor.
 */
export const FOCUS_VOLUME_FACTOR = 1.5

/** Un plazo a mano, entre dos semanas y dos años. */
export const MIN_FOCUS_DAYS = 14
export const MAX_FOCUS_DAYS = 730

/** El verano empieza el 21 de junio: «para el verano» es llegar ese día. */
const SUMMER_MONTH = 5
const SUMMER_DAY = 21

/** Los siete grupos, en el orden de siempre. Un test comprueba que son los del catálogo. */
export const FOCUS_GROUP_ORDER: readonly MuscleGroup[] = ['pecho', 'espalda', 'hombros', 'brazos', 'core', 'piernas', 'gluteos']

/** El próximo 21 de junio: el de este año si aún no ha llegado, si no el del que viene. */
export function nextSummer(today: DayKey): DayKey {
  const date = fromDayKey(today)
  const thisYear = toDayKey(new Date(date.getFullYear(), SUMMER_MONTH, SUMMER_DAY))
  const candidate = thisYear > today ? thisYear : toDayKey(new Date(date.getFullYear() + 1, SUMMER_MONTH, SUMMER_DAY))
  // A menos de dos semanas del verano no da tiempo: el del año siguiente.
  return daysBetween(today, candidate) < MIN_FOCUS_DAYS ? addYears(candidate, 1) : candidate
}

/** El último día del enfoque. Con `fecha`, la elegida, dentro de los límites. */
export function deadlineFor(horizon: FocusHorizon, today: DayKey, custom?: DayKey | null): DayKey {
  switch (horizon) {
    case '1_mes':
      return addMonths(today, 1)
    case '2_meses':
      return addMonths(today, 2)
    case '3_meses':
      return addMonths(today, 3)
    case '6_meses':
      return addMonths(today, 6)
    case '1_ano':
      return addYears(today, 1)
    case 'verano':
      return nextSummer(today)
    case 'fecha':
      return clampDeadline(custom ?? addMonths(today, 1), today)
  }
}

/** Una fecha a mano, entre `MIN_FOCUS_DAYS` y `MAX_FOCUS_DAYS` desde hoy. */
export function clampDeadline(deadline: DayKey, today: DayKey): DayKey {
  const days = daysBetween(today, deadline)
  if (!Number.isFinite(days) || days < MIN_FOCUS_DAYS) return addDays(today, MIN_FOCUS_DAYS)
  if (days > MAX_FOCUS_DAYS) return addDays(today, MAX_FOCUS_DAYS)
  return deadline
}

export function isFocusActive(goal: FocusGoal, today: DayKey): boolean {
  return goal.startDate <= today && today <= goal.deadline
}

export function activeFocusGoals(goals: readonly FocusGoal[] | undefined, today: DayKey): FocusGoal[] {
  return (goals ?? []).filter((goal) => isFocusActive(goal, today))
}

/** Las zonas de los enfoques que siguen en marcha, sin repetir y en el orden de siempre. */
export function focusGroupsOf(goals: readonly FocusGoal[] | undefined, today: DayKey): MuscleGroup[] {
  const active = activeFocusGoals(goals, today)
  return FOCUS_GROUP_ORDER.filter((group) => active.some((goal) => goal.groups.includes(group)))
}

// ---------------------------------------------------------------------------
// El plan: qué se prioriza ahora y qué se mantiene (D-124)
// ---------------------------------------------------------------------------

/**
 * Cuánto antes de su fecha un enfoque pasa a prioridad aunque haya otro más
 * cercano: 10 semanas, lo que tarda en notarse un bloque de trabajo.
 */
export const FOCUS_PEAK_DAYS = 70

/** Lo que busca a la semana una zona en base: un 20 % más, para no partir de cero. */
export const FOCUS_BASE_VOLUME_FACTOR = 1.2

/**
 * `principal`: se prioriza ahora (+50 % de series y un ejercicio en cada sesión
 * donde encaja). `base`: se mantiene (+20 %) hasta que le toque.
 */
export type FocusPhase = 'principal' | 'base'

export type FocusPlanItem = {
  goal: FocusGoal
  phase: FocusPhase
  /** Desde cuándo es principal: hoy si ya lo es. */
  priorityFrom: DayKey
}

/**
 * Cómo se reparte el trabajo entre los enfoques en marcha (D-124): como un
 * entrenador, primero lo que llega antes. El de fecha más cercana es principal;
 * los demás se mantienen en base y pasan a principal cuando termina el que va
 * antes o cuando les quedan `FOCUS_PEAK_DAYS`, lo que llegue primero. Con la
 * misma fecha, los dos son principales.
 */
export function focusPlan(goals: readonly FocusGoal[] | undefined, today: DayKey): FocusPlanItem[] {
  const active = activeFocusGoals(goals, today).sort((a, b) => a.deadline.localeCompare(b.deadline))
  const nearest = active[0]?.deadline
  return active.map((goal) => {
    const earlier = active.filter((other) => other.deadline < goal.deadline)
    const peak = addDays(goal.deadline, -FOCUS_PEAK_DAYS)
    const afterEarlier = earlier.length > 0 ? addDays(earlier[earlier.length - 1].deadline, 1) : today
    const from = [afterEarlier, peak].sort()[0]
    const principal = goal.deadline === nearest || from <= today
    return { goal, phase: principal ? 'principal' : 'base', priorityFrom: principal ? today : from }
  })
}

/** Las zonas principales y las de base, sin repetir: una zona principal no está en base. */
export function focusPriority(goals: readonly FocusGoal[] | undefined, today: DayKey): { principal: MuscleGroup[]; base: MuscleGroup[] } {
  const plan = focusPlan(goals, today)
  const principal = FOCUS_GROUP_ORDER.filter((group) => plan.some((item) => item.phase === 'principal' && item.goal.groups.includes(group)))
  const base = FOCUS_GROUP_ORDER.filter(
    (group) => !principal.includes(group) && plan.some((item) => item.phase === 'base' && item.goal.groups.includes(group)),
  )
  return { principal, base }
}

export function canAddFocusGoal(goals: readonly FocusGoal[] | undefined, today: DayKey): boolean {
  return activeFocusGoals(goals, today).length < MAX_FOCUS_GOALS
}

/** Días que le quedan, contando hoy. 0 si ya terminó. */
export function focusDaysLeft(goal: FocusGoal, today: DayKey): number {
  return Math.max(0, daysBetween(today, goal.deadline) + 1)
}

/** Lo que falta para guardar uno: lo que dijo, lo que se entendió y hasta cuándo. */
export type FocusGoalDraft = Pick<FocusGoal, 'text' | 'groups' | 'aesthetic' | 'horizon' | 'deadline'>

/** Normaliza un borrador: texto recortado, zonas conocidas sin repetir y en orden, fecha en límites. */
export function normalizeFocusDraft(draft: FocusGoalDraft, today: DayKey): FocusGoalDraft {
  return {
    text: draft.text.trim().slice(0, MAX_FOCUS_TEXT_LENGTH),
    groups: FOCUS_GROUP_ORDER.filter((group) => draft.groups.includes(group)).slice(0, MAX_FOCUS_GROUPS),
    aesthetic: draft.aesthetic,
    horizon: draft.horizon,
    deadline: draft.horizon === 'fecha' ? clampDeadline(draft.deadline, today) : deadlineFor(draft.horizon, today),
  }
}

export function isFocusDraftValid(draft: FocusGoalDraft): boolean {
  return draft.text.trim().length > 0 && draft.groups.length > 0 && draft.groups.length <= MAX_FOCUS_GROUPS
}

export function isFocusGoal(value: unknown): value is FocusGoal {
  if (!isRecord(value)) return false
  if (typeof value.id !== 'string' || value.id.length === 0) return false
  if (typeof value.text !== 'string' || value.text.length > MAX_FOCUS_TEXT_LENGTH) return false
  if (!isArrayOf(value.groups, (item): item is MuscleGroup => isOneOf(item, FOCUS_GROUP_ORDER))) return false
  if (value.groups.length === 0 || value.groups.length > MAX_FOCUS_GROUPS) return false
  if (typeof value.aesthetic !== 'boolean') return false
  if (!isOneOf(value.horizon, FOCUS_HORIZON_ORDER)) return false
  if (!isDayKey(value.startDate) || !isDayKey(value.deadline) || value.deadline < value.startDate) return false
  return isIsoDate(value.createdAt)
}

/**
 * El mismo enfoque otra vez desde hoy (D-123): mismo texto, zonas y plazo. Con
 * una fecha a mano, la misma duración que tenía.
 */
export function renewedFocusDraft(goal: FocusGoal, today: DayKey): FocusGoalDraft {
  const length = daysBetween(goal.startDate, goal.deadline)
  return {
    text: goal.text,
    groups: [...goal.groups],
    aesthetic: goal.aesthetic,
    horizon: goal.horizon,
    deadline: deadlineFor(goal.horizon, today, addDays(today, length)),
  }
}
