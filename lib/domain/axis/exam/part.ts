import assert from 'node:assert/strict'
import test from 'node:test'

import { PEOPLE } from './people'
import { examine, faultsOf } from './run'

const PARTS = 4

/** Un test por persona, para que el fallo diga a quién le falla el entrenador. */
export function examPart(part: number): void {
  PEOPLE.forEach((person, index) => {
    if (index % PARTS !== part - 1) return
    test(`examen: ${person.name}`, () => assert.deepEqual(faultsOf(examine(person)), []))
  })
}
