/**
 * Las únicas cifras generales que AXIS puede decir (D-132).
 *
 * Aprobadas por Alex. Este es el único sitio donde se cambian: de aquí salen lo
 * que se le dice al modelo y lo que la puerta deja pasar.
 *
 * Valen solo en preguntas generales y en la charla. En su sesión, su
 * recuperación o su semana siguen mandando las cifras del motor.
 *
 * Todo lo demás sigue prohibido si no está en sus datos o no lo ha escrito él:
 * kcal, gramos, kilos, porcentajes, peso o grasa corporal, dosis y sesiones por
 * semana.
 */

export type GeneralFigure = {
  /** Cómo se le dice al modelo. */
  label: string
  min: number
  max: number
  unit: 'segundos' | 'minutos' | 'series' | 'repeticiones' | 'días' | 'horas'
  /** De qué tiene que hablar la frase para que la cifra valga. */
  about?: RegExp
  /** Para quién. Sin esto, para todos. */
  ages?: 'minor' | 'adult'
}

const REST = /\bdescan[sz]/i
const HOLD = /\b(mant[eé]n|aguant|estira|postura|plancha|isom[eé]tric)/i
const SORENESS = /\b(agujetas|irse|van|duran?|durar|pasan|quitan|desaparec)/i
const SLEEP = /\b(dorm|duerm|sueño)/i

export const GENERAL_FIGURES: readonly GeneralFigure[] = [
  { label: 'descanso entre series', min: 30, max: 180, unit: 'segundos', about: REST },
  { label: 'descanso entre series', min: 1, max: 3, unit: 'minutos', about: REST },
  { label: 'series de un ejercicio', min: 1, max: 5, unit: 'series' },
  { label: 'repeticiones por serie', min: 5, max: 20, unit: 'repeticiones' },
  { label: 'mantener una postura o un estiramiento', min: 10, max: 60, unit: 'segundos', about: HOLD },
  { label: 'lo que duran las agujetas', min: 1, max: 3, unit: 'días', about: SORENESS },
  { label: 'sueño por noche', min: 8, max: 10, unit: 'horas', about: SLEEP, ages: 'minor' },
  { label: 'sueño por noche', min: 7, max: 9, unit: 'horas', about: SLEEP, ages: 'adult' },
]

/** Sin edad se trata como menor: es lo prudente. */
export function figuresFor(age: number | null | undefined): readonly GeneralFigure[] {
  const group = typeof age === 'number' && age >= 18 ? 'adult' : 'minor'
  return GENERAL_FIGURES.filter((figure) => figure.ages === undefined || figure.ages === group)
}

/** Las cifras permitidas, para las instrucciones del modelo. */
export function describeFigures(age: number | null | undefined): string {
  return figuresFor(age)
    .map(({ label, min, max, unit }) => `${label}, ${min}–${max} ${unit}`)
    .join('; ')
}

const UNITS: Record<GeneralFigure['unit'], string> = {
  segundos: '(?:segundos?|segs?|s)',
  minutos: '(?:minutos?|min)',
  series: 'series?',
  repeticiones: '(?:repeticiones|repetici[oó]n|reps?)',
  días: 'd[ií]as?',
  horas: '(?:horas?|h)',
}

/** Un número, o dos: «90», «2 o 3», «8-10». No parte un decimal ni un número más largo. */
const AMOUNT = '(?<![\\d.,])(\\d{1,3})(?:\\s*(?:-|–|a|o|u|y)\\s*(\\d{1,3}))?'
/** «4 series a la semana» o «3 días por semana» son una frecuencia, y eso lo fija el motor. */
const NOT_A_FREQUENCY = '(?!\\p{L})(?!\\s*(?:a la|por|cada|/)\\s*semana|\\s+semanales)'
/** «Series de 10» son repeticiones, salvo que siga otra unidad. */
const SETS_OF = /(series?\s+de\s+)(\d{1,3})(?:\s*(?:-|–|a|o|u|y)\s*(\d{1,3}))?(?![\d.,]*\d)(?!\s*(?:kg|kilos?|g\b|gramos|%|s\b|seg|min))/giu

const within = (figure: { min: number; max: number }, ...values: (string | undefined)[]) =>
  values.every((value) => value === undefined || (Number(value) >= figure.min && Number(value) <= figure.max))

/** El texto sin las cifras generales permitidas: lo que quede tiene que estar respaldado por sus datos. */
export function withoutGeneralFigures(text: string, age: number | null | undefined): string {
  const figures = figuresFor(age)
  const reps = figures.find((figure) => figure.unit === 'repeticiones')
  // Frase a frase: «descansa bien. Come 90 segundos antes» no hereda el tema de la anterior.
  return text
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((sentence) => {
      let out = sentence
      if (reps) out = out.replace(SETS_OF, (whole, lead: string, a: string, b?: string) => (within(reps, a, b) ? lead : whole))
      for (const figure of figures) {
        if (figure.about && !figure.about.test(sentence)) continue
        const pattern = new RegExp(`${AMOUNT}\\s*${UNITS[figure.unit]}${NOT_A_FREQUENCY}`, 'giu')
        out = out.replace(pattern, (whole, a: string, b?: string) => (within(figure, a, b) ? ' ' : whole))
      }
      return out
    })
    .join('\n')
}
