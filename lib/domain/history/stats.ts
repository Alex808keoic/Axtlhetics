/**
 * Estadísticas del historial.
 *
 * Todo se calcula a partir de las sesiones realmente guardadas. Las funciones son
 * puras y están protegidas contra el caso vacío: sin datos, con un único punto o con
 * todos los valores iguales, nunca devuelven `NaN`, `Infinity` ni una división por cero.
 */

import {
  addDays,
  addMonths,
  addYears,
  daysBetween,
  endOfMonth,
  endOfYear,
  formatMonthName,
  formatYearName,
  fromDayKey,
  monthDayKeys,
  startOfMonth,
  startOfWeek,
  startOfYear,
  WEEKDAY_INITIALS,
  weekDayKeys,
  yearMonthKeys,
  type DayKey,
} from '../shared/dates'
import type { WorkoutSession } from '../workouts/types'
import { bestMarks, strengthChange, workingSets, type BodyWeightOf } from './strength-marks'

export type HistoryRange = 'semana' | 'mes' | 'anio'

export const HISTORY_RANGE_LABELS: Record<HistoryRange, string> = {
  semana: 'Semana',
  mes: 'Mes',
  anio: 'Año',
}

export type ChartPoint = {
  /** Lo que se escribe en el eje: `L`, `1`, `E`… */
  label: string
  value: number
  /**
   * `true` cuando ese día o mes todavía no ha llegado.
   *
   * Un día futuro no vale cero: es que no ha pasado. El gráfico corta ahí en vez
   * de dibujar una caída a cero que parecería que no has entrenado.
   */
  future: boolean
}

/**
 * El rendimiento (D-119): cuánto ha cambiado tu fuerza respecto al periodo
 * anterior, de media entre los ejercicios hechos en los dos.
 */
export type PerformanceDelta = {
  /** `false` cuando no hay ningún ejercicio hecho en los dos periodos. */
  available: boolean
  /** Variación porcentual redondeada. `null` si no se puede calcular. */
  percent: number | null
  comparisonLabel: string
  /** En cuántos ejercicios se basa la comparación. */
  exercises: number
}

export type HistoryStats = {
  range: HistoryRange
  /** El periodo que se está mirando: `Septiembre de 2026`, `2026`… */
  periodLabel: string
  sessionCount: number
  totalSeconds: number
  /** Series de entrenamiento hechas (D-119): cada una vale 1. */
  totalSets: number
  /** Series por día (semana, mes) o por mes (año). */
  points: ChartPoint[]
  performance: PerformanceDelta
}

const COMPARISON_LABELS: Record<HistoryRange, string> = {
  semana: 'vs. semana pasada',
  mes: 'vs. mes pasado',
  anio: 'vs. año pasado',
}

const MONTH_INITIALS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

function isCompleted(session: WorkoutSession): boolean {
  return session.status === 'completed'
}

/**
 * Primer día del periodo natural que contiene `reference`.
 *
 * Natural, no móvil: el lunes de esta semana, el día 1 de este mes, el 1 de enero
 * de este año. Coincide con lo que el usuario ve en su calendario.
 */
export function periodStart(range: HistoryRange, reference: DayKey): DayKey {
  if (range === 'semana') return startOfWeek(reference)
  if (range === 'mes') return startOfMonth(reference)
  return startOfYear(reference)
}

/** Último día del periodo natural, aunque todavía no haya llegado. */
export function periodEnd(range: HistoryRange, reference: DayKey): DayKey {
  if (range === 'semana') return addDays(startOfWeek(reference), 6)
  if (range === 'mes') return endOfMonth(reference)
  return endOfYear(reference)
}

/** El mismo punto del periodo anterior: hace una semana, un mes o un año. */
function sameDayPreviousPeriod(range: HistoryRange, reference: DayKey): DayKey {
  if (range === 'semana') return addDays(reference, -7)
  if (range === 'mes') return addMonths(reference, -1)
  return addYears(reference, -1)
}

export function periodLabel(range: HistoryRange, reference: DayKey): string {
  if (range === 'mes') return formatMonthName(reference)
  if (range === 'anio') return formatYearName(reference)
  const start = periodStart('semana', reference)
  const end = periodEnd('semana', reference)
  const from = fromDayKey(start)
  const to = fromDayKey(end)
  if (from.getMonth() === to.getMonth()) {
    return `${from.getDate()}–${to.getDate()} de ${formatMonthName(end).toLowerCase()}`
  }
  // Una semana a caballo entre dos meses nombra los dos, y los dos años si cambia.
  const startMonth = formatMonthName(start).toLowerCase()
  const head = from.getFullYear() === to.getFullYear() ? startMonth.replace(/ de \d+$/, '') : startMonth
  return `${from.getDate()} de ${head} – ${to.getDate()} de ${formatMonthName(end).toLowerCase()}`
}

function sessionsInRange(
  sessions: readonly WorkoutSession[],
  from: DayKey,
  to: DayKey,
): WorkoutSession[] {
  return sessions.filter((session) => {
    if (!isCompleted(session)) return false
    const fromDiff = daysBetween(from, session.dayKey)
    const toDiff = daysBetween(session.dayKey, to)
    return fromDiff >= 0 && toDiff >= 0
  })
}

