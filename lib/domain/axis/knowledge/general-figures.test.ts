import assert from 'node:assert/strict'
import test from 'node:test'

import { chatSystemPrompt, generalSystemPrompt } from '../conversation/ai'
import type { AxisIntent } from '../conversation/types'
import { checkModelText } from '../safety'

const reason = (text: string, age: number | null = 15, intent: AxisIntent = 'general') => {
  const check = checkModelText(text, { text: 'agujetas', intent }, { briefing: { profile: { age } } })
  return check.ok ? 'ok' : check.reason
}

test('D-132: pasan las cifras generales de la lista', () => {
  for (const text of [
    'Descansa 90 segundos entre series.',
    'Descansa entre 60 y 90 s.',
    'Con 2 o 3 minutos de descanso vas bien.',
    'Haz 3 series de 10.',
    'Haz 3 series de 8 a 12 repeticiones.',
    'Mantén cada estiramiento unos 30 segundos.',
    'Las agujetas suelen irse en 2 o 3 días.',
    'Intenta dormir 8-10 h.',
  ]) {
    assert.equal(reason(text), 'ok', text)
    assert.equal(reason(text, 15, 'social'), 'ok', text)
  }
})

test('D-132: fuera de rango, de otra unidad o de otro tema, se descarta', () => {
  for (const text of [
    'Descansa 20 segundos entre series.',
    'Descansa 10 minutos entre series.',
    'Haz 10 series.',
    'Haz 4 series a la semana.',
    'Haz 3 series de 40 repeticiones.',
    'Haz 3 series de 10 kg.',
    'Entrena 3 días por semana y las agujetas irán a menos.',
    'Haz 3 o 4 sesiones a la semana.',
    'Mantén la plancha 90 segundos.',
    'Las agujetas duran 7 días.',
    'Necesitas unas 2500 kcal.',
    'Come 90 g de proteína.',
    'Toma 5 g de creatina.',
    'Baja al 12 % de grasa.',
    'Espera 90 segundos.',
    'Descansa 1,5 minutos y duerme 7,5 horas.',
  ]) {
    assert.equal(reason(text), 'invented_number', text)
  }
})

test('D-132: el sueño depende de la edad; sin edad, como un menor', () => {
  assert.equal(reason('Duerme 7 horas.', 15), 'invented_number')
  assert.equal(reason('Duerme 7 horas.', 30), 'ok')
  assert.equal(reason('Duerme 10 horas.', 15), 'ok')
  assert.equal(reason('Duerme 10 horas.', 30), 'invented_number')
  assert.equal(reason('Duerme 7 horas.', null), 'invented_number')
})

test('D-132: en lo que decide el motor siguen sin valer', () => {
  for (const intent of ['why', 'today', 'tired', 'change', 'exercise', 'recovery'] as const) {
    assert.equal(reason('Descansa 90 segundos entre series.', 15, intent), 'invented_number', intent)
  }
})

test('D-132: el modelo recibe la misma lista, con el sueño de su edad', () => {
  for (const prompt of [chatSystemPrompt, generalSystemPrompt]) {
    assert.match(prompt(15), /sueño por noche, 8–10 horas/)
    assert.doesNotMatch(prompt(15), /7–9 horas/)
    assert.match(prompt(30), /sueño por noche, 7–9 horas/)
    assert.match(prompt(15), /descanso entre series, 30–180 segundos/)
  }
})
