'use client'

import { useState } from 'react'
import { GoalTargets } from '@/components/profile/goal-targets'
import { DislikedExercises } from '@/components/profile/disliked-exercises'
import { DailyReminder } from '@/components/profile/daily-reminder'
import { TrainingNotifications } from '@/components/profile/training-notifications'
import {
  ArrowLeft,
  Ban,
  Bell,
  CalendarClock,
  CalendarDays,
  Cloud,
  Download,
  Dumbbell,
  Flag,
  HeartPulse,
  Plus,
  Target,
  Trash2,
  Trophy,
  UserRound,
} from 'lucide-react'
import { SettingsGroup, SettingsRow } from '@/components/profile/settings-list'
import { useBackLayer } from '@/lib/navigation/use-back'
import { BackupControls } from '@/components/profile/backup-controls'
import { EcosystemSharing } from '@/components/profile/ecosystem-sharing'
import { EquipmentPicker } from '@/components/profile/equipment-picker'
import { CareZonesPicker, SexPicker } from '@/components/profile/about-you'
import { BackgroundPicker, HealthNote, NO_HEALTH_FLAGS } from '@/components/profile/screening'
import { mergeZones } from '@/lib/domain/profile/health-note'
import {
  ChoiceGroup,
  FieldLabel,
  MultiChoiceGroup,
  PrimaryButton,
  StepperField,
  TextField,
  WeekdayPicker,
} from '@/components/profile/controls'
import type { ActivityChanges, ActivityIntensity, ScheduledActivity, UserProfile, UserProfileDraft } from '@/lib/domain/profile/types'
import {
  ACTIVITY_INTENSITY_LABELS,
  CARE_ZONE_LABELS,
  EXPERIENCE_LABELS,
  isDatedActivity,
  isGoalSelectionValid,
  MAX_GOALS,
  normalizeGoals,
  sportsFromActivities,
  TRAINING_GOAL_LABELS,
  TRAINING_GOAL_ORDER,
  type ExperienceLevel,
  type TrainingGoal,
} from '@/lib/domain/profile/types'
import {
  addDays,
  formatMinutesOfDay,
  formatShortDate,
  minutesFromMidnight,
  WEEKDAY_INITIALS,
  WEEKDAY_LABELS,
  weekdayOfKey,
  type DayKey,
  type Weekday,
} from '@/lib/domain/shared/dates'
import { MUSCLE_GROUP_LABELS, type MuscleGroup } from '@/lib/domain/workouts/types'
import { TRACKED_GROUPS } from '@/lib/domain/workouts/weekly-volume'
import { describeSportMuscles, sportProfileFor } from '@/lib/domain/axis/knowledge/sport-profiles'
import { SportInsight } from '@/components/profile/sport-insight'
import { equipmentOf, formatWeightKg, GEAR_ITEM_LABELS, NO_EQUIPMENT } from '@/lib/domain/workouts/equipment'
import { useAxtlhetics, type ActivityDraft } from '@/lib/state/store'
import { isSkippedOn, skippableDayIn } from '@/lib/domain/profile/skips'
import { cn } from '@/lib/utils'
import { LegalLinks } from '@/components/legal/legal-page'

/**
 * Perfil y actividades.
 *
 * Pantalla **interna**, nunca una pestaña. Es el contexto que AXIS necesita para
 * personalizar sus recomendaciones, no un perfil social.
 */

const DEFAULT_DRAFT: UserProfileDraft = {
  name: '',
  age: 15,
  heightCm: 170,
  weightKg: 65,
  goals: ['salud_general'],
  experience: 'principiante',
  availableWeekdays: [0, 2, 4],
  typicalSessionMinutes: 45,
  equipment: NO_EQUIPMENT,
}

const GOAL_OPTIONS = TRAINING_GOAL_ORDER.map((value) => ({
  value,
  label: TRAINING_GOAL_LABELS[value],
}))

const EXPERIENCE_OPTIONS = Object.entries(EXPERIENCE_LABELS).map(([value, label]) => ({
  value: value as ExperienceLevel,
  label,
}))

const INTENSITY_OPTIONS = Object.entries(ACTIVITY_INTENSITY_LABELS).map(([value, label]) => ({
  value: value as ActivityIntensity,
  label,
}))

/** Los grupos que se pueden marcar en una actividad (D-093). */
const MUSCLE_OPTIONS = TRACKED_GROUPS.map((value) => ({ value, label: MUSCLE_GROUP_LABELS[value] }))

/** Lo que se propone para una actividad que AXIS no conoce: lo de antes, piernas. */
const UNKNOWN_SPORT_MUSCLES: MuscleGroup[] = ['piernas', 'gluteos']