function totalSets(sessions: readonly WorkoutSession[]): number {
  return sessions.reduce((total, session) => total + workingSets(session), 0)
}

/** Series de un único día. */
function setsOnDay(sessions: readonly WorkoutSession[], dayKey: DayKey): number {
  return totalSets(sessions.filter((s) => isCompleted(s) && s.dayKey === dayKey))
}

/**
 * Puntos del gráfico, uno por cada unidad natural del periodo.
 *
 * - Semana: los siete días, de lunes a domingo.
 * - Mes: todos los días del mes, del 1 al 28, 29, 30 o 31 según toque.
 * - Año: los doce meses, de enero a diciembre.
 *
 * Los que aún no han llegado se marcan como `future` para que el gráfico se corte
 * en el día de hoy en vez de fingir ceros.
 */
function buildPoints(
  sessions: readonly WorkoutSession[],
  range: HistoryRange,
  reference: DayKey,
): ChartPoint[] {
  if (range === 'semana') {
    return weekDayKeys(reference).map((dayKey, index) => ({
      label: WEEKDAY_INITIALS[index],
      value: setsOnDay(sessions, dayKey),
      future: daysBetween(reference, dayKey) > 0,
    }))
  }

  if (range === 'mes') {
    return monthDayKeys(reference).map((dayKey) => ({
      // El número del día tal cual: 1, 2, 3… hasta el último del mes.
      label: String(fromDayKey(dayKey).getDate()),
      value: setsOnDay(sessions, dayKey),
      future: daysBetween(reference, dayKey) > 0,
    }))
  }

  return yearMonthKeys(reference).map((monthStart) => ({
    label: MONTH_INITIALS[fromDayKey(monthStart).getMonth()],
    value: totalSets(sessionsInRange(sessions, monthStart, endOfMonth(monthStart))),
    // Un mes solo es futuro si empieza después de hoy: el mes en curso cuenta.
    future: daysBetween(reference, monthStart) > 0,
  }))
}

/**
 * El rendimiento (D-119): cuánto ha cambiado tu fuerza respecto al periodo anterior.
 *
 * Lo que va de este periodo se compara con el periodo anterior **entero**: la
 * fuerza no se acumula como el volumen, y el lunes por la mañana no tendría con
 * qué compararse lo de la semana pasada a esa misma hora. Solo cuentan los
 * ejercicios hechos en los dos; sin ninguno, no hay porcentaje.
 */
export function computePerformanceDelta(
  sessions: readonly WorkoutSession[],
  range: HistoryRange,
  reference: DayKey,
  bodyWeightOf?: BodyWeightOf,
): PerformanceDelta {
  const previousReference = sameDayPreviousPeriod(range, reference)
  const current = bestMarks(sessionsInRange(sessions, periodStart(range, reference), reference), bodyWeightOf)
  const previous = bestMarks(
    sessionsInRange(sessions, periodStart(range, previousReference), periodEnd(range, previousReference)),
    bodyWeightOf,
  )
  const change = strengthChange(current, previous)
  return change
    ? { available: true, percent: change.percent, comparisonLabel: COMPARISON_LABELS[range], exercises: change.exercises }
    : { available: false, percent: null, comparisonLabel: COMPARISON_LABELS[range], exercises: 0 }
}

export function computeHistoryStats(
  sessions: readonly WorkoutSession[],
  range: HistoryRange,
  reference: DayKey,
  /** El peso corporal de cada día, para la fuerza de los ejercicios sin pesas. */
  bodyWeightOf?: BodyWeightOf,
): HistoryStats {
  // El resumen cubre el periodo natural completo, igual que el gráfico, para que
  // los dos no puedan contar cosas distintas.
  const inRange = sessionsInRange(
    sessions,
    periodStart(range, reference),
    periodEnd(range, reference),
  )

  return {
    range,
    periodLabel: periodLabel(range, reference),
    sessionCount: inRange.length,
    totalSeconds: inRange.reduce((total, session) => total + session.durationSeconds, 0),
    totalSets: totalSets(inRange),
    points: buildPoints(sessions, range, reference),
    performance: computePerformanceDelta(sessions, range, reference, bodyWeightOf),
  }
}

/**
 * Estado de la tira semanal de Inicio: qué días de esta semana tienen sesión.
 */
export function weeklyActivityFor(
  sessions: readonly WorkoutSession[],
  reference: DayKey,
): { completedDays: boolean[]; todayIndex: number } {
  const keys = weekDayKeys(reference)
  return {
    completedDays: keys.map((dayKey) =>
      sessions.some((session) => isCompleted(session) && session.dayKey === dayKey),
    ),
    todayIndex: keys.indexOf(reference),
  }
}

/** Formatea segundos como `18h 45m`, el formato que ya usa Historial. */
export function formatTotalTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  if (hours === 0) return `${minutes}m`
  return `${hours}h ${String(minutes).padStart(2, '0')}m`
}

/** Formatea kilos como `34.250 kg`, con separador de millares español. */
/** «1 serie», «24 series». */
export function formatSeriesCount(sets: number): string {
  const safe = Number.isFinite(sets) ? Math.max(0, Math.round(sets)) : 0
  return `${safe.toLocaleString('es-ES')} ${safe === 1 ? 'serie' : 'series'}`
}

