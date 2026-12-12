'use client'

import { AssessmentResults } from '@/components/assessment/assessment-results'
import { AssessmentDiagnosisCard, ProgressReportCard } from '@/components/assessment/assessment-report'
import { diagnoseAssessment, progressReport } from '@/lib/domain/assessment/report'
import { AxisBadge } from '@/components/axis-symbol'
import { TargetRecommendations } from '@/components/assessment/target-recommendations'
import { isFirstCompletedTest } from '@/lib/domain/assessment/targets'
import { ASSESSMENT_PROTOCOL_VERSION } from '@/lib/domain/assessment/protocol'
import { summarizeAssessment } from '@/lib/domain/assessment/summary'
import type { Assessment } from '@/lib/domain/assessment/types'
import { assessmentClosingMessage } from '@/lib/domain/axis/assessment-closing'
import { formatDayInSentence } from '@/lib/domain/shared/dates'

/**
 * El final del test (D-021): la evolución es la protagonista. Las cuatro
 * pruebas con su diferencia frente al test anterior y la mejor marca en test, y
 * el cierre determinista de AXIS. Sin récords de entrenamiento, volumen, carga
 * ni puntuación.
 */
export function TestSummary({
  assessment,
  history,
  onDone,
}: {
  assessment: Assessment
  history: readonly Assessment[]
  onDone: () => void
}) {
  const summary = summarizeAssessment(assessment, history)
  if (!summary) return null
  const day = formatDayInSentence(assessment.dayKey)
  const diagnosis = diagnoseAssessment(assessment)
  const report = progressReport(assessment, history)

  return (
    <div className="flex min-h-full flex-col px-5 pb-8">
      <p className="mt-8 text-footnote text-muted-foreground">
        {day.charAt(0).toUpperCase() + day.slice(1)} · Protocolo {ASSESSMENT_PROTOCOL_VERSION}
      </p>
      <h1 className="mt-1 text-title-lg font-extrabold">Test completado</h1>

      <div className="mt-4 flex items-start gap-2">
        <AxisBadge size="sm" />
        <p className="text-subhead leading-relaxed text-muted-foreground text-pretty">
          {assessmentClosingMessage(summary.comparisons)}
        </p>
      </div>

      <div className="mt-6">
        <AssessmentResults rows={summary.rows} />
      </div>

      {/* Desde el segundo test, cuánto has avanzado desde el primero (D-105). */}
      {report && <ProgressReportCard report={report} />}

      {/* El nivel de cada prueba; con el primer test, el diagnóstico inicial (D-105). */}
      {diagnosis && <AssessmentDiagnosisCard diagnosis={diagnosis} initial={summary.isFirst} />}

      {/* AXIS propone objetivos medibles (D-040); después del primero, solo los que sirven más (D-116). */}
      {assessment.status === 'completed' && (
        <TargetRecommendations assessment={assessment} first={isFirstCompletedTest(assessment, history)} />
      )}

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={onDone}
          className="ax-press h-[52px] w-full rounded-full bg-primary text-callout font-bold text-primary-foreground shadow-action"
        >
          Hecho
        </button>
      </div>
    </div>
  )
}
