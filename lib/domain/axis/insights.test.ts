import assert from 'node:assert/strict'
import test from 'node:test'

import { addDays, type DayKey } from '../shared/dates'
import { EXERCISE_CATALOG } from '../workouts/catalog'
import { PEOPLE } from './exam/people'
import { examine } from './exam/run'
import { trainingInsights } from './insights'

test('D-152: lo aprendido, en frases, y nada sin historial ni perfil', () => {
  const person = PEOPLE.find((item) => item.name.startsWith('27, intermedio'))!
  const { days, history } = examine(person, 11)
  const today = addDays(days[days.length - 1].dayKey, 1) as DayKey
  const input = { profile: person.profile, sessions: history, activities: [], effects: [{ key: 'energy' as const, repsLost: 2 }], catalog: EXERCISE_CATALOG, today }
  const lines = trainingInsights(input)
  assert.ok(lines.some((line) => line.startsWith('Cuando llegas con poca energía')))
  assert.ok(lines.some((line) => line.startsWith('Lo que mejor te funciona')), lines.join('\n'))
  assert.ok(lines.some((line) => line.startsWith('Fase de ')), lines.join('\n'))
  assert.deepEqual(trainingInsights({ ...input, sessions: [], effects: [] }), [])
  assert.deepEqual(trainingInsights({ ...input, profile: null }), [])
})
