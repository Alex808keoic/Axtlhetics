/**
 * D-105: el diagnóstico inicial y el informe de progreso del test de evolución.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { ASSESSMENT_PROTOCOL } from './protocol'
import { diagnoseAssessment, levelOf, progressReport } from './report'
import { completed, started } from './test-fixtures'

test('cada prueba trae su guía: qué vale y cuándo parar', () => {
  for (const item of ASSESSMENT_PROTOCOL) {
    assert.ok(item.guide.valid.length >= 2, item.key)
    assert.match(item.guide.stop, /^Para cuando/)
  }
})

test('niveles orientativos por prueba; en flexiones, según la variante', () => {
  const [push] = completed('2026-09-01', { push: 20, core: 56, legs: 62, pull: [10, 12] }, 'flexiones').results
  assert.equal(levelOf(push), 'bueno')
  const [easier] = completed('2026-09-01', { push: 20, core: 56, legs: 62, pull: [10, 12] }, 'flexiones-inclinadas').results
  assert.equal(levelOf(easier), 'base', 'con apoyo elevado, 20 es menos')
  const results = completed('2026-09-01', { push: 20, core: 125, legs: 29, pull: [10, 12] }).results
  assert.deepEqual(results.slice(1).map(levelOf), ['muy_bueno', 'inicial', 'base'], 'el remo cuenta el brazo que menos hizo')
})

test('el diagnóstico dice el punto fuerte, el que más margen tiene y si un brazo se queda atrás', () => {
  const diagnosis = diagnoseAssessment(completed('2026-09-01', { push: 20, core: 125, legs: 29, pull: [8, 12] }, 'flexiones'))!
  assert.deepEqual(diagnosis.strengths, ['core'])
  assert.deepEqual(diagnosis.focus, ['piernas', 'tirón'])
  assert.equal(diagnosis.asymmetry, 'En el remo, el brazo izquierdo se queda 4 repeticiones por detrás.')
  assert.equal(
    diagnosis.text,
    'Tu punto fuerte es core. Donde más margen tienes es piernas y tirón. En el remo, el brazo izquierdo se queda 4 repeticiones por detrás.',
  )
  assert.equal(diagnosis.rows[0].levelLabel, 'Bueno')
})

test('si todo está en el mismo nivel, lo dice; y una diferencia pequeña entre brazos no se señala', () => {
  const diagnosis = diagnoseAssessment(completed('2026-09-01', { push: 12, core: 40, legs: 45, pull: [12, 13] }, 'flexiones'))!
  assert.equal(diagnosis.text, 'Las cuatro pruebas están en nivel base: vas parejo.')
  assert.equal(diagnosis.asymmetry, null)
  assert.equal(diagnoseAssessment(started('2026-09-01')), null)
})

test('el informe compara con el primer test, no solo con el anterior, y cuenta los cambios de nivel', () => {
  const first = completed('2026-09-01', { push: 12, core: 40, legs: 45, pull: [8, 10] }, 'flexiones')
  const second = completed('2026-10-01', { push: 15, core: 50, legs: 45, pull: [9, 11] }, 'flexiones')
  const third = completed('2026-11-24', { push: 22, core: 70, legs: 40, pull: [11, 12] }, 'flexiones')
  const history = [first, second, third]

  assert.equal(progressReport(first, history), null, 'el primero no tiene con qué')
  const report = progressReport(third, history)!
  assert.equal(report.sinceDayKey, '2026-09-01')
  assert.equal(report.days, 84)
  assert.equal(report.tests, 3)
  assert.deepEqual(
    report.rows.map((row) => [row.name, row.first, row.now, row.delta]),
    [
      ['Flexiones', '12 reps', '22 reps', '+10 reps'],
      ['Plancha', '40 s', '70 s', '+30 s'],
      ['Sentadilla en pared', '45 s', '40 s', '−5 s'],
      ['Remo unilateral', '8 / 10 reps', '11 / 12 reps', '+3 / +2 reps'],
    ],
  )
  assert.equal(
    report.text,
    'Desde tu primer test, hace 84 días, mejoras en 3 de 4 pruebas. Flexiones pasa de base a bueno. Plancha pasa de base a bueno. Remo unilateral pasa de inicial a base. Sentadilla en pared está por debajo del primero.',
  )
})

test('si cambió la variante de flexiones, esa prueba no se compara y las demás sí', () => {
  const first = completed('2026-09-01', { push: 12, core: 40, legs: 45, pull: [8, 10] }, 'flexiones-inclinadas')
  const second = completed('2026-10-01', { push: 10, core: 50, legs: 50, pull: [9, 11] }, 'flexiones')
  const report = progressReport(second, [first, second])!
  assert.deepEqual(report.notComparable, ['Flexiones'])
  assert.equal(report.rows.length, 3)
  assert.match(report.text, /Flexiones no se compara: cambió la variante\.$/)
})