/** Los objetivos cuyas sesiones van solo con compuestos, salvo que se pidan brazos y hombros (D-092). */
const STRENGTH_ACCESSORY_GOALS: readonly TrainingGoal[] = ['fuerza', 'rendimiento_deportivo']

const ACCESSORY_OPTIONS: { value: 'si' | 'no'; label: string }[] = [
  { value: 'no', label: 'Solo lo básico' },
  { value: 'si', label: 'Añadirlos' },
]

/** Cada semana, o solo un día concreto, como un partido (D-018). */
type ActivityRecurrence = 'weekly' | 'dated'

const RECURRENCE_OPTIONS: { value: ActivityRecurrence; label: string }[] = [
  { value: 'weekly', label: 'Cada semana' },
  { value: 'dated', label: 'Un día concreto' },
]

/** Cuántos días por delante se pueden elegir para un partido. */
const DATE_CHOICE_DAYS = 28

/**
 * Los días que se pueden elegir, en `DayKey` local desde hoy. Si la actividad ya
 * tiene una fecha fuera de esa ventana —un partido pasado—, se incluye para que
 * el selector no la cambie sin que el usuario lo pida.
 */
function dateChoices(today: DayKey, current: DayKey | null = null): DayKey[] {
  const days = Array.from({ length: DATE_CHOICE_DAYS }, (_, i) => addDays(today, i))
  return current && !days.includes(current) ? [current, ...days] : days
}

function dateLabel(key: DayKey, today: DayKey): string {
  if (key === today) return 'Hoy'
  if (key === addDays(today, 1)) return 'Mañana'
  return formatShortDate(key)
}

/** Los apartados del perfil (D-113). `root` es la lista. */
type PerfilView =
  | 'root'
  | 'about'
  | 'goal'
  | 'health'
  | 'availability'
  | 'equipment'
  | 'sports'
  | 'targets'
  | 'disliked'
  | 'notifications'
  | 'reminder'
  | 'ecosystem'
  | 'backup'
  | 'delete'

const VIEW_TITLE: Record<PerfilView, string> = {
  root: 'Tu perfil',
  about: 'Datos personales',
  goal: 'Objetivo y experiencia',
  health: 'Salud y zonas a cuidar',
  availability: 'Días y duración',
  equipment: 'Tu material',
  sports: 'Tus deportes',
  targets: 'Objetivos medibles',
  disliked: 'Ejercicios que evito',
  notifications: 'Avisos de entreno',
  reminder: 'Recordatorio en el calendario',
  ecosystem: 'Ecosistema AXIS y nube',
  backup: 'Copia de seguridad',
  delete: 'Borrar mis datos',
}

/** Los apartados que editan el perfil: se guardan con su botón; al volver sin guardar, no cambia nada. */
const DRAFT_VIEWS: readonly PerfilView[] = ['about', 'goal', 'health', 'availability', 'equipment']

function draftFrom(profile: UserProfile | null): UserProfileDraft {
  if (!profile) return DEFAULT_DRAFT
  return {
    name: profile.name,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    goals: [...profile.goals],
    experience: profile.experience,
    availableWeekdays: [...profile.availableWeekdays],
    typicalSessionMinutes: profile.typicalSessionMinutes,
    // Un perfil anterior a D-046 se enseña con la pesa de 5 kg que se le supone.
    equipment: equipmentOf(profile),
    sex: profile.sex ?? null,
    careZones: [...(profile.careZones ?? [])],
    ...(profile.strengthAccessories ? { strengthAccessories: true } : {}),
    // La evaluación inicial (D-058): sin contestar sigue sin contestar hasta que se toque.
    ...(profile.health ? { health: { ...profile.health, flags: [...profile.health.flags] } } : {}),
    ...(profile.background ? { background: { ...profile.background } } : {}),
  }
}

/**
 * Perfil (D-007), ordenado como los ajustes de Mentax (D-113): una lista por
 * grupos y, al tocar una fila, su apartado. Cada fila resume lo que hay dentro.
 */
