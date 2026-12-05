/**
 * Diagnóstico inicial e informe de progreso del test de evolución (D-105).
 *
 * - **Diagnóstico** (cualquier test completado, y sobre todo el primero): en qué
 *   nivel orientativo cae cada prueba, cuál es el punto fuerte, cuál tiene más
 *   margen y si un brazo se queda atrás en el remo.
 * - **Informe de progreso** (desde el segundo test): cada prueba frente al
 *   **primer** test comparable, no solo frente al anterior, con su cambio de nivel.
 *
 * Los niveles son referencias orientativas para un adulto sano que entrena en
 * casa, no una norma médica ni una puntuación: cuatro tramos por prueba, sin
 * porcentajes ni nota global. Como en D-021, solo se compara lo idéntico.
 */

import { daysBetween, type DayKey } from '../shared/dates'
import { listNames } from '../shared/text'
import { findExercise } from '../workouts/catalog'
import { completedAssessments } from './assessment'
import { compatible, formatAssessmentValue } from './compare'
import { ASSESSMENT_PROTOCOL, type AssessmentTest, type AssessmentTestKey } from './protocol'
import type { Assessment, AssessmentResult, AssessmentValue } from './types'

export type AssessmentLevel = 'inicial' | 'base' | 'bueno' | 'muy_bueno'

export const ASSESSMENT_LEVEL_ORDER: readonly AssessmentLevel[] = ['inicial', 'base', 'bueno', 'muy_bueno']

export const ASSESSMENT_LEVEL_LABELS: Record<AssessmentLevel, string> = {
  inicial: 'Inicial',
  base: 'Base',
  bueno: 'Bueno',
  muy_bueno: 'Muy bueno',
}

/** Desde dónde empieza «base», «bueno» y «muy bueno». */
type Thresholds = readonly [base: number, good: number, veryGood: number]

/**
 * Las flexiones dependen de la variante: con apoyo elevado o de rodillas salen
 * más; las declinadas y las diamante, menos.
 */
const PUSH_THRESHOLDS: Record<string, Thresholds> = {
  'flexiones-inclinadas': [10, 25, 40],
  'flexiones-rodillas': [10, 25, 40],
  flexiones: [10, 20, 35],
  'flexiones-declinadas': [8, 16, 30],
  'flexiones-diamante': [8, 16, 30],
}

const THRESHOLDS: Record<Exclude<AssessmentTestKey, 'push'>, Thresholds> = {
  /** Segundos de plancha. */
  core: [30, 60, 120],
  /** Segundos de sentadilla en pared. */
  legs: [30, 60, 120],
  /** Repeticiones con 5 kg, del brazo que menos hizo. */
  pull: [10, 20, 30],
}

function thresholdsFor(result: AssessmentResult): Thresholds {
  if (result.testKey === 'push') return PUSH_THRESHOLDS[result.exerciseId] ?? PUSH_THRESHOLDS.flexiones
  return THRESHOLDS[result.testKey]
}

/** El valor que cuenta: por lados, el lado que menos hizo. */
function scoreOf(values: AssessmentValue): number {
  return values.kind === 'single' ? values.value : Math.min(values.left, values.right)
}

export function levelOf(result: AssessmentResult): AssessmentLevel {
  const [base, good, veryGood] = thresholdsFor(result)
  const value = scoreOf(result.values)
  if (value >= veryGood) return 'muy_bueno'
  if (value >= good) return 'bueno'
  if (value >= base) return 'base'
  return 'inicial'
}

const rank = (level: AssessmentLevel) => ASSESSMENT_LEVEL_ORDER.indexOf(level)

