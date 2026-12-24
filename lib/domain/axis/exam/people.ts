/**
 * Las 30 personas del examen (D-148): inventadas, con edad, material, deporte,
 * objetivos, tiempo y molestias distintos. Quien añada una regla al motor la ve
 * aplicada a todas a la vez.
 */

import type { ScheduledActivity, TrainingGoal, UserProfile } from '../../profile/types'
import type { Weekday } from '../../shared/dates'
import type { UserEquipment } from '../../workouts/equipment'

const AT = '2026-12-01T10:00:00.000Z'

/** Cómo responde al entreno: mejora, se queda igual o llega siempre cansada. */
export type Response = 'mejora' | 'igual' | 'cansada'
export type Person = { name: string; profile: UserProfile; activities: ScheduledActivity[]; response: Response }

type Weights = UserEquipment['weights']
const pairs = (...kgs: number[]): Weights => kgs.map((kg) => ({ kind: 'mancuerna' as const, kg, pair: true }))
const BODY: UserEquipment = { items: [], weights: [] }
const LIGHT: UserEquipment = { items: [], weights: pairs(4) }
const HOME: UserEquipment = { items: ['banco'], weights: pairs(4, 6, 8, 10, 12, 16) }
const BANDS: UserEquipment = { items: ['gomas'], weights: [] }
const FULL: UserEquipment = { items: ['barra_dominadas', 'gomas', 'banco', 'comba', 'bici'], weights: [...pairs(4, 8, 12, 16, 20, 24), { kind: 'kettlebell', kg: 16, pair: false }] }
const ONE: UserEquipment = { items: [], weights: [{ kind: 'mancuerna', kg: 8, pair: false }] }

const LEGS = ['piernas', 'gluteos']
const sport = (name: string, weekday: number, intensity: ScheduledActivity['intensity'], loadsMuscleGroups: string[] = LEGS): ScheduledActivity => ({
  id: `${name}-${weekday}`, name, weekday: weekday as Weekday, date: null, startMinute: 1140, endMinute: 1230, intensity, loadsMuscleGroups, createdAt: AT, updatedAt: AT,
})

const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6]
function person(name: string, goals: TrainingGoal[], partial: Partial<UserProfile>, activities: ScheduledActivity[] = [], response: Response = 'mejora'): Person {
  return {
    name,
    response,
    activities,
    profile: {
      id: 'primary', name: 'Prueba', age: 30, sex: 'hombre', heightCm: 175, weightKg: 72, goals, experience: 'principiante',
      availableWeekdays: [0, 2, 4], typicalSessionMinutes: 45, equipment: BODY, createdAt: AT, updatedAt: AT, ...partial,
    },
  }
}

const teen = { age: 15, heightCm: 168, weightKg: 55, availableWeekdays: ALL_DAYS }

