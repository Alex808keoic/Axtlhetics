'use client'

import { AxisBadge } from '@/components/axis-symbol'
import type { AssessmentDiagnosis, AssessmentLevel, ProgressReport } from '@/lib/domain/assessment/report'
import { ASSESSMENT_LEVEL_LABELS, ASSESSMENT_LEVEL_ORDER } from '@/lib/domain/assessment/report'
import { formatDayInSentence } from '@/lib/domain/shared/dates'
import { cn } from '@/lib/utils'

/** Cuatro tramos, rellenos hasta el nivel: se lee sin colores de aprobado o suspenso. */
function LevelMeter({ level }: { level: AssessmentLevel }) {
  const reached = ASSESSMENT_LEVEL_ORDER.indexOf(level)
  return (
    <span className="flex gap-0.5" aria-hidden="true">
      {ASSESSMENT_LEVEL_ORDER.map((item, index) => (
        <span key={item} className={cn('h-1.5 w-4 rounded-full', index <= reached ? 'bg-primary' : 'bg-track')} />
      ))}
    </span>
  )
}

/**
 * El diagnóstico (D-105): nivel orientativo de cada prueba, punto fuerte y lo
 * que más margen tiene. Con el primer test es el «Diagnóstico inicial».
 */
export function AssessmentDiagnosisCard({ diagnosis, initial }: { diagnosis: AssessmentDiagnosis; initial: boolean }) {
  return (
    <section className="mt-8" aria-label={initial ? 'Diagnóstico inicial' : 'Tu nivel hoy'}>
      <h2 className="text-overline font-semibold tracking-[0.16em] text-primary uppercase">
        {initial ? 'Diagnóstico inicial' : 'Tu nivel hoy'}
      </h2>
      <div className="mt-3 flex items-start gap-2">
        <AxisBadge size="sm" />
        <p className="text-subhead leading-relaxed text-pretty">{diagnosis.text}</p>
      </div>
      <ul className="mt-4 divide-y divide-border">
        {diagnosis.rows.map((row) => (
          <li key={row.key} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block text-caption font-medium text-muted-foreground">{row.area}</span>
              <span className="block truncate text-subhead font-semibold">{row.name}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-footnote font-semibold">{row.levelLabel}</span>
              <LevelMeter level={row.level} />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-caption text-muted-foreground text-pretty">
        Niveles orientativos para un adulto que entrena en casa: {ASSESSMENT_LEVEL_ORDER.map((level) => ASSESSMENT_LEVEL_LABELS[level].toLowerCase()).join(', ')}. No son una nota ni una norma médica.
      </p>
    </section>
  )
}

/** El informe de progreso (D-105): cada prueba frente al primer test. */
export function ProgressReportCard({ report }: { report: ProgressReport }) {
  const since = formatDayInSentence(report.sinceDayKey)
  return (
    <section className="mt-8" aria-label="Desde tu primer test">
      <h2 className="text-overline font-semibold tracking-[0.16em] text-primary uppercase">Desde tu primer test</h2>
      <p className="mt-1 text-footnote text-muted-foreground">
        {since.charAt(0).toUpperCase() + since.slice(1)} · {report.tests} tests
      </p>
      <div className="mt-3 flex items-start gap-2">
        <AxisBadge size="sm" />
        <p className="text-subhead leading-relaxed text-pretty">{report.text}</p>
      </div>
      <ul className="mt-4 divide-y divide-border">
        {report.rows.map((row) => (
          <li key={row.key} className="py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-subhead font-semibold">{row.name}</span>
              <span className="shrink-0 text-subhead font-semibold tabular-nums">{row.delta}</span>
            </div>
            <div className="mt-0.5 flex items-baseline justify-between gap-3 text-footnote text-muted-foreground tabular-nums">
              <span className="whitespace-nowrap">
                {row.first} → {row.now}
              </span>
              <span className="whitespace-nowrap">
                {row.levelFrom === row.levelTo
                  ? ASSESSMENT_LEVEL_LABELS[row.levelTo]
                  : `${ASSESSMENT_LEVEL_LABELS[row.levelFrom]} → ${ASSESSMENT_LEVEL_LABELS[row.levelTo]}`}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