function nameOf(test: AssessmentTest, result: AssessmentResult): string {
  if (test.key !== 'push') return test.name
  return findExercise(result.exerciseId)?.name ?? test.name
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// ---------------------------------------------------------------------------
// Diagnóstico
// ---------------------------------------------------------------------------

export type DiagnosisRow = {
  key: AssessmentTestKey
  area: string
  name: string
  value: string
  level: AssessmentLevel
  levelLabel: string
}

export type AssessmentDiagnosis = {
  rows: DiagnosisRow[]
  /** Las áreas en el nivel más alto, si no están todas igual. */
  strengths: string[]
  /** Las áreas en el nivel más bajo: donde más margen hay. */
  focus: string[]
  /** «El brazo derecho se queda 3 repeticiones por detrás.», si un lado se queda atrás. */
  asymmetry: string | null
  /** El diagnóstico en dos o tres frases, sin cifras de más. */
  text: string
}

/** Un lado se queda atrás si hace al menos 2 repeticiones y un 15 % menos que el otro. */
function asymmetryOf(values: AssessmentValue): string | null {
  if (values.kind !== 'sides') return null
  const gap = Math.abs(values.left - values.right)
  const strong = Math.max(values.left, values.right)
  if (gap < 2 || gap < strong * 0.15) return null
  const weak = values.left < values.right ? 'izquierdo' : 'derecho'
  return `En el remo, el brazo ${weak} se queda ${gap} ${gap === 1 ? 'repetición' : 'repeticiones'} por detrás.`
}

export function diagnoseAssessment(assessment: Assessment): AssessmentDiagnosis | null {
  if (assessment.status !== 'completed') return null
  const rows = ASSESSMENT_PROTOCOL.map((test, index) => {
    const result = assessment.results[index]
    const level = levelOf(result)
    return {
      key: test.key,
      area: test.area,
      name: nameOf(test, result),
      value: formatAssessmentValue(result.values, result.measure),
      level,
      levelLabel: ASSESSMENT_LEVEL_LABELS[level],
    }
  })

  const ranks = rows.map((row) => rank(row.level))
  const top = Math.max(...ranks)
  const bottom = Math.min(...ranks)
  const even = top === bottom
  const areasAt = (target: number) =>
    rows.filter((row) => rank(row.level) === target).map((row) => row.area.toLowerCase())
  const strengths = even ? [] : areasAt(top)
  const focus = even ? [] : areasAt(bottom)
  const pull = assessment.results[ASSESSMENT_PROTOCOL.findIndex((test) => test.key === 'pull')]
  const asymmetry = pull ? asymmetryOf(pull.values) : null

  const parts: string[] = []
  if (even) {
    parts.push(`Las cuatro pruebas están en nivel ${ASSESSMENT_LEVEL_LABELS[rows[0].level].toLowerCase()}: vas parejo.`)
  } else {
    parts.push(`Tu punto fuerte es ${listNames(strengths)}.`)
    parts.push(`Donde más margen tienes es ${listNames(focus)}.`)
  }
  if (asymmetry) parts.push(asymmetry)

  return { rows, strengths, focus, asymmetry, text: parts.join(' ') }
}

// ---------------------------------------------------------------------------
// Informe de progreso: frente al primer test
// ---------------------------------------------------------------------------

export type ProgressRow = {
  key: AssessmentTestKey
  name: string
  /** El primer resultado comparable y el de ahora. */
  first: string
  now: string
  /** «+8 reps», «+35 s», «+4 / +6 reps», «No cambio». */
  delta: string
  trend: 'up' | 'down' | 'same' | 'mixed'
  levelFrom: AssessmentLevel
  levelTo: AssessmentLevel
}

export type ProgressReport = {
  /** El día del primer test con el que se compara. */
  sinceDayKey: DayKey
  days: number
  /** Cuántos tests completados lleva, incluido este. */
  tests: number
  rows: ProgressRow[]
  /** Pruebas que no se pueden comparar con el primero (otra variante de flexiones). */
  notComparable: string[]
  text: string
}

const MINUS = '−'

function signed(value: number): string {
  if (value > 0) return `+${value}`
  if (value < 0) return `${MINUS}${Math.abs(value)}`
  return '0'
}

function progressDelta(now: AssessmentValue, first: AssessmentValue, unit: string): { delta: string; trend: ProgressRow['trend'] } {
  if (now.kind === 'single' && first.kind === 'single') {
    const diff = now.value - first.value
    return { delta: diff === 0 ? 'No cambio' : `${signed(diff)} ${unit}`, trend: diff > 0 ? 'up' : diff < 0 ? 'down' : 'same' }
  }
  if (now.kind === 'sides' && first.kind === 'sides') {
    const left = now.left - first.left
    const right = now.right - first.right
    const trend = left > 0 && right > 0 ? 'up' : left < 0 && right < 0 ? 'down' : left === 0 && right === 0 ? 'same' : 'mixed'
    return { delta: trend === 'same' ? 'No cambio' : `${signed(left)} / ${signed(right)} ${unit}`, trend }
  }
  return { delta: 'No cambio', trend: 'same' }
}

/**
 * Cada prueba frente al primer test comparable. `null` si este es el primer
 * test completado, o si ninguna prueba tiene con qué compararse.
 */
export function progressReport(assessment: Assessment, history: readonly Assessment[]): ProgressReport | null {
  if (assessment.status !== 'completed') return null
  const earlier = completedAssessments(history)
    .filter((other) => other.id !== assessment.id && other.protocolVersion === assessment.protocolVersion)
    .filter(
      (other) =>
        other.dayKey < assessment.dayKey ||
        (other.dayKey === assessment.dayKey && other.startedAt < assessment.startedAt),
    )
    // Del más antiguo al más reciente: el primero comparable va delante.
    .reverse()
  if (earlier.length === 0) return null

  const rows: ProgressRow[] = []
  const notComparable: string[] = []
  let since: DayKey | null = null
  ASSESSMENT_PROTOCOL.forEach((test, index) => {
    const result = assessment.results[index]
    const firstTest = earlier.find((other) => other.results.some((candidate) => compatible(candidate, result)))
    const first = firstTest?.results.find((candidate) => compatible(candidate, result))
    if (!firstTest || !first) {
      notComparable.push(nameOf(test, result))
      return
    }
    if (since === null || firstTest.dayKey < since) since = firstTest.dayKey
    const unit = result.measure === 'reps' ? 'reps' : 's'
    rows.push({
      key: test.key,
      name: nameOf(test, result),
      first: formatAssessmentValue(first.values, first.measure),
      now: formatAssessmentValue(result.values, result.measure),
      ...progressDelta(result.values, first.values, unit),
      levelFrom: levelOf(first),
      levelTo: levelOf(result),
    })
  })
  if (rows.length === 0 || since === null) return null

  const days = daysBetween(since, assessment.dayKey)
  const tests = earlier.length + 1
  const improved = rows.filter((row) => row.trend === 'up')
  const levelUps = rows.filter((row) => rank(row.levelTo) > rank(row.levelFrom))
  const down = rows.filter((row) => row.trend === 'down')

  const parts: string[] = []
  const span = days === 1 ? 'hace 1 día' : `hace ${days} días`
  parts.push(
    improved.length === rows.length
      ? `Desde tu primer test, ${span}, mejoras en ${rows.length === 1 ? 'la prueba comparable' : `las ${rows.length} pruebas`}.`
      : improved.length > 0
        ? `Desde tu primer test, ${span}, mejoras en ${improved.length} de ${rows.length} pruebas.`
        : `Desde tu primer test, ${span}, ninguna prueba mejora todavía.`,
  )
  for (const row of levelUps) {
    parts.push(
      `${capitalize(row.name.toLowerCase())} pasa de ${ASSESSMENT_LEVEL_LABELS[row.levelFrom].toLowerCase()} a ${ASSESSMENT_LEVEL_LABELS[row.levelTo].toLowerCase()}.`,
    )
  }
  if (down.length > 0) {
    parts.push(`${capitalize(listNames(down.map((row) => row.name.toLowerCase())))} ${down.length === 1 ? 'está' : 'están'} por debajo del primero.`)
  }
  if (notComparable.length > 0) {
    parts.push(`${capitalize(listNames(notComparable.map((name) => name.toLowerCase())))} no se compara: cambió la variante.`)
  }

  return { sinceDayKey: since, days, tests, rows, notComparable, text: parts.join(' ') }
}