export function PerfilScreen({ onClose }: { onClose?: () => void }) {
  const { profile, activities, today, saveProfile, readHealthNote, addActivity, updateActivity, removeActivity, setActivitySkipped } =
    useAxtlhetics()

  const [view, setView] = useState<PerfilView>('root')
  const [draft, setDraft] = useState<UserProfileDraft>(() => draftFrom(profile))
  const [saving, setSaving] = useState(false)
  // Una nota de salud escrita y aún sin leer no se guarda (D-064).
  const [healthPending, setHealthPending] = useState(false)

  const open = (next: PerfilView) => {
    // Cada apartado empieza de lo guardado: lo que se dejó sin guardar no se arrastra.
    setDraft(draftFrom(profile))
    setHealthPending(false)
    setView(next)
    window.scrollTo({ top: 0 })
  }
  const toRoot = () => {
    setView('root')
    window.scrollTo({ top: 0 })
  }
  useBackLayer(view !== 'root', toRoot)

  const canSave =
    draft.name.trim().length > 0 &&
    draft.availableWeekdays.length > 0 &&
    isGoalSelectionValid(draft.goals) &&
    !healthPending
  const changed = JSON.stringify(draft) !== JSON.stringify(draftFrom(profile))

  const patch = (changes: Partial<UserProfileDraft>) => setDraft((current) => ({ ...current, ...changes }))

  const toggleGoal = (goal: TrainingGoal) =>
    setDraft((current) => ({
      ...current,
      goals: current.goals.includes(goal)
        ? current.goals.filter((item) => item !== goal)
        : normalizeGoals([...current.goals, goal]),
    }))

  const toggleWeekday = (weekday: number) =>
    setDraft((current) => ({
      ...current,
      availableWeekdays: current.availableWeekdays.includes(weekday as Weekday)
        ? current.availableWeekdays.filter((day) => day !== weekday)
        : [...current.availableWeekdays, weekday as Weekday].sort((a, b) => a - b),
    }))

  const handleSave = async () => {
    if (!canSave || saving) return
    setSaving(true)
    await saveProfile({
      ...draft,
      name: draft.name.trim(),
      // Sin tocar la salud, guardar la da por contestada: ningún problema (D-058, D-064).
      health: draft.health ?? NO_HEALTH_FLAGS,
    })
    setSaving(false)
    toRoot()
  }

  return (
    <div className="px-5 pb-12">
      <header className="flex items-center justify-between pt-2 pb-3">
        <button
          type="button"
          onClick={view === 'root' ? onClose : toRoot}
          aria-label="Volver"
          className="ax-press -ml-2 flex h-11 w-11 items-center justify-center"
        >
          <ArrowLeft className="h-[22px] w-[22px] text-foreground" strokeWidth={1.75} />
        </button>
      </header>

      {/* Título grande, como el resto de pantallas (D-075). */}
      <h1 key={view} className="ax-enter text-title-lg font-extrabold text-balance">
        {VIEW_TITLE[view]}
      </h1>

      <div key={`body-${view}`} className={cn('ax-fade', view !== 'root' && 'lg:max-w-[640px]')}>
        {view === 'root' && <PerfilRoot onOpen={open} />}

        {view === 'about' && (
          <div className="mt-3 divide-y divide-border">
            <TextField label="Nombre" value={draft.name} placeholder="¿Cómo te llamas?" onChange={(name) => patch({ name })} />
            <StepperField label="Edad" value={draft.age} unit="años" min={10} max={99} onChange={(age) => patch({ age })} />
            <StepperField label="Altura" value={draft.heightCm} unit="cm" min={120} max={230} onChange={(heightCm) => patch({ heightCm })} />
            <StepperField
              label="Peso"
              value={draft.weightKg}
              unit="kg"
              step={0.5}
              min={30}
              max={200}
              onChange={(weightKg) => patch({ weightKg })}
            />
            <SexPicker value={draft.sex} onChange={(sex) => patch({ sex })} />
          </div>
        )}

        {view === 'goal' && (
          <div className="mt-3 divide-y divide-border">
            <MultiChoiceGroup
              label="¿Qué buscas ahora mismo?"
              hint={`Puedes elegir hasta ${MAX_GOALS}.`}
              options={GOAL_OPTIONS}
              value={draft.goals}
              max={MAX_GOALS}
              onToggle={toggleGoal}
            />
            <ChoiceGroup
              label="Experiencia entrenando"
              options={EXPERIENCE_OPTIONS}
              value={draft.experience}
              onChange={(experience) => patch({ experience })}
            />
            {/* Brazos y hombros en fuerza (D-092): solo con un objetivo de fuerza, que es donde faltan. */}
            {draft.goals.some((goal) => STRENGTH_ACCESSORY_GOALS.includes(goal)) && (
              <div>
                <ChoiceGroup
                  label="Brazos y hombros en las sesiones de fuerza"
                  options={ACCESSORY_OPTIONS}
                  value={draft.strengthAccessories ? 'si' : 'no'}
                  onChange={(choice) => patch({ strengthAccessories: choice === 'si' })}
                />
                <p className="-mt-1 pb-3 text-footnote text-muted-foreground">
                  Para ganar fuerza y además verte mejor: las sesiones de fuerza de tren superior o de cuerpo completo terminan con brazos u hombros, si da el tiempo.
                </p>
              </div>
            )}
            <BackgroundPicker value={draft.background} onChange={(background) => patch({ background })} />
          </div>
        )}

        {view === 'health' && (
          <>
            <HealthNote
              value={draft.health}
              onChange={(health) => patch({ health })}
              // En Perfil las zonas también se eligen a mano: lo leído se suma, no las sustituye.
              onZones={(zones) => setDraft((current) => ({ ...current, careZones: mergeZones(current.careZones ?? [], zones) }))}
              onPendingChange={setHealthPending}
              read={readHealthNote}
              showClearance
            />
            <div className="mt-4">
              <CareZonesPicker value={draft.careZones} onChange={(careZones) => patch({ careZones })} />
            </div>
          </>
        )}

        {view === 'availability' && (
          <div className="mt-3 divide-y divide-border">
            <WeekdayPicker label="Días que puedes entrenar" value={draft.availableWeekdays} onToggle={toggleWeekday} />
            <StepperField
              label="Duración habitual"
              value={draft.typicalSessionMinutes}
              unit="min"
              step={5}
              min={20}
              max={120}
              onChange={(typicalSessionMinutes) => patch({ typicalSessionMinutes })}
            />
          </div>
        )}

        {view === 'equipment' && (
          <>
            <p className="mt-2 text-footnote leading-relaxed text-muted-foreground text-pretty">
              AXIS solo te propone ejercicios que puedes hacer con él, y con los pesos que tienes.
            </p>
            <div className="mt-1">
              <EquipmentPicker value={draft.equipment ?? NO_EQUIPMENT} onChange={(equipment) => patch({ equipment })} />
            </div>
          </>
        )}

        {view === 'sports' && (
          <SportsView
            today={today}
            activities={activities}
            onAdd={addActivity}
            onUpdate={updateActivity}
            onRemove={removeActivity}
            onSkip={setActivitySkipped}
          />
        )}

        {view === 'targets' && <GoalTargets />}
        {view === 'disliked' && <DislikedExercises />}
        {view === 'notifications' && <TrainingNotifications />}
        {view === 'reminder' && <DailyReminder />}
        {view === 'ecosystem' && <EcosystemSharing />}
        {view === 'backup' && <BackupControls />}
        {view === 'delete' && <DangerZone onCancel={toRoot} />}

        {DRAFT_VIEWS.includes(view) && (
          <div className="mt-9">
            <PrimaryButton onClick={() => void handleSave()} disabled={!canSave || !changed || saving}>
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </PrimaryButton>
            {!canSave && (
              <p className="mt-3 text-center text-caption text-muted-foreground">
                {healthPending
                  ? 'Pulsa «Leer» en tu nota de salud antes de guardar.'
                  : 'Hace falta tu nombre, un objetivo y al menos un día disponible.'}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** La lista: quién eres arriba y, debajo, los grupos con lo que hay en cada uno. */
function PerfilRoot({ onOpen }: { onOpen: (view: PerfilView) => void }) {
  const { profile, activities, progression } = useAxtlhetics()
  if (!profile) return null
  const body = `${profile.age} años · ${profile.heightCm} cm · ${formatWeightKg(profile.weightKg)}`

  const zones = profile.careZones ?? []
  const healthSummary =
    zones.length > 0
      ? `Cuido ${zones.map((zone) => CARE_ZONE_LABELS[zone].toLowerCase()).join(', ')}`
      : (profile.health?.flags.length ?? 0) > 0
        ? 'Lo que me contaste de tu salud'
        : 'Sin problemas de salud'
  const gear = equipmentOf(profile)
  const gearParts = [
    ...gear.items.map((item) => GEAR_ITEM_LABELS[item]),
    ...(gear.weights.length > 0 ? [gear.weights.length === 1 ? '1 peso' : `${gear.weights.length} pesos`] : []),
  ]
  const sports = sportsFromActivities(activities).map((sport) => sport.name)
  const dated = activities.filter((activity) => isDatedActivity(activity)).length
  const sportsSummary =
    sports.length > 0
      ? `${sports.join(', ')}${dated > 0 ? ` · ${dated === 1 ? '1 partido' : `${dated} partidos`}` : ''}`
      : dated > 0
        ? dated === 1 ? '1 partido' : `${dated} partidos`
        : 'Ninguno todavía'
  const targets = profile.targets?.length ?? 0
  const disliked = profile.dislikedExercises?.length ?? 0

  return (
    <>
      <div className="mt-4 flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-card">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-headline font-bold text-primary">
          {profile.name.trim().charAt(0).toUpperCase() || '·'}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-headline font-bold">{profile.name}</span>
          <span className="block text-footnote text-muted-foreground tabular-nums">
            Nivel {progression.level} · {progression.rankLabel}
          </span>
        </span>
      </div>

      {/* En el ordenador (D-145), los grupos en dos columnas. */}
      <div className="lg:mt-8 lg:columns-2 lg:gap-x-6 lg:[&>*]:mt-0 lg:[&>*]:mb-7 lg:[&>*]:break-inside-avoid">
      <SettingsGroup title="Tú">
        <SettingsRow
          icon={UserRound}
          title="Datos personales"
          summary={body}
          onClick={() => onOpen('about')}
        />
        <SettingsRow
          icon={Target}
          title="Objetivo y experiencia"
          summary={`${profile.goals.map((goal) => TRAINING_GOAL_LABELS[goal]).join(', ')} · ${EXPERIENCE_LABELS[profile.experience]}`}
          onClick={() => onOpen('goal')}
        />
        <SettingsRow icon={HeartPulse} title="Salud y zonas a cuidar" summary={healthSummary} onClick={() => onOpen('health')} />
      </SettingsGroup>

      <SettingsGroup title="Tu entrenamiento">
        <SettingsRow
          icon={CalendarDays}
          title="Días y duración"
          summary={`${profile.availableWeekdays.map((day) => WEEKDAY_INITIALS[day]).join(' ')} · ${profile.typicalSessionMinutes} min`}
          onClick={() => onOpen('availability')}
        />
        <SettingsRow
          icon={Dumbbell}
          title="Tu material"
          summary={gearParts.length > 0 ? gearParts.join(', ') : 'Solo tu cuerpo y una silla'}
          onClick={() => onOpen('equipment')}
        />
        <SettingsRow icon={Trophy} title="Tus deportes" summary={sportsSummary} onClick={() => onOpen('sports')} />
        <SettingsRow
          icon={Flag}
          title="Objetivos medibles"
          summary={targets > 0 ? undefined : 'Una marca a la que llegar en una fecha'}
          trail={targets > 0 ? String(targets) : undefined}
          onClick={() => onOpen('targets')}
        />
        <SettingsRow
          icon={Ban}
          title="Ejercicios que evito"
          summary={disliked > 0 ? undefined : 'Los que me dices que no te gustan'}
          trail={disliked > 0 ? String(disliked) : undefined}
          onClick={() => onOpen('disliked')}
        />
      </SettingsGroup>

      <SettingsGroup title="Avisos">
        <SettingsRow icon={Bell} title="Avisos de entreno" summary="Una notificación los días que toca" onClick={() => onOpen('notifications')} />
        <SettingsRow icon={CalendarClock} title="Recordatorio en el calendario" summary="Un evento diario en tu móvil" onClick={() => onOpen('reminder')} />
      </SettingsGroup>

      <SettingsGroup
        title="Tus datos"
        foot="Todo vive en este móvil. Si entras con Google, también en tu copia en la nube."
      >
        <SettingsRow icon={Cloud} title="Ecosistema AXIS y nube" summary="Entrar con Google, compartir y copia en la nube" onClick={() => onOpen('ecosystem')} />
        <SettingsRow icon={Download} title="Copia de seguridad" summary="Descargar o restaurar un archivo" onClick={() => onOpen('backup')} />
        <SettingsRow icon={Trash2} title="Borrar mis datos de este móvil" tone="danger" onClick={() => onOpen('delete')} />
      </SettingsGroup>
      </div>

      <LegalLinks className="mt-2" />
    </>
  )
}

/** Tus deportes: la lista, con «esta semana no hay» (D-112), y el alta de uno nuevo. Se guarda al momento. */
function SportsView({
  today,
  activities,
  onAdd,
  onUpdate,
  onRemove,
  onSkip,
}: {
  today: DayKey
  activities: readonly ScheduledActivity[]
  onAdd: (draft: ActivityDraft) => Promise<void>
  onUpdate: (id: string, changes: ActivityChanges) => Promise<void>
  onRemove: (id: string) => Promise<void>
  onSkip: (id: string, day: DayKey, skipped: boolean) => Promise<void>
}) {
  return (
    <>
      <p className="mt-2 text-footnote leading-relaxed text-muted-foreground text-pretty">
        Entrenamientos de cada semana y partidos de un día concreto. AXIS los tiene en
        cuenta para no proponerte una sesión que interfiera.
      </p>
      <ul className="mt-4 space-y-2.5">
        {activities.map((activity) => (
          <li
            key={activity.id}
            className="flex items-center gap-3 rounded-2xl bg-surface shadow-card p-4"
          >
            <span className="flex-1">
              <span className="block text-callout font-semibold">{activity.name}</span>
              <span className="block text-caption text-muted-foreground">
                {isDatedActivity(activity)
                  ? `Solo el ${formatShortDate(activity.date).toLowerCase()}`
                  : `Cada ${WEEKDAY_LABELS[activity.weekday].toLowerCase()}`}
                {activity.startMinute !== null && activity.endMinute !== null
                  ? ` · ${formatMinutesOfDay(activity.startMinute)}–${formatMinutesOfDay(activity.endMinute)}`
                  : ''}
                {` · ${ACTIVITY_INTENSITY_LABELS[activity.intensity]}`}
              </span>
              {/* Lo que AXIS tiene en cuenta de ella (D-093). */}
              {activity.loadsMuscleGroups.length > 0 && (
                <span className="block text-caption text-muted-foreground">
                  Carga {describeSportMuscles(activity.loadsMuscleGroups)}
                </span>
              )}
              {/* Un partido cambia de día sin borrarlo ni volver a crearlo. */}
              {isDatedActivity(activity) && (
                <select
                  value={activity.date}
                  onChange={(event) => void onUpdate(activity.id, { date: event.target.value })}
                  aria-label={`Fecha de ${activity.name}`}
                  className="mt-2 h-11 rounded-2xl border border-transparent bg-background focus-visible:border-primary px-3 text-subhead font-semibold outline-none"
                >
                  {dateChoices(today, activity.date).map((day) => (
                    <option key={day} value={day}>
                      {dateLabel(day, today)}
                    </option>
                  ))}
                </select>
              )}
              {isDatedActivity(activity) && (
                <ImportantToggle
                  pressed={activity.important === true}
                  onToggle={() => void onUpdate(activity.id, { important: activity.important !== true })}
                />
              )}
              {/* «Esta semana no hay» (D-112): solo las semanales. */}
              {!isDatedActivity(activity) && (
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {(['this', 'next'] as const).map((week) => {
                    const day = skippableDayIn(activity, week, today)
                    if (!day) return null
                    const skipped = isSkippedOn(activity, day)
                    return (
                      <button
                        key={week}
                        type="button"
                        aria-pressed={skipped}
                        onClick={() => void onSkip(activity.id, day, !skipped)}
                        className={cn(
                          'ax-press min-h-11 rounded-full px-3.5 text-footnote font-semibold transition-colors',
                          skipped ? 'bg-secondary text-primary' : 'bg-fill text-muted-foreground',
                        )}
                      >
                        {week === 'this' ? 'No hay esta semana' : 'No hay la que viene'}
                      </button>
                    )
                  })}
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => void onRemove(activity.id)}
              aria-label={`Eliminar ${activity.name}`}
              className="ax-press flex h-11 w-11 items-center justify-center text-muted-foreground"
            >
              <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
          </li>
        ))}
        {activities.length === 0 && (
          <li className="rounded-2xl bg-surface shadow-card px-4 py-5 text-center text-footnote text-muted-foreground">
            Todavía no has añadido ninguna actividad.
          </li>
        )}
      </ul>

      <ActivityForm today={today} onAdd={onAdd} />
    </>
  )
}

/**
 * Borrar todos los datos.
 *
 * Borra los datos de este dispositivo. La copia en la nube (D-081) no se toca:
 * con la sesión abierta se volvería a descargar, y así lo dice la pantalla. Se
 * pide confirmación explícita.
 *
 * La confirmación es un segundo botón dentro de la pantalla, no un `confirm()`
 * del navegador: un diálogo del sistema rompe la interfaz y bloquea la página.
 */
function DangerZone({ onCancel }: { onCancel: () => void }) {
  const { clearAllData, sessions } = useAxtlhetics()
  const [confirming, setConfirming] = useState(false)
  const [clearing, setClearing] = useState(false)

  return (
    <div className="pb-10">

      {!confirming ? (
        <>
          <p className="mt-2 text-footnote leading-relaxed text-muted-foreground">
            Todo lo que registras vive en este dispositivo y, si has entrado con Google, en
            tu copia en la nube. Puedes borrarlo cuando quieras y empezar de cero.
          </p>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="ax-press mt-4 min-h-11 w-full rounded-full bg-surface shadow-card text-subhead font-semibold text-error"
          >
            Borrar mis datos de este móvil
          </button>
        </>
      ) : (
        <div className="ax-enter mt-2">
          <p className="text-footnote leading-relaxed">
            Se borrarán tu perfil, tus deportes, tu recuperación y{' '}
            {sessions.length === 1
              ? 'el entrenamiento que tienes guardado'
              : `los ${sessions.length} entrenamientos que tienes guardados`}
            . <span className="font-semibold">No se puede deshacer.</span> Si tienes activada
            la copia en la nube, se volverá a descargar: bórrala antes en Ecosistema AXIS.
          </p>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirming(false)
                onCancel()
              }}
              disabled={clearing}
              className="ax-press h-12 flex-1 rounded-full bg-surface text-subhead font-semibold disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                setClearing(true)
                void clearAllData()
              }}
              disabled={clearing}
              className="ax-press h-12 flex-1 rounded-full bg-error text-subhead font-semibold text-white disabled:opacity-40"
            >
              {clearing ? 'Borrando…' : 'Borrar todo'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
// ---------------------------------------------------------------------------
// Alta de actividad
// ---------------------------------------------------------------------------

const HOUR_OPTIONS = Array.from({ length: 17 }, (_, i) => 7 + i)

/**
 * Alta de un deporte, con el mismo modelo que usa el onboarding.
 *
 * Antes esto pedía **un** día y **una hora obligatoria**, mientras que el
 * onboarding pedía **varios días** y ninguna hora. Eran dos formas distintas de
 * registrar lo mismo, y el deporte que añadías aquí no se parecía al que habías
 * registrado al empezar.
 *
 * Ahora manda el modelo del onboarding: días e intensidad. La hora es opcional y
 * está plegada, porque casi nadie la necesita: AXIS solo la usa para saber si el
 * partido ya ha pasado, y sin ella lo trata como pendiente, que es lo prudente.
 *
 * Se crea una actividad por cada día marcado, igual que en el onboarding.
 *
 * Un partido puede ir en otra forma: **un día concreto** en vez de cada semana
 * (D-018). Entonces se elige una fecha y se crea una sola actividad con ella.
 */
/** «Es importante» (D-151): AXIS afloja los días de antes para llegar fresco. */
function ImportantToggle({ pressed, onToggle }: { pressed: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={pressed}
      className={cn(
        'ax-press mt-2 min-h-11 rounded-full px-4 text-footnote font-semibold',
        pressed ? 'bg-primary text-primary-foreground' : 'bg-fill text-muted-foreground',
      )}
    >
      {pressed ? 'Importante: aflojo los días de antes' : 'Marcar como importante'}
    </button>
  )
}

function ActivityForm({
  today,
  onAdd,
}: {
  today: DayKey
  onAdd: (draft: {
    name: string
    weekday: Weekday
    date: DayKey | null
    startMinute: number | null
    endMinute: number | null
    intensity: ActivityIntensity
    loadsMuscleGroups: string[]
    sportId?: string
    important?: boolean
  }) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [recurrence, setRecurrence] = useState<ActivityRecurrence>('weekly')
  const [weekdays, setWeekdays] = useState<Weekday[]>([])
  const [date, setDate] = useState<DayKey>(today)
  const [important, setImportant] = useState(false)
  const [withSchedule, setWithSchedule] = useState(false)
  const [startHour, setStartHour] = useState(20)
  const [durationHours, setDurationHours] = useState(2)
  const [intensity, setIntensity] = useState<ActivityIntensity>('alta')
  // Los músculos los propone lo que AXIS sabe del deporte (D-093) hasta que el usuario los toque.
  const [muscles, setMuscles] = useState<MuscleGroup[]>(UNKNOWN_SPORT_MUSCLES)
  const [musclesTouched, setMusclesTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const sport = sportProfileFor(name)
  const shownMuscles: MuscleGroup[] = musclesTouched ? muscles : sport ? [...sport.muscleGroups] : UNKNOWN_SPORT_MUSCLES

  const toggleMuscle = (group: MuscleGroup) => {
    setMusclesTouched(true)
    setMuscles(shownMuscles.includes(group) ? shownMuscles.filter((item) => item !== group) : [...shownMuscles, group])
  }

  const canSave =
    name.trim().length > 0 && (recurrence === 'dated' || weekdays.length > 0)

  const reset = () => {
    setName('')
    setRecurrence('weekly')
    setWeekdays([])
    setDate(today)
    setImportant(false)
    setWithSchedule(false)
    setStartHour(20)
    setDurationHours(2)
    setIntensity('alta')
    setMuscles(UNKNOWN_SPORT_MUSCLES)
    setMusclesTouched(false)
    setOpen(false)
  }

  const toggleWeekday = (day: number) => {
    setWeekdays((current) =>
      current.includes(day as Weekday)
        ? current.filter((value) => value !== day)
        : [...current, day as Weekday].sort((a, b) => a - b),
    )
  }

  const submit = async () => {
    if (!canSave) return
    setSaving(true)

    const common = {
      name: name.trim(),
      startMinute: withSchedule ? minutesFromMidnight(startHour, 0) : null,
      endMinute: withSchedule
        ? minutesFromMidnight(Math.min(startHour + durationHours, 23), 0)
        : null,
      intensity,
      loadsMuscleGroups: [...shownMuscles],
      // Reconocido: los músculos son los de la tarjeta o los que el usuario dejó, y no se tocan (D-093).
      ...(sport ? { sportId: sport.id } : {}),
    }

    if (recurrence === 'dated') {
      // Un solo día: una sola actividad, con su fecha.
      await onAdd({ ...common, weekday: weekdayOfKey(date), date, ...(important ? { important } : {}) })
    } else {
      // Una actividad por día, como en el onboarding.
      for (const weekday of weekdays) {
        await onAdd({ ...common, weekday, date: null })
      }
    }

    setSaving(false)
    reset()
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ax-press mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-surface text-subhead font-semibold text-primary"
      >
        <Plus className="h-4 w-4" strokeWidth={2.25} />
        Añadir actividad
      </button>
    )
  }

  return (
    <div className="ax-enter mt-3 rounded-2xl bg-surface shadow-card p-4">
      <TextField label="Actividad" value={name} placeholder="Baloncesto" onChange={setName} />
      <SportInsight sport={sport} name={name} />

      <ChoiceGroup
        label="Cuándo"
        options={RECURRENCE_OPTIONS}
        value={recurrence}
        onChange={setRecurrence}
      />

      {recurrence === 'weekly' ? (
        <WeekdayPicker label="Qué días" value={weekdays} onToggle={toggleWeekday} />
      ) : (
        <div className="flex items-center justify-between gap-3 py-2">
          <FieldLabel>Qué día</FieldLabel>
          <select
            value={date}
            onChange={(event) => setDate(event.target.value)}
            aria-label="Qué día"
            className="h-11 rounded-2xl border border-transparent bg-background focus-visible:border-primary px-3 text-callout font-semibold outline-none"
          >
            {dateChoices(today, date).map((day) => (
              <option key={day} value={day}>
                {dateLabel(day, today)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Lo importante (D-151): los días de antes se afloja. */}
      {recurrence === 'dated' && <ImportantToggle pressed={important} onToggle={() => setImportant((current) => !current)} />}

      <ChoiceGroup
        label="Exigencia"
        options={INTENSITY_OPTIONS}
        value={intensity}
        onChange={setIntensity}
      />

      <MultiChoiceGroup
        label="Qué músculos carga"
        hint={sport ? 'Los que sabe AXIS. Cámbialos si en tu caso es distinto.' : undefined}
        options={MUSCLE_OPTIONS}
        value={shownMuscles}
        onToggle={toggleMuscle}
      />

      {/*
        La hora, plegada. AXIS funciona sin ella: sin horario trata la actividad
        como pendiente, que es lo conservador. Solo aporta si el deporte es
        siempre a la misma hora y quieres que AXIS sepa si ya ha pasado.
      */}
      <button
        type="button"
        onClick={() => setWithSchedule((current) => !current)}
        aria-pressed={withSchedule}
        className="ax-press mt-4 min-h-11 w-full text-left text-footnote font-medium text-muted-foreground"
      >
        {withSchedule ? '− Quitar la hora' : '+ Añadir una hora fija (opcional)'}
      </button>

      {withSchedule && (
        <div className="ax-enter">
          <div className="flex items-center justify-between gap-3 py-2">
            <FieldLabel>Empieza a las</FieldLabel>
            <select
              value={startHour}
              onChange={(event) => setStartHour(Number(event.target.value))}
              aria-label="Hora de inicio"
              className="h-11 rounded-2xl border border-transparent bg-background focus-visible:border-primary px-3 text-callout font-semibold tabular-nums outline-none"
            >
              {HOUR_OPTIONS.map((hour) => (
                <option key={hour} value={hour}>
                  {formatMinutesOfDay(minutesFromMidnight(hour, 0))}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 py-2">
            <FieldLabel>Duración</FieldLabel>
            <select
              value={durationHours}
              onChange={(event) => setDurationHours(Number(event.target.value))}
              aria-label="Duración"
              className="h-11 rounded-2xl border border-transparent bg-background focus-visible:border-primary px-3 text-callout font-semibold tabular-nums outline-none"
            >
              {[1, 2, 3].map((hours) => (
                <option key={hours} value={hours}>
                  {hours} h
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={reset}
          disabled={saving}
          className="ax-press h-12 flex-1 rounded-full bg-fill text-subhead font-semibold text-muted-foreground disabled:opacity-40"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={!canSave || saving}
          className="ax-press h-12 flex-1 rounded-full bg-primary text-subhead font-semibold text-primary-foreground disabled:opacity-40"
        >
          {saving ? 'Guardando…' : 'Añadir'}
        </button>
      </div>

      {!canSave && (
        <p className="mt-3 text-center text-caption text-muted-foreground">
          Ponle nombre y marca al menos un día.
        </p>
      )}
    </div>
  )
}