export const PEOPLE: readonly Person[] = [
  // Jóvenes
  person('15, baloncesto tres días, pesas de 4', ['hipertrofia'], { ...teen, typicalSessionMinutes: 60, equipment: LIGHT }, [sport('Baloncesto', 0, 'baja'), sport('Baloncesto', 2, 'alta'), sport('Baloncesto', 3, 'media')]),
  person('15, baloncesto y partido el sábado', ['rendimiento_deportivo', 'hipertrofia'], { ...teen, equipment: LIGHT }, [sport('Baloncesto', 2, 'media'), sport('Partido', 5, 'alta')]),
  person('13, sin material', ['salud_general'], { age: 13, heightCm: 155, weightKg: 45, availableWeekdays: [1, 3, 5], typicalSessionMinutes: 30 }),
  person('14, fútbol, chica', ['fuerza'], { age: 14, sex: 'mujer', heightCm: 160, weightKg: 50, availableWeekdays: ALL_DAYS, equipment: ONE }, [sport('Fútbol', 1, 'alta'), sport('Fútbol', 3, 'alta'), sport('Partido', 6, 'alta')]),
  person('16, natación, gomas', ['hipertrofia'], { age: 16, heightCm: 172, weightKg: 60, availableWeekdays: ALL_DAYS, equipment: BANDS }, [sport('Natación', 0, 'media', ['espalda', 'hombros']), sport('Natación', 4, 'media', ['espalda', 'hombros'])]),
  person('17, gimnasio en casa, intermedio', ['hipertrofia', 'fuerza'], { age: 17, heightCm: 180, weightKg: 70, experience: 'intermedio', availableWeekdays: [0, 1, 3, 4], typicalSessionMinutes: 60, equipment: FULL }),
  person('15, cansado siempre', ['hipertrofia'], { ...teen, equipment: HOME }, [sport('Balonmano', 2, 'alta')], 'cansada'),
  // Principiantes
  person('30, sin material, media hora', ['salud_general'], { typicalSessionMinutes: 30 }),
  person('30, dos días', ['hipertrofia'], { availableWeekdays: [1, 4], equipment: HOME }),
  person('28, mujer, casa', ['hipertrofia'], { age: 28, sex: 'mujer', heightCm: 165, weightKg: 60, availableWeekdays: [0, 2, 4, 5], equipment: HOME }),
  person('35, solo gomas', ['fuerza'], { age: 35, equipment: BANDS }),
  person('40, una pesa', ['fuerza', 'movilidad'], { age: 40, equipment: ONE }),
  person('22, un día', ['salud_general'], { age: 22, availableWeekdays: [5], typicalSessionMinutes: 60, equipment: LIGHT }),
  person('33, 20 minutos', ['hipertrofia'], { age: 33, availableWeekdays: ALL_DAYS, typicalSessionMinutes: 20, equipment: HOME }),
  person('45, resistencia', ['resistencia'], { age: 45, availableWeekdays: [0, 2, 4, 6] }),
  // Intermedios y avanzados
  person('27, intermedio, cuatro días', ['hipertrofia'], { age: 27, experience: 'intermedio', availableWeekdays: [0, 1, 3, 4], typicalSessionMinutes: 60, equipment: HOME }),
  person('32, avanzado, todo el material', ['fuerza', 'hipertrofia'], { age: 32, experience: 'avanzado', availableWeekdays: ALL_DAYS, typicalSessionMinutes: 75, equipment: FULL }),
  person('29, avanzada, calistenia', ['fuerza'], { age: 29, sex: 'mujer', weightKg: 58, heightCm: 166, experience: 'avanzado', availableWeekdays: [0, 1, 3, 5], typicalSessionMinutes: 60, equipment: { items: ['barra_dominadas'], weights: [] } }),
  person('26, corredor', ['resistencia', 'fuerza'], { age: 26, experience: 'intermedio', availableWeekdays: ALL_DAYS, equipment: LIGHT }, [sport('Correr', 1, 'media'), sport('Correr', 5, 'alta')]),
  person('31, tenis, intermedio', ['rendimiento_deportivo'], { age: 31, experience: 'intermedio', availableWeekdays: ALL_DAYS, equipment: HOME }, [sport('Tenis', 2, 'alta', ['piernas', 'hombros'])]),
  person('38, no progresa', ['hipertrofia'], { age: 38, experience: 'intermedio', availableWeekdays: [0, 2, 4], equipment: HOME }, [], 'igual'),
  person('24, cuatro objetivos', ['fuerza', 'hipertrofia', 'resistencia', 'movilidad'], { age: 24, experience: 'intermedio', availableWeekdays: ALL_DAYS, equipment: FULL }),
  // Molestias
  person('45, rodilla, gomas', ['salud_general'], { age: 45, sex: 'mujer', careZones: ['rodilla'], equipment: BANDS }),
  person('50, espalda baja', ['fuerza'], { age: 50, careZones: ['espalda_baja'], equipment: HOME }),
  person('36, hombro', ['hipertrofia'], { age: 36, careZones: ['hombro'], equipment: HOME }),
  person('42, muñeca y codo', ['salud_general'], { age: 42, careZones: ['muneca', 'codo'], equipment: LIGHT }),
  person('17, tobillo, voleibol', ['rendimiento_deportivo'], { age: 17, careZones: ['tobillo'], availableWeekdays: ALL_DAYS, equipment: LIGHT }, [sport('Voleibol', 2, 'alta')]),
  // Mayores
  person('67, dos días, sin material', ['salud_general', 'movilidad'], { age: 67, availableWeekdays: [1, 4], typicalSessionMinutes: 30 }),
  person('72, mancuernas ligeras', ['fuerza'], { age: 72, sex: 'mujer', heightCm: 158, weightKg: 62, equipment: { items: ['banco'], weights: pairs(2, 4) } }),
  person('66, cansado, bici', ['resistencia'], { age: 66, availableWeekdays: [0, 2, 4], equipment: { items: ['bici'], weights: [] } }, [], 'cansada'),
]
