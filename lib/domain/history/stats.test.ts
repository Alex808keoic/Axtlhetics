import assert from 'node:assert/strict'
import test from 'node:test'

import type { CompletedSet, PerformedExercise, WorkoutSession } from '../workouts/types'
import {
  computeHistoryStats,
  computePerformanceDelta,
  formatSeriesCount,
  formatTotalTime,
  weeklyActivityFor,
} from './stats'

// 2026-09-07 es lunes; la semana va del 7 al 13.
const MONDAY = '2026-09-07'
const TUESDAY = '2026-09-08'
const WEDNESDAY = '2026-09-09'
const PREVIOUS_MONDAY = '2026-08-31'

/** Una sesión con `sets` series de curl (o los ejercicios que se le pasen). */
function session(dayKey: string, sets: number, exercises?: PerformedExercise[], seconds = 3600): WorkoutSession {
  return {
    id: `session-${dayKey}-${sets}-${exercises?.map((e) => e.exerciseId).join('-') ?? ''}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T19:00:00.000Z`,
    durationSeconds: seconds,
    focus: 'tren_superior',
    title: 'Fuerza · Tren superior',
    intensity: 'moderada',
    muscleGroups: ['pecho'],
    exercises: exercises ?? [curls(Array.from({ length: sets }, () => 10))],
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: 4,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

function sets(reps: readonly number[], weightKg: number | null): CompletedSet[] {
  return reps.map((r) => ({ reps: r, weightKg, completed: true }))
}
function curls(reps: readonly number[], kg = 4): PerformedExercise {
  return { exerciseId: 'curl-mancuernas', name: 'Curl', sets: sets(reps, kg) }
}
function pushUps(reps: readonly number[]): PerformedExercise {
  return { exerciseId: 'flexiones', name: 'Flexiones', sets: sets(reps, null) }
}
function plank(seconds: readonly number[]): PerformedExercise {
  return { exerciseId: 'plancha', name: 'Plancha', sets: sets(seconds, null) }
}
const BODY_40 = () => 40

// ---------------------------------------------------------------------------
// Robustez del gráfico
// ---------------------------------------------------------------------------

test('sin ninguna sesión no produce NaN ni Infinity', () => {
  const stats = computeHistoryStats([], 'semana', WEDNESDAY)
  assert.equal(stats.sessionCount, 0)
  assert.equal(stats.totalSets, 0)
  assert.equal(stats.performance.available, false)
  assert.equal(stats.performance.percent, null)
  for (const point of stats.points) {
    assert.ok(Number.isFinite(point.value), `punto no finito: ${point.value}`)
  }
})

test('la semana siempre devuelve siete puntos, haya datos o no', () => {
  assert.equal(computeHistoryStats([], 'semana', WEDNESDAY).points.length, 7)
  assert.equal(
    computeHistoryStats([session(MONDAY, 3)], 'semana', WEDNESDAY).points.length,
    7,
  )
})

test('con un único entrenamiento el resto de puntos vale cero, no indefinido', () => {
  const stats = computeHistoryStats([session(MONDAY, 3)], 'semana', WEDNESDAY)
  const values = stats.points.map((point) => point.value)
  assert.equal(values[0], 3)
  assert.deepEqual(values.slice(1), [0, 0, 0, 0, 0, 0])
})

test('con todos los valores iguales no se divide entre cero', () => {
  const sessions = [session(MONDAY, 5), session(TUESDAY, 5), session(WEDNESDAY, 5)]
  const stats = computeHistoryStats(sessions, 'semana', WEDNESDAY)
  for (const point of stats.points) {
    assert.ok(Number.isFinite(point.value))
  }
  assert.equal(stats.totalSets, 15)
})

test('el mes y el año también devuelven puntos finitos sin datos', () => {
  for (const range of ['mes', 'anio'] as const) {
    const stats = computeHistoryStats([], range, WEDNESDAY)
    assert.ok(stats.points.length > 1, `${range} necesita más de un punto`)
    for (const point of stats.points) {
      assert.ok(Number.isFinite(point.value))
    }
  }
})

// ---------------------------------------------------------------------------
// El mes: todos los días del mes natural, numerados
// ---------------------------------------------------------------------------

test('el mes tiene un punto por cada día que tenga ese mes', () => {
  // Septiembre 30, octubre 31, febrero 28, febrero bisiesto 29.
  assert.equal(computeHistoryStats([], 'mes', '2026-09-09').points.length, 30)
  assert.equal(computeHistoryStats([], 'mes', '2026-10-09').points.length, 31)
  assert.equal(computeHistoryStats([], 'mes', '2026-02-09').points.length, 28)
  assert.equal(computeHistoryStats([], 'mes', '2028-02-09').points.length, 29)
})

test('los puntos del mes se etiquetan 1, 2, 3… hasta el último día', () => {
  const labels = computeHistoryStats([], 'mes', '2026-10-09').points.map((p) => p.label)
  assert.equal(labels[0], '1')
  assert.equal(labels[1], '2')
  assert.equal(labels[2], '3')
  assert.equal(labels.at(-1), '31')
  assert.deepEqual(labels, Array.from({ length: 31 }, (_, i) => String(i + 1)))
})

test('las series del mes caen en el día que les corresponde', () => {
  const sessions = [session('2026-09-01', 7), session('2026-09-30', 3)]
  const points = computeHistoryStats(sessions, 'mes', '2026-09-30').points

  assert.equal(points[0].value, 7, 'el día 1')
  assert.equal(points[29].value, 3, 'el día 30')
  assert.equal(points[14].value, 0, 'un día sin entrenar vale cero')
})

test('los días del mes que aún no han llegado se marcan como futuros', () => {
  const points = computeHistoryStats([], 'mes', '2026-09-09').points

  assert.equal(points[8].future, false, 'hoy, día 9, no es futuro')
  assert.equal(points[7].future, false, 'ayer tampoco')
  assert.equal(points[9].future, true, 'mañana sí')
  assert.equal(points.at(-1)?.future, true, 'el último día del mes sí')
})

test('el último día del mes ya no queda nada en futuro', () => {
  const points = computeHistoryStats([], 'mes', '2026-09-30').points
  assert.equal(points.filter((p) => p.future).length, 0)
})

test('una sesión de otro mes no entra en el mes actual', () => {
  const sessions = [session('2026-08-31', 5), session('2026-10-01', 5)]
  const stats = computeHistoryStats(sessions, 'mes', '2026-09-09')
  assert.equal(stats.sessionCount, 0)
  assert.equal(stats.totalSets, 0)
})

// ---------------------------------------------------------------------------
// El año: los doce meses
// ---------------------------------------------------------------------------

test('el año tiene doce puntos, de enero a diciembre', () => {
  const points = computeHistoryStats([], 'anio', '2026-09-09').points
  assert.equal(points.length, 12)
  assert.deepEqual(
    points.map((p) => p.label),
    ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  )
})

test('las series del año se agrupan en el mes correcto', () => {
  const sessions = [
    session('2026-01-15', 4),
    session('2026-01-20', 6),
    session('2026-09-05', 2),
  ]
  const points = computeHistoryStats(sessions, 'anio', '2026-09-09').points

  assert.equal(points[0].value, 10, 'enero suma sus dos sesiones')
  assert.equal(points[8].value, 2, 'septiembre')
  assert.equal(points[5].value, 0, 'junio, sin entrenar')
})

test('los meses posteriores al actual son futuros; el actual no', () => {
  const points = computeHistoryStats([], 'anio', '2026-09-09').points
  assert.equal(points[8].future, false, 'septiembre está en curso')
  assert.equal(points[9].future, true, 'octubre no ha llegado')
  assert.equal(points.filter((p) => p.future).length, 3, 'quedan octubre, noviembre y diciembre')
})

test('una sesión de otro año no entra en el año actual', () => {
  const stats = computeHistoryStats([session('2025-12-31', 5)], 'anio', '2026-09-09')
  assert.equal(stats.sessionCount, 0)
})

// ---------------------------------------------------------------------------
// El periodo se nombra
// ---------------------------------------------------------------------------

test('cada rango dice qué periodo está mirando', () => {
  assert.equal(computeHistoryStats([], 'mes', '2026-09-09').periodLabel, 'Septiembre de 2026')
  assert.equal(computeHistoryStats([], 'anio', '2026-09-09').periodLabel, '2026')
  assert.equal(computeHistoryStats([], 'semana', '2026-09-09').periodLabel, '7–13 de septiembre de 2026')
  // A caballo entre dos meses, y entre dos años.
  assert.equal(computeHistoryStats([], 'semana', '2026-10-30').periodLabel, '26 de octubre – 1 de noviembre de 2026')
  assert.equal(computeHistoryStats([], 'semana', '2026-12-30').periodLabel, '28 de diciembre de 2026 – 3 de enero de 2027')
})

// ---------------------------------------------------------------------------
// Series (D-119): cada serie vale 1
// ---------------------------------------------------------------------------

test('cada serie vale 1, con pesa, sin pesa o por tiempo; el calentamiento no cuenta', () => {
  const warmup: PerformedExercise = { ...pushUps([5]), phase: 'calentamiento' }
  const mixed = session(MONDAY, 0, [curls([10, 10]), pushUps([10, 10, 10]), plank([30]), warmup])
  assert.equal(computeHistoryStats([mixed], 'semana', WEDNESDAY).totalSets, 6)
})

test('las series sin completar no cuentan', () => {
  const half = curls([10, 10])
  half.sets[1].completed = false
  assert.equal(computeHistoryStats([session(MONDAY, 0, [half])], 'semana', WEDNESDAY).totalSets, 1)
})

// ---------------------------------------------------------------------------
// Rendimiento (D-119): la fuerza, ejercicio a ejercicio
// ---------------------------------------------------------------------------

test('subir de 10 a 12 curls pesa lo mismo que subir de 10 a 12 flexiones', () => {
  const curlsOnly = computePerformanceDelta(
    [session(PREVIOUS_MONDAY, 0, [curls([10])]), session(MONDAY, 0, [curls([12])])],
    'semana',
    WEDNESDAY,
    BODY_40,
  )
  const pushUpsOnly = computePerformanceDelta(
    [session(PREVIOUS_MONDAY, 0, [pushUps([10])]), session(MONDAY, 0, [pushUps([12])])],
    'semana',
    WEDNESDAY,
    BODY_40,
  )
  assert.equal(curlsOnly.percent, pushUpsOnly.percent)
  // Epley: (1 + 12/30) / (1 + 10/30) = 1,05.
  assert.equal(curlsOnly.percent, 5)
})

test('la media es por ejercicio: unos pocos kilos no se comen al resto', () => {
  const delta = computePerformanceDelta(
    [
      session(PREVIOUS_MONDAY, 0, [curls([10]), pushUps([10]), plank([30])]),
      // Curls igual, flexiones +5 %, plancha +50 %: media 18 %.
      session(MONDAY, 0, [curls([10]), pushUps([12]), plank([45])]),
    ],
    'semana',
    WEDNESDAY,
    BODY_40,
  )
  assert.equal(delta.available, true)
  assert.equal(delta.exercises, 3)
  assert.equal(delta.percent, 18)
  assert.equal(delta.comparisonLabel, 'vs. semana pasada')
})

test('más peso con las mismas repeticiones también es más fuerza', () => {
  const delta = computePerformanceDelta(
    [session(PREVIOUS_MONDAY, 0, [curls([10], 4)]), session(MONDAY, 0, [curls([10], 5)])],
    'semana',
    WEDNESDAY,
  )
  assert.equal(delta.percent, 25)
})

test('cuenta la mejor serie de cada ejercicio en el periodo, y una caída es negativa', () => {
  const delta = computePerformanceDelta(
    [session(PREVIOUS_MONDAY, 0, [plank([40, 30])]), session(MONDAY, 0, [plank([20, 30])])],
    'semana',
    WEDNESDAY,
  )
  assert.equal(delta.percent, -25, '30 s contra 40 s')
})

test('lo de esta semana se compara con la semana pasada entera', () => {
  // El domingo pasado cuenta aunque hoy sea miércoles.
  const delta = computePerformanceDelta(
    [session('2026-09-06', 0, [plank([30])]), session(MONDAY, 0, [plank([33])])],
    'semana',
    WEDNESDAY,
  )
  assert.equal(delta.percent, 10)
})

test('un ejercicio hecho solo en uno de los periodos no cuenta; sin ninguno en común no hay porcentaje', () => {
  const none = computePerformanceDelta(
    [session(PREVIOUS_MONDAY, 0, [curls([10])]), session(MONDAY, 0, [pushUps([10])])],
    'semana',
    WEDNESDAY,
    BODY_40,
  )
  assert.equal(none.available, false)
  assert.equal(none.percent, null)
  assert.equal(computePerformanceDelta([session(MONDAY, 3)], 'semana', WEDNESDAY).available, false)
})

test('el mes y el año comparan con el periodo anterior entero', () => {
  const month = computePerformanceDelta(
    [session('2026-08-28', 0, [plank([40])]), session('2026-09-02', 0, [plank([44])])],
    'mes',
    '2026-09-03',
  )
  assert.equal(month.percent, 10)
  assert.equal(month.comparisonLabel, 'vs. mes pasado')
  const year = computePerformanceDelta(
    [session('2025-11-10', 0, [plank([40])]), session('2026-03-10', 0, [plank([20])])],
    'anio',
    '2026-09-09',
  )
  assert.equal(year.percent, -50)
  assert.equal(year.comparisonLabel, 'vs. año pasado')
})

test('comparar el 31 con el mes anterior más corto no se desborda', () => {
  const delta = computePerformanceDelta(
    [session('2026-02-28', 0, [plank([30])]), session('2026-03-31', 0, [plank([30])])],
    'mes',
    '2026-03-31',
  )
  assert.equal(delta.available, true)
  assert.equal(delta.percent, 0)
})

test('una sesión imposible no marca récords (D-106)', () => {
  // 30 flexiones en 10 segundos: no cuenta.
  const fake = session(MONDAY, 0, [pushUps([30])], 10)
  const delta = computePerformanceDelta([session(PREVIOUS_MONDAY, 0, [pushUps([10])]), fake], 'semana', WEDNESDAY, BODY_40)
  assert.equal(delta.available, false)
  assert.equal(computeHistoryStats([fake], 'semana', WEDNESDAY).totalSets, 0)
})

// ---------------------------------------------------------------------------
// Tira semanal y formatos
// ---------------------------------------------------------------------------

test('la tira semanal marca los días con sesión y localiza hoy', () => {
  const activity = weeklyActivityFor([session(MONDAY, 1), session(WEDNESDAY, 1)], WEDNESDAY)
  assert.deepEqual(activity.completedDays, [true, false, true, false, false, false, false])
  assert.equal(activity.todayIndex, 2)
})

test('las sesiones abandonadas no cuentan como entrenamiento hecho', () => {
  const abandoned: WorkoutSession = { ...session(MONDAY, 5), status: 'abandoned' }
  const stats = computeHistoryStats([abandoned], 'semana', WEDNESDAY)
  assert.equal(stats.sessionCount, 0)
  assert.equal(weeklyActivityFor([abandoned], WEDNESDAY).completedDays[0], false)
})

test('los formatos de tiempo y series no rompen con valores límite', () => {
  assert.equal(formatTotalTime(0), '0m')
  assert.equal(formatTotalTime(3600), '1h 00m')
  assert.equal(formatTotalTime(67_500), '18h 45m')
  assert.equal(formatTotalTime(-10), '0m')
  assert.equal(formatSeriesCount(0), '0 series')
  assert.equal(formatSeriesCount(1), '1 serie')
  assert.equal(formatSeriesCount(Number.NaN), '0 series')
})
