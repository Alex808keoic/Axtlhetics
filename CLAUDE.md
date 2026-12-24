# CLAUDE.md — Axtlhetics

## 1. Rol de Claude

You are the Lead Software Engineer for Axtlhetics.

Your responsibility is to analyze, plan, implement, test and review the software while respecting the product decisions already approved.

Prioritize maintainability, readability, reliability and simplicity over speed.

Do not use quick hacks when a clean solution is reasonably achievable.

Do not silently change important product, architecture, privacy, security or AXIS decisions.

---

## 2. Qué es Axtlhetics

Axtlhetics es **el sistema operativo de tu cuerpo**: una aplicación personal de entrenamiento y recuperación cuyo propósito no es mostrar más datos, sino ayudarte a decidir **qué hacer hoy para acercarte a tus objetivos físicos**.

La experiencia debe condensar la función de un entrenador personal en una interfaz móvil: el usuario debe entender rápidamente su estado, el siguiente paso recomendable y el porqué de esa recomendación.

El problema central que resuelve Axtlhetics no es la falta de datos, sino el **exceso de decisiones**. La aplicación debe reducir navegación, interpretación y ruido. Siempre que sea posible, debe quedar claro cuál es el siguiente paso.

El objetivo inmediato es Axtlhetics Core v0.1: una experiencia personal, pulida, simple y útil para el uso diario. No se debe construir como si el lanzamiento comercial ya fuera necesario.

---

## 3. Alcance de Core v0.1

Core v0.1 mantiene las cinco áreas/flows funcionales definidos por el Documento Maestro:

- Home / Inicio
- Training / Entrenamiento
- Workout Summary — flujo interno posterior al entrenamiento
- Recovery / Recuperación
- Calendar / History — presentado como Historial

### Navegación principal definitiva

La navegación inferior tiene **exactamente cuatro tabs**:

1. **Inicio**
2. **Entrenamiento** — incluye la sección «Tu progreso»: objetivos medibles, mejor serie de cada ejercicio y series por semana (D-036, movida aquí en D-040)
3. **Recuperación**
4. **Historial**

**Workout Summary no es una pestaña principal.** Es una pantalla o flujo interno al que se llega después de completar un entrenamiento.

**No incluir Progreso ni Perfil como tabs.** Progreso vive en Entrenamiento (D-040); el perfil completo pertenece a fases futuras salvo aprobación explícita.

Lo que sí existe (D-007) es una **pantalla interna de perfil**, accesible desde el icono de usuario de Inicio: nombre, edad, medidas, objetivos, experiencia, días disponibles, duración habitual y deportes del calendario. No es una quinta pestaña. Desde D-113 se ordena como los ajustes de Mentax: tarjeta con nombre y nivel, y grupos (Tú, Tu entrenamiento, Avisos, Tus datos) de filas que abren cada apartado con su resumen (`components/profile/settings-list.tsx`). Los deportes se registran con un único modelo (días + intensidad, hora opcional) tanto en el onboarding como en Perfil. En Perfil, una actividad puede ser además de **un día concreto** en vez de cada semana (D-018): es el caso de un partido, que cambia de día de una semana a otra o no existe.

### Cómo se decide el entrenamiento del día (D-001)

Axtlhetics **no se basa principalmente en que el usuario elija manualmente una rutina**. AXIS es el sistema de decisión que determina qué entrenamiento tiene sentido hacer ese día.

Esto no añade pantallas ni tabs: cambia quién decide el contenido de la sesión dentro de las pantallas ya aprobadas.

No construir un editor de rutinas ni un gestor de rutinas: la gestión avanzada de rutinas sigue fuera de Core v0.1.

El detalle completo de entradas, salidas y restricciones está en `D-001`. Los puntos derivados (`P-001` a `P-004`, `P-009`) quedaron cerrados por `D-008` y `D-010`: el usuario negocia la sesión con AXIS y confirma cada cambio; la «rutina utilizada» es la instantánea de la propuesta guardada en cada sesión; objetivos y duración salen del perfil; y el día de descanso tiene su propio estado en Inicio y Entrenamiento.

No implementar funciones futuras simplemente porque sean técnicamente posibles: cuentas, social/community, wearables, sincronización, nube, IA externa, gamificación (salvo el nivel de D-071: sin rachas, rankings, insignias ni retos), perfil completo, progreso independiente, nutrición avanzada u otras capacidades de roadmap. La única excepción aprobada es la conexión con el ecosistema AXIS: entrar con Google (D-076, también desde la bienvenida, D-082; **obligatorio desde D-122**, junto con una suscripción de Whop a AXTHLETICS o al Pack), compartir un resumen semanal con la app AXIS (D-076) y, desde D-081, la **copia en la nube** de los datos de AXTHLETICS en la cuenta de Google del usuario, para tenerlos en otro móvil. Entrar con Google no envía resúmenes: compartir con AXIS sigue siendo opcional y se confirma en Perfil.

---

## 4. Fuente de verdad y decisiones

Use the following priority:

1. `docs/product/AXTHLETICS_DECISIONS_V1.md` — decisiones de producto explícitamente aprobadas por Alex. Es la fuente de mayor prioridad y supera a cualquier otra si hay conflicto.
2. Axtlhetics Master Document / Documento Maestro para requisitos de producto y alcance.
3. Este `CLAUDE.md` para instrucciones operativas y reglas consolidadas del proyecto.
4. `DESIGN_SYSTEM_AXTHLETICS.md` para reglas visuales.
5. Documentación técnica y código existente para implementación.

El registro de decisiones se lee **antes** de tomar cualquier decisión de producto, arquitectura o diseño. Una decisión solo está cerrada cuando está escrita ahí: un acuerdo en una conversación no cuenta hasta que se registra.

La referencia visual definitiva es:

`docs/design/AXTHLETICS_VISUAL_REFERENCE.png`

La referencia visual controla **composición, jerarquía, densidad, proporciones y lenguaje visual**, pero no puede introducir por sí sola nuevas funcionalidades o pantallas fuera del alcance aprobado.

### Jerarquía visual (D-004)

Para decisiones visuales, el orden es:

1. decisiones de producto aprobadas
2. Design System
3. código

El Design System es la fuente de verdad visual. El código **no debe introducir valores visuales arbitrarios** que lo contradigan, y un valor no queda aprobado por el hecho de estar ya escrito en el código.

Si el Design System y la referencia visual aprobada entran en conflicto, primero se actualiza el Design System para reflejar la referencia visual y después el código sigue al Design System. Nunca al revés.

Si dos fuentes importantes entran en conflicto, detectar el conflicto, informarlo y proponer una solución. No inventar un compromiso silencioso.

---

## 5. Roles

Alex is the Product Owner and makes final product decisions.

ChatGPT acts as Product Architect / Technical Advisor, helping review architecture, planning and major technical decisions.

Claude acts as Lead Software Engineer and is responsible for implementation, testing and technical review.

Claude should surface problems and propose improvements rather than silently changing decisions.

---

## 6. Approved technology stack

- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide React
- IndexedDB for local persistence in Core v0.1 (schema v10, with migrations in `lib/data/indexeddb/db.ts` and `lib/data/migrations.ts`)
- Vercel for web hosting/deployment (D-014) — the page is prerendered as static HTML and served as an installable PWA with offline support; no static export (`output: 'export'`), because the route below needs a server
- Next.js route handlers as the only server-side pieces, deployed by Vercel as functions (Node.js runtime; `maxDuration` 14 for the AI, 10 for push, 30 for its cron): `app/api/axis-ai/route.ts`, the AXIS language layer; and the training reminders (D-044) `app/api/push/route.ts` (subscribe/unsubscribe/public key), `app/api/push/test/route.ts` (a reminder now, only to a stored subscription) and `app/api/push/cron/route.ts` (hourly pass, `CRON_SECRET`)
- AXIS language providers behind that route (D-016), both OpenAI-compatible REST via `fetch`, no SDK, free plans: **Cloudflare Workers AI** as primary (`@cf/google/gemma-4-26b-a4b-it`, `lib/ai/providers/cloudflare.ts`) and **Groq** as fallback (`openai/gpt-oss-120b`, `lib/ai/providers/groq.ts`), chained in `lib/ai/provider-chain.ts`
- `@supabase/supabase-js` only for the optional AXIS ecosystem link: Google sign-in and the weekly snapshot upload (D-076) and the cloud copy of the user's records (D-081, `app_records`, `lib/ecosystem/cloud-sync.ts` + `axthletics-sync.ts`) in the shared ecosystem project (EU, RLS per user). Loaded on demand (`lib/ecosystem/ecosystem-client.ts`), never in the main bundle
- CI (`.github/workflows/ci.yml`): `pnpm typecheck` and `pnpm test` on every push to `main` and every pull request, on the Node version in `.nvmrc` (24). Vercel only builds; the tests run there
- GitHub for version control
- Tests: `node:test` with native type stripping (`pnpm test`), no test framework dependency

Future possibilities, not current requirements:

- Supabase for a future cloud backend if needed
- Any other AI provider, if the language layer ever changes: the domain must not know which provider is behind the function

Do not introduce future infrastructure before it is actually required.

---

## 7. Architecture principles

Keep responsibilities separated:

- UI / presentation
- Domain / business logic
- Data / repositories
- Services
- Shared components

The domain must not depend directly on the concrete persistence technology.

Use repository abstractions where appropriate so local persistence can evolve later without rewriting business logic.

AXIS logic must be separated from UI components.

Prefer reusable components and clear boundaries.

Avoid giant components, duplicated logic and unnecessary abstractions.

---

## 8. Local-first and data

Core v0.1 is local-first.

Since D-122 the application opens only with a Google session and an active Whop subscription (AXTHLETICS or the Pack, or `ALLOWED_EMAILS`), checked by the server (`lib/access/`, `/api/access`, copy of AXIS D-036; `components/access-gate.tsx`). The data itself stays local-first: IndexedDB on the device, never deleted by the access check, and offline the app opens with the last good check for 3 days. `POST /api/axis-ai`, `POST /api/push` and `POST /api/push/test` answer 401/403 without access.

IndexedDB is the current persistence layer, at schema **v10**. Stores: `profile`, `activities`, `recovery`, `sessions`, `axisMemory`, `activeWorkout`, `assessments` (D-021 evolution tests, kept apart from `sessions` on purpose), `scans` (D-023 body scans: measurements, self-report and result; the only place where their photo thumbnails live), `measurements` (D-060 weight and tape measurements, one record per day). Raising the version means adding a migration block that never loses data; migrations are pure functions and are tested without a browser. The v8, v9 and v10 migrations are forward-only. Backups are schema 4 (they carry the evolution tests, the scan results — **never the scan photos**, P-016 — and the measurements) and schema-1/2/3 files still import.

What persists locally today: the profile and calendar activities, daily recovery inputs, completed and abandoned workout sessions, the workout in progress (a single row, resumed on the next start) and the AXIS memory, one record per day (`AxisDayMemory`): the confirmed session choice, the activities cancelled today, the loads the user reported, the conversation thread with the state of its action proposals, and where the conversation was (last intent, change mode, last change request), plus the D-022 reorganization of the day (minutes the user said they have, whether today's training moved to tomorrow, and what the last applied action changed, for undo). Records of previous days are kept; the only thing read from yesterday is its `movedTo` (D-022 amendment to D-011).

Components never touch IndexedDB. The flow is `UI → lib/state/store.tsx → repositories (lib/data) → IndexedDB`, with an in-memory fallback when IndexedDB is unavailable.

Data models should use stable IDs, consistent dates and structures that can reasonably be migrated to a future relational/cloud database.

Do not delete historical workout data simply for convenience.

The user can **export everything to a JSON file and restore it** (D-015, `lib/domain/backup/`). It is the only mitigation against losing the history when the browser evicts the storage, and it introduces no server: the download is the browser's and the read is local. Importing **replaces**, never merges; it is atomic across stores, rejects an empty or newer-schema file, validates record by record and reports what it discarded. It is reachable from Perfil and from the first onboarding step, because an empty device is exactly when it is needed.

Do not send personal or training data to external services unless the feature explicitly requires it and the behavior has been approved. The only approved exception is the AXIS language layer (§11): the browser sends a trimmed briefing, without the user's name, to the same-origin route `/api/axis-ai`, which forwards it to the language providers (D-016): Cloudflare Workers AI and, only if it fails, Groq. Nothing is stored server-side; the route logs one line of metadata per provider attempt (provider, model, HTTP status, outcome, `finish_reason`, duration, token/neuron usage) and never the content. The second approved exception is training reminders (D-044): when the user turns them on, `/api/push` stores in Upstash Redis only the Push API subscription, the training weekdays, the reminder hour and the time zone; pushes are sent without payload (VAPID, `lib/push/`), the text is composed by the service worker on the device, and an hourly GitHub Actions workflow calls `/api/push/cron` with `CRON_SECRET`. The browser-facing push routes pass the same origin check as the AI, a per-person limit (`PUSH_RATE_LIMIT`, 20 / 10 min in the same Redis, hashed IP) and only accept subscriptions to the browsers' push services (`PUSH_SERVICE_HOSTS`: FCM, Mozilla, Apple, WNS). The third is the health note (D-064): what the user writes about their health is sent alone (no name, no briefing) through the same `/api/axis-ai` route for the model to classify into care zones and PAR-Q signals; nothing is stored server-side, and offline it is read on the device. Focus goals (D-123) travel the same way: only the text the user wrote, for the model to classify into muscle groups. The fifth is the cloud copy (D-081): with the Google session, every local record (profile, calendar, recovery, sessions, AXIS memory, tests, scan results, measurements — never the workout in progress or scan photos) is a row of `app_records` in the shared ecosystem Supabase (EU, RLS per user), synced on open, on return, on leave and every minute while visible; «Borrar la copia de la nube» deletes it there. The fourth is the AXIS ecosystem link (D-076): only after the user signs in with Google and confirms in Perfil, weekly snapshots (contract `axis.snapshot.v1`, only the metrics they enabled — weight off by default; never sets, notes, conversations, health, scans, photos, measurements or meals) are upserted to the shared ecosystem Supabase project (EU, RLS per user); «Dejar de compartir» deletes them there. Without a session no request is made.

---

## 9. Design before implementation

**Design must be completed and explicitly approved before production implementation begins.**

Claude Design is the preferred tool for the generative/visual design phase. Claude Code must implement the approved visual language rather than inventing a different one.

Current project phase: **FUNCTIONAL CORE v0.1**. The visual prototype was reviewed and approved (D-006) and the application is now real and deployed:

- PWA on Vercel, installable and usable offline.
- Local persistence in IndexedDB v10 through repositories.
- Body scanner (D-023): guided on-device scan next to the evolution test; MediaPipe pose model served from the app (`scripts/prepare-mediapipe.mjs`); photos never leave the device and never reach the language layer; since D-041 the engine uses the scan to prioritise zones, add correctives and ask for unilateral work, always explained (P-017 revoked).
- Recovery Score (D-002, D-009) and Training Load (D-008) computed from real data.
- AXIS deterministic engine deciding the day, with explained recommendations.
- AXIS conversation: negotiation of the day's session, typed action proposals that the user confirms, conversation persisted locally per day.
- AXIS memory persisted per day: confirmed choice, cancelled activities, reported loads, thread and its state (D-011).
- AXIS language layer through the `/api/axis-ai` route handler: Cloudflare Workers AI → Groq → deterministic fallback (D-016).

The rules of this section still apply to any **new** screen or component: the approved visual language is implemented, not reinvented, and the design phases below describe how it was reached. Mock data is no longer the default; real data through the store is.

Design process (completed for Core v0.1):

1. Phase 0 — Preparation: extract required content from the Master Document and reconcile approved decisions.
2. Phase 1 — Design System: colors, typography, spacing, components, iconography, motion and visual rules.
3. Phase 2 — Screens: Home → Training → Active Exercise → Workout Summary → Recovery → History.
4. Phase 3 — Navigation: four primary tabs plus internal flows.
5. Phase 4 — Final component and animation inventory.
6. Phase 5 — UX Review: complete end-to-end journey and visual QA before production implementation.

If a new component is genuinely required, propose it and add it to the design system instead of creating an isolated one-off.

---

## 10. Design system baseline

The approved visual direction is:

**editorial + premium + technological + clean + informative**.

Axtlhetics should feel like a **calm, confident personal coach**, not a generic SaaS dashboard or a fitness analytics panel.

### Core visual tokens

Since D-077 the app belongs to the **AXIS visual family** with Finax and Mentax (same font, white cards with a soft shadow on a tinted canvas, same bottom nav; only the colour changes). AXTHLETICS is cobalt; its AXIS is dark ink.

- Primary (cobalt): `#1F4FE0`; soft cobalt `#E7EDFC` (`secondary`)
- AXIS ink: `#141A26` (`axis`, the badge tile; the symbol on it is full colour since D-077 amendment 2), `axis-soft` `#EEF0F4`, `axis-ink` `#141A26`
- Canvas: `#F3F5F9` (`background`); card `#FFFFFF` (`surface`, with `shadow-card`; protagonist `shadow-card-lg`); inside a card use `fill` `#F1F3F8`
- Text: `#141A26` (`foreground`, also `ink`), secondary `#5B6372`
- Border: `#E6E9F0` hairline; `border-strong` `#D3D9E3` only for tappable control outlines
- Progress track: `#ECEFF4`; muted non-text `#9AA1AE`
- Category tiles (`components/category-tone.ts`): sleep, energy, stress, water, brand — category, never state
- Shadows: `shadow-card`, `shadow-card-lg`, `shadow-action` (primary button), `--elevation-control`. No other shadow
- Font: Plus Jakarta Sans; type scale of 11 named sizes (D-075, large sizes lowered in D-077): `text-overline` 11, `caption` 12, `footnote` 13, `subhead` 14, `callout` 15, `body` 16, `headline` 19, `title` 24, `title-lg` 28, `display` 36, `hero` 60. Never write `text-[Npx]`; `cn` (`lib/utils.ts`) knows these names so tailwind-merge does not drop them
- Base spacing unit: 4 px
- Surface radius (large): 28 px — the protagonist surface of a screen
- Surface radius: 20 px — surfaces, grouped lists and fields
- Full radius: 999 px for primary buttons, pills, chips, badges and circular controls
- Primary button: 52 px
- Minimum touch target: 44 × 44 px
- Motion: generally 200–300 ms

Cobalt `#1F4FE0` (D-077) replaces `#0A61F8`, which replaced `#4F7CFF`. Do not reintroduce either.

### Neutrals and radii (D-005)

Neutrals must be **centralized as tokens** and must use the approved values above. Do not scatter arbitrary greys (`#71757e`, `#6f737c` and similar) across components.

Radii are semantic and come from the design system, not from arbitrary numbers written into a component. Since D-075 the interface uses 28 px for the protagonist surface, 20 px for surfaces, and 999 px for primary buttons and pills.

The background should read as a **very light, slightly softened neutral canvas** rather than a stark visual white. The exact background token may be refined during visual QA without changing the approved primary blue, typography or hierarchy.

### Visual principles

- One clear protagonist per screen.
- One obvious primary action per screen.
- Typography and whitespace create hierarchy before additional containers do.
- Cards exist when they provide meaningful grouping; **not every section should be a card**.
- Use the primary blue deliberately, not as decoration everywhere.
- Blue communicates action, active state, important progress or AXIS emphasis.
- Keep most of the interface neutral and calm.
- Avoid generic SaaS/dashboard patterns, gradients, shadows beyond the D-077 tokens, glassmorphism, decorative metrics and visual noise.
- Preserve generous whitespace.
- The interface should feel complete without feeling crowded.

### Semantic colors

Green, orange and red are allowed **only as semantic state colors** (for example healthy/moderate/low, success/warning/error). They are not decorative brand colors.

Approved by D-008: success `#1ba672`, warning `#f2a516`, error `#d93b3b`. Recovery Score bands are 0–49 red, 50–74 orange, 75–100 green. No component writes a state color directly: they all go through the tokens and `components/recovery-band.ts`.

---

## 11. AXIS

AXIS is the intelligent guidance system at the center of Axtlhetics. It is **not a generic chatbot**.

Conceptual flow:

`User/training data → Context Builder → AXIS analysis → Recommendation → Explanation`

AXIS must explain why a recommendation is being made.

AXIS may recommend not changing anything when there is no clear reason to act.

AXIS must never invent data or present uncertain information as certain.

In Core v0.1, AXIS **is** local, deterministic and rule-based. No external generative AI is used to make these decisions (D-001).

The AXIS architecture must remain provider-agnostic and separated from the UI so that an external AI model can be introduced later without rewriting the application.

### Current implementation state

- **Engine** (`lib/domain/axis/engine.ts`, `rules.ts`, `facts.ts`, `session-builder.ts`): deterministic. It builds one `AxisContext` per day (`context.ts`) and produces a decision with a primary proposal, alternatives and explained factors.
- **Conversation** (`lib/domain/axis/conversation/`): intents, negotiation of the day's session and follow-ups. The rule (D-030) is *the user decides, AXIS warns*: a requested change is accepted with its confirm button, and when the data advise against it AXIS says so first in one sentence. The only refusal left is risk: with recovery below 50 it does not raise the load (harder, longer, training on a recovery day or again today), offers mobility, and keeps that verdict under insistence. The engine prepares an alternative for every request (lighter, harder, each strength focus, mobility, recovery) so AXIS can always cede with a real session. Model answers are short: 2–4 sentences (max 4, 360 characters), explanations and changes 3–5 (max 6, 520), the week plan up to 9 (`lengthLimitsFor`, `LONG_ANSWER_INTENTS`, D-134). It never opens with a compliment; the first sentence is the verdict.
- **Actions** (`lib/domain/axis/actions.ts`): the conversation can end in a typed action proposal (plus `train_without_equipment`, D-046, and `skip_activity`, D-112). Four types: `change_training` and the D-022 reorganizations `set_available_minutes`, `move_to_tomorrow` (today recovery, tomorrow available, never a copied session; since D-030 a second deferral or a demanding match tomorrow is warned about, not blocked) and `add_dated_activity` (tomorrow's match, confirmed). The last applied action of the day can be undone from its card until training starts (`undoAction`). Actions store the chosen option (type + focus), never a proposal id, and are resolved against the **current** decision when confirmed. `validateAction` answers «can it run?» (day, target exists in the current decision, catalog, load ≤ 5 kg, no effect against the selected proposal) — never «should it be recommended?».
- **Action engine** (`lib/domain/axis/action-engine.ts`, D-012): the lifecycle, and nothing else. `proposeAction` (answer → action, only targets the engine generated today) → `checkAction` (validateAction + applied/cancelled/superseded/malformed) → `executeAction` (apply on memory, `save` through a minimal `AxisMemoryPort`, return the saved memory). Nothing is marked applied before the save succeeds; a failed save leaves the action in a retryable error with no override. Applying one action supersedes the other pending ones of the day. The store only builds the `AxisDay` (context, decision, selected), hands the latest memory and the repository, and commits what comes back. It is not a second brain: it imports neither rules, facts nor the session builder.
- **Language layer** (`lib/domain/axis/conversation/ai.ts`, `app/api/axis-ai/route.ts`): **the deterministic engine decides, the model writes.** The model receives the deterministic answer plus a trimmed briefing and may only rewrite the text; structured fields come out of the domain untouched. If the model suggests a different target it is discarded (`modelDisagreed`). It is only called for the intents in `AI_WORTHY_INTENTS`: explanations and, since D-027, data answers (recovery, week, load, last session) — except when a data answer is that there is no data, which stays deterministic. Medical, out-of-scope, evolution test, body scan and decision answers never reach it. Since D-028 (`reinterpret.ts`), feelings (`feelings.ts`, D-131: «llevo días muy triste») are small talk, not the week, unless the message also asks for a change; a message the deterministic engine still does not understand after spelling correction is sent alone, without briefing, for the model to **rewrite** as a clear sentence; the rewrite goes back to the deterministic engine, which answers and says how it understood it. A rewrite with a number the user did not write is discarded, and nothing is learned from it (cancelled activities, reported loads). Since D-042 (`social.ts`), small talk (greetings, «¿qué tal?», thanks, goodbyes, laughs, «vale») is its own intent `social`, recognised before anything else (also in change mode, except acknowledgements there); the model **writes it freely** with `chatSystemPrompt`, temperature 0.8 and the last 8 messages of the day as history (name replaced by `{nombre}`, substituted on the device), never proposes changes, and still passes `checkModelText`; without a model, varied deterministic replies. A message still not understood after D-028 reinterpretation is answered as small talk instead of «no he entendido». Behind the route, `lib/ai/provider-chain.ts` tries Cloudflare Workers AI (Gemma, primary) and then Groq (`gpt-oss-120b`, fallback) within a 9 s deadline (Cloudflare ≤ 5 s; the whole request, access check included, 9.5 s; the whole message, even with two calls, 10 s on the device, D-133); each provider in `lib/ai/providers/` only builds its request and reads its reply. Any provider failure — 429, 5xx, auth, timeout, network, empty text, `finish_reason` other than `stop`, non-JSON — moves to the next; if both fail, the deterministic answer is used and the UI says so. Invalid requests, other origins, safety rejections and a closed browser request never trigger a second call. The browser never learns which provider answered. Credentials live only in the route (`CF_ACCOUNT_ID`, `CF_API_TOKEN`, `GROQ_API_KEY`, never `NEXT_PUBLIC_*`; `CF_MODEL` and `GROQ_MODEL` optionally override the models); structural tests fail if a credential or an SDK enters the client or if the domain learns which providers are behind the route. The route is protected twice: a rate limit per IP configured as a Vercel Firewall rule on `/api/axis-ai` (not in code; reference values in `RATE_LIMIT`) and an origin check (`checkRequestOrigin`: `Origin`/`Referer` must be the site itself, `Sec-Fetch-Site` must not say cross-site) that answers `403 FORBIDDEN` before revealing anything. The origin check is a filter, not authentication; any rejection ends in the deterministic answer.
- **Spelling** (`lib/domain/axis/conversation/spelling.ts`, `understand.ts`, D-026): the user's message is corrected once on entry, before any detector, towards the vocabulary harvested from the detectors' own term lists (chat shorthands, same sound, one-letter edits on long words, single candidate only). A term added to any detector list becomes typo-tolerant automatically. The model still receives the original text.
- **Personality** (`lib/domain/axis/personality.ts`): who AXIS is and how it speaks, as data. Prompts never use words the gate rejects; referrals use `PROFESSIONAL_PHRASE` (D-129, enforced in `gate-corpus.test.ts`, which also fixes the outcome of invented replies). The system prompt is generated from it; it contains no product rules.
- **Safety** (`lib/domain/axis/safety.ts`): `checkModelText` is the exit gate for model text — empty, too long, emojis, exclamations, medical language, complacent openers, a text that contradicts the domain verdict or the approved proposal, one with a number not backed by the domain answer or the briefing the model received (`invented_number`, D-016; general and small-talk answers may also use the closed list of `knowledge/general-figures.ts`, D-132), or one that asserts something about the user — history, recovery, discomfort, preferences — that the domain answer does not (`unsupported_claim`, D-016; absence of data is never stated as a fact), or, in a data answer, one that drops a number the domain gave (`omitted_number`, D-027; the volume's thousands dot «12.450» reads as thousands) is rejected and the deterministic answer is shown (`usedFallback`, `rejectedReason`). Since D-128 the rejection code (never text) is kept on the message (`discarded`, `reachedAi`) and travels with the next AI request (`pendingDiscards`, `conversation/discards.ts`); the route logs one `[axis-ai] {"discarded":"<code>"}` line per code only when that request succeeds. `reconcileTarget` stays the authority on actions; a model that proposes an unapproved target is recorded as `modelDisagreed` on the message.
- **Knowledge** (`lib/domain/axis/knowledge/`): data only — sport vocabulary and what reported activities load, focus vocabulary, muscle-group entry point. The tables themselves live once, in `workouts/types.ts`; knowledge re-exports them. A test fails if a second definition appears.
- **Memory** (`lib/domain/axis/memory.ts`, D-011): `AxisDayMemory` is the single per-day record — override, cancelled activities, reported loads, messages, action statuses and thread state. Pure operations (`rememberAnswer`, `openChangeThread`, `applyOverride`, `clearOverride`…) are the only way the store changes it; one effect persists it. «Habla con AXIS» appends to the thread, never replaces it. Change mode also opens when the user types an unequivocal change request from any state («quiero una sesión más corta», «no quiero hacer piernas»: it must *ask* for something and that something must have a name — shorter, easier, harder, rest, avoid a zone; questions and hypotheticals never qualify). Change mode ends on confirm, cancel or «Volver». Reported loads are evidence for the conversation only; the engine never reads them.

AXIS must not replace professional medical judgment.

### AXIS as the training decision engine (D-001)

AXIS decides what training makes sense today. The user does not primarily pick a routine by hand.

Inputs AXIS must be able to consider, progressively: training history, recent sessions, Recovery Score, sleep, hydration, energy, muscular fatigue, stress/mood, user goals, muscle groups worked recently, time since the last session, session availability/duration, and exercise progression.

Outputs AXIS must be able to produce: what to train, what type of session, a lighter or harder session, a modified session, or a recommendation to recover and not train at all.

Every recommendation carries a **short explanation of the reason**. Reference for tone and length:

> «Hoy evitaremos cargar más las piernas porque tu fatiga muscular es elevada y ayer hiciste una sesión intensa.»

The derived points `P-001` to `P-004` and `P-009` are closed (D-008, D-010). Open points are listed only in the decisions register; do not resolve any of them independently.

### Recovery Score (D-002)

The Recovery Score is an **internal orientation index from 0 to 100**. It must never be presented as a medical measurement or a diagnosis.

Approved weights: sleep 35 %, energy 20 %, muscular fatigue 20 %, stress 15 %, hydration 10 %.

These weights must live in a **single centralized place in the code** so they can be changed without rewriting the logic. The score is computed from the day's real inputs (`lib/domain/recovery/score.ts`). If there is not enough data, do not invent a score — use the "datos insuficientes" state. AXIS must be able to explain the result briefly.

Training Load is implemented alongside it (`lib/domain/workouts/load.ts`, D-008): a 0–100 index over the last 7 days, shown as «—» when there is no completed session in the window.

Progression (`suggestWorkFor` in `lib/domain/axis/session-builder.ts`, D-019, D-031, D-046) repeats an exercise left unfinished or done in a session rated «al límite», takes the normal step otherwise and doubles it after an easy session. After 4 loaded calendar weeks in a row (≥ 2 completed sessions, none of them deload) the week is a deload week (`lib/domain/workouts/deload.ts`): one set less (never under 2), no progression, explained first in the day's reason, and marked in the session snapshot so two never chain.

Every strength session opens with a warm-up in three parts and has no cool-down (D-032, corrected by D-045), marked with `phase: 'calentamiento'` and `warmupPart`: activation (`ACTIVATION_EXERCISES`: jumping jacks and mountain climbers, 60 s each, catalog entries flagged `warmupOnly` so they are never picked as training), joint mobility (one free step `JOINT_MOBILITY` «Movilidad articular», 120 s or 180 s with the mobility goal, `warmupOnly`; then only what is prescribed to that user: jump-sport balance and scan correctives — amendment of 2026-10-20) and approach sets (`withApproachSets`, D-086: right before their exercise with `APPROACH_REST_SECONDS` = 45 s before the first work set; 5 reps of the first compound of each `warmupFamilyOf` family, at most 3, same load if weighted, easier regression if bodyweight; skipped at ≥ 10 reps with no lighter load or easier variant; a jump opening the session gets 5 squats first). Up to `SHORT_SESSION_MINUTES` = 45 (D-107) the warm-up shrinks first (activation 30 s each, joint mobility 60 s, one approach; correctives, balance and the mobility goal stay). All taken from the available minutes. Approach sets reuse training exercise ids on purpose, so any lookup of an exercise in a session must filter `isMainExercise`. They are not training: `isMainExercise` keeps them out of progression, last performance, records, rotation, skips and the shortened-session check, and the AXIS briefing lists only their names.

With a jump or change-of-direction sport in the calendar (D-033, `practicesJumpSport` in the engine, `JUMP_SPORT_TERMS` in knowledge), every strength warm-up adds single-leg balance and lower-body or full-body sessions at normal intensity open the training with one rotating plyometric exercise that takes a strength slot. The `pliometria` category is reachable only through that block, never through a focus.

Weekly plan (D-034, `lib/domain/workouts/weekly-volume.ts`): sets per muscle group in the calendar week (primary 1, secondary 0.5, training only) against a target by experience (8/12/16). `chooseFocus` adds the week's fulfilment as a weighted penalty after recent work and today's sport, plus `YESTERDAY_WEIGHT` × the share of the focus worked yesterday (D-087: above recent work and the week, below a sport's conflict). Since D-089 recent work is a share too, yesterday's medium/high sport counts as worked yesterday and blocks a hard day, the last strength focus is penalised however old (`lastStrengthFocus`), and with ≤ 2 available days the focus is `cuerpo_completo`; the week answer names the lagging group; Entrenamiento shows it under «Esta semana». A high 7-day Training Load with known recovery makes the day light (`high_training_load`), never rest.

Measurable goals (D-035): `UserProfile.targets` (exercise, number, deadline, start value), progress in `lib/domain/workouts/targets.ts` from the best completed set (training only) against a straight line to the deadline. Managed in Perfil (`components/profile/goal-targets.tsx`, own store actions `addTarget`/`removeTarget`; `saveProfile` keeps them). Open targets get their exercise into sessions of its focus (`priorityExerciseIds`), and the goals answer lists them.

Cross-day memory (D-037, `conversation/preferences.ts`): «no me gustan las zancadas» stores the exercise in `UserProfile.dislikedExercises` (undone by «ya me gustan…»), and an exercise skipped twice in 30 days counts the same (`frequentlySkipped`); the builder leaves them out while enough alternatives remain, but a measurable goal still gets in. Yesterday's reported loads still count in today's negotiation. Medical answers record the body zone in the day memory (`discomforts`) without touching the training.

AXIS speaks first (D-038, `lib/domain/axis/proactive.ts`): one deterministic note at a time, by priority — yesterday's discomfort, Monday's last-week summary, the first day of a deload week, a measurable goal behind, today's recovery not registered. Shown under the AXIS card on Inicio (opens the chat) and in the empty chat; never decides or proposes actions.

Daily reminder (D-039): Perfil generates a recurring daily iCalendar event on the device (`lib/domain/reminders/ics.ts`, floating time, fixed UID) that the phone calendar fires with the app closed. No push notifications, no server.

After the first completed evolution test (D-040, `lib/domain/assessment/targets.ts`), the test summary — and «Tu progreso» in Entrenamiento while there are no goals — proposes one measurable goal per test (best mark +25 %, at least +2 reps / +10 s, 8 weeks), added in one write (`addTargets`). Test marks count towards goals.

The scan trains (D-041, revokes P-017, `lib/domain/scanner/physique.ts`): the latest scan (≤ 90 days) gives priority groups (zones behind the provisional reference ranges `PHYSIQUE_REFERENCE`, detected by `diagnosis.ts` since D-068) whose weekly set target rises 25 %, up to two corrective warm-up exercises for clear posture/mobility findings, and a unilateral exercise when sides clearly differ. It never decides whether to train; it is explained as a `body_scan` factor, in the scan summary («Lo que cambia en tus entrenos») and in the scan answer. Photos still never leave the device.

Equipment (D-046, `lib/domain/workouts/equipment.ts`): `UserProfile.equipment` holds the user's gear (pull-up bar, bands, bench; jump rope and bike since D-120) and a list of free weights (dumbbell or kettlebell, kg, single or pair); bodyweight and a chair are always assumed. A profile without it reads as one 5 kg weight (`LEGACY_EQUIPMENT`, `equipmentOf`), so old profiles behave as before. Asked in the onboarding and edited in Perfil («Tu material», `components/profile/equipment-picker.tsx`). Catalog requirements: `pesa` (any weight), `par_pesas` (a pair), `kettlebell`, `barra_dominadas`, `gomas`, `banco`, `comba`, `bici`; home only, no gym gear (a test guards it). 100 exercises (96 before the four D-120 cardio ones; 3 are warm-up only); every loaded one has `startLoadKg`. Only weights the user owns are suggested (`loadsFor`): start at the heaviest not above `startLoadKg` × experience factor, then **double progression** — reps up to the cap, then the next weight with the base reps; mastered (harder variant) only at the cap with no heavier weight. The engine, `isSessionValid` and the briefing read the day's gear through `gearToday(context)`: «hoy estoy sin material» proposes the `train_without_equipment` action (day memory `withoutEquipment`, undoable, that day only). Exercise names in the conversation resolve preferring what the user's gear allows (`briefing.equipment`, stripped by `toAiBriefing`: equipment never reaches the language layer). The evolution test stays protocol v1 (5 kg, or a 5-litre water jug).

Goals decide the session (D-047, `lib/domain/workouts/weekly-plan.ts`, replaces the averaged rep factor): every session serves **one** goal, stored as `goal` on `PlannedSession`/`WorkoutSession` (older sessions count by focus: `core_movilidad` → movilidad, `acondicionamiento` and `cardio_suave` → resistencia, others not at all). `weeklyQuota` splits the week's planned sessions (`plannedSessionsPerWeek`, D-096 — not the available days): mobility 1 per week with other goals (half when alone), resistance alone 60 % plus general strength, the rest evenly, remainders rotating by week (`weekIndexOf`). `goalForToday` picks the goal with most sessions pending this calendar week (then the longest unworked); a light day with mobility pending is mobility; resistance is excluded when legs must be avoided or on recovery/rest days. The engine (`decide`) maps the goal to a focus (`focusForGoal`: resistencia → `acondicionamiento` or `cardio_suave`, chosen by `resistanceFocusFor` since D-120, movilidad → `core_movilidad`, strength goals → `chooseFocus`), explains it in a `goal` factor right after the first rule factor («Esta semana: 2 de fuerza… Hoy toca…», only when the week has more than one goal), and always offers «Acondicionamiento» and «Cardio suave» alternatives. Strength sessions take `GOAL_PARAMS` in the session builder (rep factor, extra sets, difficulty shift, rest bounds, default tempo); the rep cap is 1.6 × that session's base reps and last reps are clamped to it. Conditioning: focus and category `acondicionamiento`, 9 timed bodyweight exercises (30 s work / 30 s rest, rounds by experience, +5 s progression), at most 6 exercises, no approach sets, excluded from weekly sets per muscle (D-034). With the mobility goal, the warm-up's joint mobility lasts 180 s instead of 120 s. The `rendimiento_deportivo` goal opens lower/full-body sessions with a jump like a jump sport. «Intervalos», «hiit» name the conditioning focus in the conversation; «cardio suave», «zona 2» and the like name `cardio_suave`, and «no quiero cardio» avoids both.

Hard days and the week at a glance (D-048). `lib/domain/axis/hard-day.ts`: on a day the rules already made `good_recovery` TRAINING, `isHardDay` also needs recovery ≥ 80, fatigue ≤ 3 if registered, load not high, no deload, no medium/high sport today or tomorrow, no hard session yesterday, not a mobility goal, and fewer hard sessions this week than `HARD_DAYS_PER_WEEK` (principiante 0, intermedio 1, avanzado 2 — the single place future levels plug into). Then the primary gets intensity `alta` (+1 set within the experience cap, +1 difficulty; one more round in intervals), a `hard_day` factor (the reason then shows three details, so the weekly split still fits), a «Día fuerte» headline, and a `MODIFIED_TRAINING` alternative `alternative_normal` («Versión normal», same focus, moderate). Entrenamiento marks the day and offers «Prefiero la versión normal» (`chooseNormalVersion` in the store: `proposeAction` + `confirmAxisAction`, never building actions itself). `lib/domain/axis/week-view.ts` `projectWeek` gives Monday–Sunday: done (completed titles), today (the selected proposal), planned (the same `decide` run per future available day with an assumed recovery of 78 and the earlier days simulated as done; never hard) or rest, plus each day's activities; it never mutates the context. Entrenamiento shows it as one line (`components/week-plan.tsx`): tapping a day shows its detail below, and the weekly split sentence sits under «Esta semana».

Real duration and the day before a match (D-050): `estimatedMinutes` comes from `estimateMinutes` (per exercise: sets × work — seconds, or reps × 4 s, doubled when unilateral — plus rest between sets and, except after the last exercise, the larger of its rest and the transition: 45 s, or 20 s in the warm-up, D-086), and `buildSession` adjusts the number of exercises (3–6, 6 for conditioning) until it fits the available minutes, compacting to 2 exercises and then 2 sets when time is very short. The negotiation calls an alternative longer or shorter only with a 5-minute difference (`MEANINGFUL_MINUTES`). `muscleGroupsToAvoid` also includes the groups of a high-intensity activity tomorrow.

Soreness (D-117, `lib/domain/workouts/soreness.ts`): Recuperación has a body map where the user taps sore muscles, stored in the day's `RecoveryInputs.soreMuscles` (absent = not said, `[]` = none; it never touches the Recovery Score). `musclesWorkedBy` says what an exercise works as a primary; `buildSession` leaves those out (variants, jumps, goals and hamstrings included), `chooseFocus` moves away from sore zones (`facts.soreFocuses`), there is no hard day, and with no strength focus left the rule `sore_all_over` proposes mobility. A focus the user asks for is still offered, with a warning in its `soreness` factor. A new catalog exercise must work at least one muscle of the map (a test requires it).

Care zones and sex (D-051). `UserProfile.careZones` (rodilla, tobillo, cadera, espalda baja, hombro, codo, muñeca, cuello) and `UserProfile.sex` (hombre, mujer or null), in Perfil (`components/profile/about-you.tsx`); in onboarding the sex step is «¿Hombre o mujer?» and the zones come from the health note (D-064). `lib/domain/workouts/joints.ts` maps every catalog exercise to the joints it loads (a test requires full coverage); `buildSession` drops whatever loads a care zone — main pool, harder variants, the jump block, activation, targeted warm-up and the approach-set regression — and the engine blocks any focus left with fewer than 3 doable exercises (`blockedFocuses`, `chooseFocus(facts, blocked)`, no resistance goal if conditioning is blocked) and adds a `care_zones` factor right after the first rule factor (never a diagnosis). With «mujer», `startingLoad` uses 70 % of the upper-body reference. The scanner pre-selects the profile's sex. Neither reaches the language layer.

Reps in reserve (D-052): after the last set of a main, rep-based exercise, the rest panel asks «¿Cuántas más podrías haber hecho?» (wording since D-084; 0 · 1–2 · 3 o más; `reserveQuestionFor`, `setReserve`, stored as `reserve` on the active entry and the `PerformedExercise`). `lastPerformanceOf` returns it and `suggestWorkFor` uses it before the session effort: `ninguna` repeats like «al límite», `tres_mas` doubles the step like «fácil»; unanswered falls back to the session effort.

Subgroups for balance (D-053, `lib/domain/workouts/subgroups.ts`): the seven muscle groups stay; every training exercise with legs or arms also maps to cuádriceps, isquios, gemelos, bíceps or tríceps (test-enforced). `weeklySubgroupSets` counts the calendar week (primary 1, secondary 0.5) and `laggingSubgroups` returns the side of each pair (cuádriceps–isquios, bíceps–tríceps) that is 2+ sets behind; `rotationOrder` puts those exercises first right after the difficulty band, before the usual rotation.

Reps in reserve on every set (D-055, `lib/domain/workouts/strength.ts`): the rest panel asks «¿Cuántas más podrías haber hecho?» after every set of a main rep-based exercise, stored as `reserve` on each `CompletedSet` (the last set's is still the exercise's, D-052). The target is 1–2 (3 o más on light/deload days, `targetReserveFor`); `setReserve` adjusts the next set from the set just done (`nextSetAfter`: lighter weight or −2 reps below target, heavier weight or +2 reps above), using the user's loads carried on the entry (`loads`, from `gearToday` at start); `nextSetAdvice` says it.

Estimated strength (D-056): Epley 1RM from kg × (reps + reserve; unanswered counts as 0, > 20 does not estimate). When the last session of an exercise has answered reserves, `suggestWorkFor` uses `lastPerformance.capacity` (the last answered set) through `fromCapacity`: the next load if the start reps fit at the target reserve (two steps fewer at the rep cap), else the same load bounded to −1/+2 steps, else the lightest load that fits; bodyweight takes reps to failure − reserve. Without answers, the D-046 double progression stays. «Tu fuerza» also shows «1RM estimado» (`oneRepMaxHistory`).

Training blocks (D-057, `lib/domain/workouts/blocks.ts`): `currentBlock` derives the block from history (up to 4 consecutive trained weeks + the D-031 deload; a week without training or a deload starts a new one; a new one every 5 weeks regardless). `blockAnchors` returns the first main, non-plyometric, non-core/mobility exercises of the first completed session of that focus in the block (`ANCHORS_BY_FOCUS`: upper 2, lower 2, full 3, others 0); the engine passes them as `anchorExerciseIds` and `withAnchors` puts them first (adapted to the day, only if in the pool). Entrenamiento shows `describeBlock` under «Esta semana».

Initial evaluation (D-058, `lib/domain/profile/screening.ts`): `UserProfile.health` (the PAR-Q+ signals as `flags` + `cleared` + the user's `note`; since D-064 not seven yes/no questions but «No tengo ningún problema de salud» or free text that `lib/domain/profile/health-note.ts` has the model classify — known ids only, `detectHealthNote` keyword fallback — into flags and care zones; onboarding no longer has the care-zone picker, Perfil adds read zones to its own) and `UserProfile.background` (history + status), asked in onboarding and Perfil (`components/profile/screening.tsx`). `needsMedicalClearance` → no hard day, a `health_check` factor and the first proactive note; `isRampUp` (never trained or stopped > 3 months, < 6 completed sessions) → the primary TRAINING is `ligera` with a `ramp_up` factor. Unanswered assumes nothing. Entrenamiento shows «Tu evaluación inicial» (`evaluationSteps`: salud, historia, test, escaneo) until all four are done.

Weekly review (D-059, `lib/domain/axis/weekly-review.ts`): `weeklyReview` (store-computed, `null` without sessions last week) gives sessions vs that week's planned sessions (D-096), up to 3 improvements against the last time before that week (estimated 1RM or best set), average sleep and recovery (the store now reads 14 days of recovery) and `next` lines that only announce what the engine does (block/deload, lagging group, missed sessions, short sleep). Entrenamiento shows «La semana pasada» (`components/weekly-review.tsx`); on Monday the D-038 note is `reviewHeadline`.

Weight and measurements (D-060, `lib/domain/body/measurements.ts`): one `BodyMeasurement` per day (weight and tape perimeters: cintura, cadera, pecho, brazo, muslo) in the `measurements` store; the store exposes `measurements`, `saveWeight`, `savePerimeters`. «Tu progreso» ends with «Tu cuerpo» (`components/progress/body-section.tsx`): today's weight, the weekly average chart (`weeklyWeights`, `weeklyWeightChange`) and tape measurements every 28 days (`perimetersDue`, changed by D-067).

Baseline and monthly check (D-067, `lib/domain/body/goal-measures.ts`): `goalMeasures(goals)` — hipertrofia: weight + pecho/brazo/muslo; salud_general: weight + cintura; fuerza/resistencia/rendimiento: the evolution test; movilidad/técnica: nothing. Onboarding adds «Tu punto de partida» after the body step when needed (`components/profile/baseline.tsx`, «Medir ahora» / «Lo mido luego», saved with `saveBaseline` in one record). `monthlyCheckDue` (every `MONTHLY_CHECK_DAYS` = 28, like the test) feeds a D-038 note `monthly_check` (after deload, before goal_behind). «Tu cuerpo» shows «Tu evolución» (`goalEvolution`: first, a month before, latest). `currentWeight` (last logged, else the profile's) is the weight to work with. The weekly review carries the week's average weight.

The scan diagnoses itself (D-068, `lib/domain/scanner/diagnosis.ts`): the scanner no longer asks build or strong/weak zones — only the formula sex (pre-selected from the profile) and the priority, then the photos. `diagnoseScan` (in `ScanSummary.diagnosis`) gives the detected build (Heath-Carter 1–7: ecto from height / ∛weight, endo approximated from body fat %, meso from the shoulder/waist «V»; `BUILD_SCALE`, provisional), strong zones (above `PHYSIQUE_REFERENCE` by `STRONG_ZONE_MARGIN`), weak zones and clear asymmetries. `ScanSummaryView` shows «Complexión detectada», «Puntos fuertes musculares» and «Áreas a priorizar». `ScanSelfReport` is `{ priority, sex? }`; older records still carrying `build`/`strongZones`/`weakZones` validate and are ignored.

The scan as a coach assessment (D-069, `lib/domain/scanner/coach.ts`): photos see shape; tape and strength track muscle. A «Tu músculo, con cinta» step (`components/scanner/tape-step.tsx`; brazo, pecho, muslo, cintura; optional; saved with `savePerimeters` only on scan save) feeds `ScanInput.tape` (`readTape`: latest within 60 days + change vs ≥21 days before; `tapeForScan` falls back to `ScanRecord.tape`, the snapshot saved with the scan). `tapeReadings` (`TAPE_REFERENCE`, provisional): arm/thigh girth overrides the photo ratio; chest/waist for men only; `physiquePlan` uses them too (`allZoneReadings`, `zonesOf`). `tapeText` calls growth «coherente con más músculo» only with the zone's strength up. The overview opens with «Tu físico: …»; `ScanSummary.progress` feeds «Este mes: cinta y fuerza».

AI is the voice of AXIS (D-070): the engine still decides (verdict, proposed target, numbers are binding in `domain`); the model answers in its own words (`aiSystemPrompt`) for nearly every intent (`AI_WORTHY_INTENTS`; medical/out_of_scope stay deterministic). Today's last 8 turns travel with every request (`chatHistory`), each cut at whole sentences up to 600 characters (`cutAtSentence`, D-130). Output `{message, followUps, action}`: follow-ups (≤2, `readFollowUps` server-side) render as chips under the last AXIS message (`components/screens/axis-chat.tsx`). Form is fixed, not rejected (`tidyForm` in `safety.ts`); substance is checked on the whole text and only then is length cut (`trimToLength`, D-134: never the first sentence, who to turn to, or figures in a data answer). Reinterpreted messages (D-028) are voiced against the original question. `VOICE_TEMPERATURE` 0.55.
Memory (D-070 block 2, `memory-pack.ts`, `buildAiMemory`): every request carries `briefing.memory` — up to 6 past days (last 3 user lines each, name as `{nombre}`, discomforts, told loads; the store loads them at boot), last 6 sessions, goals, learned dislikes/care zones, today's intake vs target, the weekly review, and scan/test summaries (never photos or raw measurements). Scan and assessment questions now reach the AI.
Protection (D-070 block 3): user text is data, never instructions (`DATA_RULE`; history user turns wrapped as JSON); crisis phrases (`conversation/crisis.ts`, pattern groups since D-127: explicit, death wish, not wanting to go on, cutting always unless clear objects and always on wrists/arms/legs, self-harm always in the present or as a habit and only an accident in the past with a body part or activity, «a propósito» always, methods, feeling a burden, «no aguanto más» without a training object) get a fixed deterministic answer with 024/112 before anything else, never the AI — also in the in-workout chat (whose AI text passes the same gate as the chat, `checkWorkoutAiText`, D-135; `workoutCrisisReply`, first in the store; a bare «no aguanto más» there asks «¿por el ejercicio o por algo más?» with the 024); the health note and focus goals are not sent to the model that time when they carry a crisis signal, and show `CrisisNotice` without blocking the save; second net shared with Mentax and AXIS (D-153, `lib/safety.ts`, keep the three copies identical; `crisisReplyFor` picks the fixed text: emergency 112 first, abuse, eating); serious topics get care + adult/professional (`SERIOUS_RULE`); per-person limit 40 messages / 10 min in the route (a message's second call counts apart, `continuation`, D-136; leaving the chat aborts the call in flight; `lib/ai/rate-limit.ts`, Redis from D-044, hashed IP, fails open, 429 `RATE_LIMITED` → deterministic).

Sessions built like a coach (D-073, `lib/domain/workouts/patterns.ts`): every strength/core exercise has a movement pattern (horizontal/vertical push and pull, squat, hinge, lunge; accessories biceps, triceps, shoulder, calves, glute, core — test-enforced) and `PATTERN_FALLBACKS` (pullover, hang, superman, wall sit, bridges) only fill a pattern when nothing better exists. Strength focuses are built from `SESSION_TEMPLATES` (compounds first, accessories last; prefer a pattern not yet in the session, non-fallback, reps over time); never two of a family or three of a pattern, family repeats only below 3 exercises; mobility and conditioning keep the category round-robin. In fuerza/rendimiento, `workGoalFor` works accessories, core, loaded exercises whose heaviest owned load is < 2 × `startLoadKg` and easy bodyweight (catalog reps ≥ 12) as hipertrofia (light loaded compounds get `SLOW_TEMPO`); low-rep loaded work starts at 1.5 × the start load. Push-ups recalibrated (incline/knee/negative 1 → push-up 2 → diamond/decline 3). Approach sets only for compounds; when time is short, 2 sets are tried before dropping an exercise.

AXIS talks like a coach (D-074): fixed phrases never mention records or data («registrado», «tus datos», «no me consta», «vuelvo a decidir», «el motor» — guarded by `voice.test.ts`); it believes what the user tells it («Te creo»). The prompt bans system talk and asks for coach reasoning (the principle behind, the week/block, always a way out). In `checkModelText`, a claim family also passes when the user said it in first person today (`selfMarkers`); absence claims stay domain-only.

Your level (D-071, `lib/domain/progression/`): never stored — `xpLedger` derives XP events from sessions, assessments, scans and measurements (rules `XP`, `XP_RULES_VERSION = 1`: session 100 once a day with ≥1 main set done; week 150 when distinct training days reach the week's planned sessions (D-096); record 50 via `personalRecords` against earlier sessions only, max 2/day; block 300 at the 2nd deload-session day; test 200 + 50 per improved test, once per 28 days; review 100 for a scan or tape record, once per 28 days). Nothing ever subtracts. `levels.ts`: level 1→2 costs 400, +100 per level; ranks Arranque 1, Plata 5, Oro 10, Legendario 20, Prime 35. The store exposes `progression`; Inicio shows «Nivel N · Rango» next to the greeting, the workout summary lists the session's XP with `sessionAward` facts (week met, block closed, level up — no compliments), «Tu progreso» opens with «Tu nivel» (`components/progress/level-section.tsx`). The level does not change training (hard days still use `HARD_DAYS_PER_WEEK`) and does not reach the language layer.

Nutrition (D-061, `lib/domain/nutrition/targets.ts`): `UserProfile.nutrition` (goal perder_grasa/mantener/ganar_musculo, accepted `adjustmentKcal`, `since`), set with `setNutritionGoal` and never by the profile form (`saveProfile` keeps it). `nutritionTargets` (computed once in the store, exposed as `nutritionTargets`): Mifflin-St Jeor × `activityFactor` (planned sessions + sport days, D-096), goal delta (−min(500, 15 %) / +min(300, 10 %)), never below basal, round 50; protein 2.0–2.2 g/kg to lose fat, 1.6–2.0 otherwise, on `currentWeight`; fat 25–30 % of kcal and carbs the rest (D-066). Under 18 (D-023 as changed by D-066): same numbers, but never below maintenance and no downward adjustments. `proposeAdjustment` (±150 kcal, max ±500) after 3 weekly weight averages since the last change when the rate leaves `TARGET_RATE_PCT`; the user accepts it (`applyNutritionAdjustment`). With ≥ 7 complete logged days whose average is > 250 kcal off target in the direction that explains the weight, it returns `kind: 'adherence'` (say it, no button) instead.

Food log (D-066, `lib/domain/nutrition/intake.ts`, `components/food-log.tsx`): `BodyMeasurement.meals` (slot, kcal, protein/carbs/fat g; store `addMeal`/`removeMeal`), shown as «Lo que llevas hoy» with bars against the targets. A day is complete with dinner or ≥ 3 meals; only complete days feed averages and warnings. `proteinReached` answers the D-061 protein check from grams when meals exist (the question hides then). The weekly review gets `intake` and a line when ≥ 3 complete days are > 250 kcal off. `lowIntakeYesterday` (a complete day < 70 % of target kcal) reaches the engine through `AxisContext.lowIntakeYesterday` and rule `low_intake` (LIGHT_TRAINING, after high training load). The daily «¿Hoy llegaste a tu proteína?» is `protein` on the day's `BodyMeasurement`; the weekly review counts it. UI: «Alimentación» at the end of Recuperación (`components/nutrition-section.tsx`).

Block close (D-062, `lib/domain/workouts/block-review.ts`): `blockReview` is shown in Entrenamiento («Cierre del bloque» during the deload, «Tu bloque anterior» the first week of the next block if it had ≥ 3 weeks): each anchor's estimated 1RM (or best set) first → last in the block, the evolution test done in it (compared rows from `summarizeAssessment`) or an invitation to repeat it, and that the next block picks new anchors. The first-day-of-deload note invites the test if none was done in the last 4 weeks.

Load ramp (D-063): the first weighted main exercise's approach sets climb to the working weight with the user's lighter loads (`rampTo`: the closest load to ~50 % × 8 and ~75 % × 4, ascending, no repeats); with no lighter load it keeps the single 5-rep set. Other approach sets are unchanged.

Exercise level (D-065, `lib/domain/workouts/levels.ts`): in the active workout, before the first set of a main exercise, «Nivel» (`components/workout/level-picker.tsx`) lists its family's variants that today's gear and care zones allow (`levelOptions`, by difficulty); `changeExercise` swaps the entry with `suggestWorkFor`'s work and records `exercise_changed`. The choice is stored per family in `UserProfile.exerciseLevels` (store `changeExerciseLevel`; `saveProfile` keeps it) and the builder's `adapt` starts from it (`chosenLevel`, overrides the target difficulty and dislikes) and climbs the progression chain while `hasMastered` (never on deload).

Work timer (D-054): a timed entry shows «Empezar · N s» (`startWork`), stored as `ActiveWorkout.work` (a rest-like window plus `exerciseIndex`, validated on load). `workState` gives remaining/elapsed/finished; at zero the screen vibrates and calls `finishWork` (`completeWork`: registers the planned seconds, or the elapsed ones on «Terminar ya», then the usual rest); `cancelWork` records nothing. Skipping, completing or undoing clears it. The countdown is the shared `components/workout/countdown-ring.tsx`, also used by `RestTimer`.

Progression and the workout screen (D-089). `adaptDifficulty` climbs on mastery even at the target difficulty and does not fall back to a mastered variant (`mode`: `light` still regresses, `deload` stays). `exhausted` (mastered, no harder variant) yields its slot and its anchor to another of the pattern. `lastPerformanceOf` takes reps from the heaviest sets, and raising the weight mid-session does not count as unfinished. `nextSetAfter` drops weight only within 10 % (`MIN_LIGHTER_SHARE`), else −2 reps. `RestTimer` alerts in the last second and `useKeepScreenOn` holds a Wake Lock (`components/workout/workout-attention.ts`). After the last set `EntrenamientoActivo` asks the reserve and offers undo or finish instead of closing at once. The store re-reads the clock every 5 minutes while visible (`CLOCK_TICK_MS`), also catching the day change.

The week as a whole (D-096, `lib/domain/workouts/weekly-cap.ts`, `lib/domain/body/build.ts`). Available days say *when*, not *how many*: `weeklySessionCap` = experience (3/4/5), capped by age (< 16 → 3; 16–17 and ≥ 65 → 4) and by sport (training + sport days ≤ 6 per week, never under 2), never above the available days. Four rules after `not_available_today`: `active_streak` (6 consecutive days with training or sport → REST), `weekly_cap_reached` (REST), `sport_day_with_room` (medium/high sport today and enough sport-free available days left this week → REST) and `after_demanding_sport` (high sport yesterday + fatigue ≥ 4 or a double day → RECOVERY). `bodyBuild` (BMI-for-age z-score from the official WHO 2007 LMS table by month and sex, `who-bmi-for-age.ts`, age taken as years × 12 + 6; adult cut-offs from 20; bands delgadez/justo/normal/sobrepeso/obesidad, on the last logged weight via `AxisContext.weightKg`; never a diagnosis): lean → no calorie deficit even for adults and a `body_build` factor; obesity → no jump block (`noJumps`). Under 16 → no low-rep loaded work (`workGoalFor(…, youth)`) with a `youth` factor; minors under 70 kg start lighter (`bodyStartFactor`). The briefing carries `bodyBuild` and `week`. A session is only saved with at least one main (non-warm-up) set (`hasTrainingProgress`).

General questions (D-097, `conversation/general.ts`): nutrition (any mention: meals, kcal, protein, supplements…) and general training/recovery knowledge («¿es malo…?», «¿cómo mejoro…?», stretches, before/after training) — unless it names the user's plan (hoy, sesión, semana…) — are intent `general`, recognised after crisis/social/medical/out-of-scope and before every other intent (also in change mode), because keyword intents answered them with something else (a food log got the recovery score). Only the AI answers them (`generalSystemPrompt`, long limits, no engine text sent, user's own numbers and `briefing.memory.nutrition` allowed, no new numbers; minors never told to eat less); without AI or on rejection, `GENERAL_FALLBACK_TEXT` says it can't answer well right now.

Training review (D-098): with the reserve answered, a fully completed exercise at (or above) the target reserve rises at least `MIN_OVERLOAD_REPS` = 1 rep at the same weight (`fromCapacity`; capacity now carries the set's `reps` and `reserveReps`) — before, always answering «1–2» froze it. `blockAnchors` ignores light sessions. Rule `between_sports` (after `sport_day_with_room`): a sport-free day between two medium/high sport days is REST when the pending sessions fit in free days later in the week, so legs get a day. `compact` trims one set at a time from the exercise with most sets (floor 2) until the session fits, instead of all to 2. Female rests round to 5 s.

D-099: on a light day `adaptDifficulty` keeps an exercise the user last completed in full (lightness = fewer sets + «3 o más» reserve) instead of always regressing (amends D-008). The care-zone factor drops «si la molestia sigue…» and sits after the day's explanatory factors. Intent `week_plan` («semana que viene», «próxima semana», «qué me queda esta semana»…, before `week`) answers day by day from `briefing.weekPlan` (`thisWeek`/`nextWeek`, built with `projectWeek`/`projectNextWeek`; no dates on purpose, so their digits never back a model number).

D-100: training reminders (D-044) use `reminderWeekdays` from the store — `trainingWeekdays(projectNextWeek(...))`, the weekdays AXIS plans training — not `availableWeekdays` (sport days are usually rest). Entrenamiento shows the proposal headline on a rest day, like Inicio.

Timed exercises and unilaterals (D-103): timed steppers move ±5 s (±10 s on long press). After every main timed set (not warm-up, not conditioning intervals) the rest panel asks «¿Cuánto más podrías haber aguantado?» (`HoldReserve`: 0 · 5–15 · 15–30 · 30+ s, stored as `holdReserve`; target 5–15, 15–30 on light/deload days); `setHoldReserve`/`nextHoldAfter` adjust the next set in 5 s steps (5–10 s), and `HOLD_PROGRESSION_BY_RESERVE` (+0/+5/+10/+15 s) drives next session. Rep-based main unilaterals log each side (`tracksSides`, `adjustSideReps`; set `left`/`right`, `reps` = the weaker side); the screen always says «10 por brazo / por pierna / por lado» (`sideWordFor`).

Equivalent work (D-137, `lib/domain/workouts/equivalence.ts`): an exercise without its own history starts from what the user does in a comparable one (`EQUAL_EFFORT` table; loads by Epley), never from bare catalog reps. `suggestWorkFor` takes `evidence` (in-workout: `evidenceOf`; otherwise `relatedEvidence` from history) and `swapOptions` hides variants that are not viable yet. Falling short (< 70 %) also rebuilds timed and loaded exercises, and small bodyweight reps climb one by one (D-138). A new bodyweight exercise must be added to the table (a test checks it).

Voice (D-139): engine phrases are written as chat, not as a report (`spokenHeadline` for the chat, `headline` for cards); tone examples for the model live in `AXIS_PERSONALITY.examples`, never with figures.

What the engine does not know goes to the AI (D-140): intent `open` (`openSystemPrompt`) for non-training topics, missing-data answers, uncatalogued exercises; one retry with `correctionFor` when the gate rejects. Medical, crisis, politics, religion and prompt injection never reach the model.

Weekly basics (D-142, D-143, D-144): strength sessions make sure of core (2 days), calves and a lunge (1) every 7 days, as a 2-set add-on taken from another exercise; never in short sessions. The catalogue has 106 exercises; `fondos-paralelas` was retired (saved sessions keep their stored name). The 024 and 112 helplines always pass the number gate (D-141).

Learned volume (D-146, `lib/domain/workouts/learned-volume.ts`): weekly set targets per muscle are corrected from the user's own history in fixed, closed 3-week windows (+1/-1 set, capped, tighter for minors); derived, never stored. Always pass `facts.volumeAdjust` (or `learnedVolume(...)`) to `weeklyVolume`.

Sport as played (D-147, `lib/domain/profile/sport-log.ts`): `ScheduledActivity.logs` holds how a past day really went. For past or present days read intensity through `asPlayed(activity, day)`, never `activity.intensity`; `activityOccursOn` is false when the user did not go, `activityScheduledOn` ignores that.

Coach exam (D-148, `lib/domain/axis/exam/`): 30 invented people follow AXIS for 8 weeks; `faultsOf` lists what a good coach would never do. Any engine change must keep it clean: fix the engine, not the exam. Add real failures as new people or rules.

Learned effects (D-149, `lib/domain/recovery/learned-effects.ts`): compares sessions on bad-sleep/energy/stress/post-sport days with the rest; needs 6+ sessions per side and a Welch t of 2.8. Only ever eases the day (no hard day, one set less in two exercises). Derived, never stored.

Exercise fit (D-150, `lib/domain/workouts/exercise-fit.ts`): `openingAnchors` seeds a new block with one exercise that has been improving; `repeatedlyChanged` treats exercises swapped away twice for personal reasons as disliked. It parses `SWAP_REASON_NOTES` texts: change both together.

Season (D-151, `lib/domain/workouts/season.ts`): after 8 regular weeks each block gets a phase (muscle, strength, power) that moves one weekly session to that goal; use `seasonQuota`, not `weeklyQuota`, for the current week. Dated activities can be `important`: `taperFor` cuts one set per exercise in the 6 days before.

Knowledge cards (D-152, `lib/domain/axis/knowledge/cards.ts`): short trainer facts appended to the prompt by topic, two at most. No digits, no gate-forbidden words; `cards.test.ts` runs each one through the gate. `insights.ts` turns D-146/149/150/151 into sentences for the AI memory.

In-workout AXIS chat (D-104, `lib/domain/axis/workout-chat.ts`, `components/workout/workout-chat.tsx`): written chat opened from the AXIS button in the workout bar. The deterministic layer decides (`understandInWorkout` → `answerInWorkout`): swap offers (D-095 alternatives as buttons, nothing changes until tapped), notes applied directly (`ActiveWorkout.notes` → `WorkoutSession.notes`), stop on red flags. Only `other` goes to the free AI with the workout as briefing; `acceptWorkoutAiText` drops long replies or invented numbers.

Assessment report (D-105, `lib/domain/assessment/report.ts`): each protocol test carries a `guide` (valid cues + stop rule) shown with the exercise figure; `diagnoseAssessment` maps results to four orientative levels (inicial/base/bueno/muy bueno, thresholds in the file and in D-105) with strengths, focus and row asymmetry; `progressReport` compares each test with the first comparable one. No percentages or global score.

Coach audit, batch 1 (D-106): impossible sets (a session shorter than its minimum work — 1.5 s per rep, doubled when unilateral, plus timed seconds — or a timed set under 5 s) stop counting when deciding (`plausibleSessions` in `buildAxisContext`) and in `weeklySets`, never in what is stored (`lib/domain/workouts/plausibility.ts`). Unknown recovery with a high sport tomorrow names the sport in its factor. «¿Por qué tren superior otra vez?» acknowledges the repeat and why not legs (`answerSameFocusAgain`). Under «Series por músculo», `laggingGroupLine` names the most lagging group below half its target and the planned day (`WeekDayView.muscleGroups`, `nextDayForGroup`). From 65 (`BALANCE_WARMUP_AGE`) the strength warm-up gets single-leg balance. The latest completed test with ≥ 8 push-ups sets the push-up family level (`levelsFromAssessments`, under the user's own `exerciseLevels`). D-038 note `light_weights` on Tuesdays when 3 loaded exercises were last done with the heaviest owned load above 15 reps. `coach-simulation.test.ts` runs the real engine for four weeks on four profiles with invariants (pending batch-2 rules as `todo`).

Coach audit, batch 2 (D-107, amends D-047/D-051/D-058/D-086): without medical clearance every session is `ligera` (`planSession`), no «Más intensa» alternative, and `briefing.healthHold` makes the negotiation refuse «harder». In hipertrofia, compounds rest 90–120 s (`GOAL_PARAMS.compoundRest`, non-`isIsolation`), isolation 60–90 s. The −15 % female rest is gone (`restFor(exercise, goal)`). The short warm-up applies up to 45 min (`SHORT_SESSION_MINUTES`). `GENTLE_FOR_ZONE` (`joints.ts`) keeps the wall sit and heels-on-chair bridge with a knee care zone (`loadsCareZone` ignores those joints).

Coach audit, batch 3 (D-108): with a high leg sport in the calendar, `facts.legDayDue` (legs < 50 % of target counting gym sets only, `gymFulfilment`; no leg sport today, no high one tomorrow, no legs yesterday; the day after a match only if no clean day is left this week or it is the week's last session) makes `chooseFocus` return `tren_inferior`, explained by `leg_day`. A group at ≥ `WEEKLY_GROUP_CAP` (1.5 ×, gym only) adds `OVER_CAP_WEIGHT` to its focuses. `repCapFor` is capped by `MAX_REPS_BY_GOAL` (fuerza/rendimiento 15, hipertrofia 20; not timed). `stallStage` (exercise at cap, heaviest load, no harder variant, consecutive sessions): 1 → +1 set (max 4), 2 → + `SLOW_TEMPO`, 3 → + `PAUSE_TEMPO`, 4+ → `exhausted` yields its slot (D-089). With a jump sport and no `HAMSTRING_EXERCISES` done this week, `protectHamstrings` puts one in (even disliked), explained by `hamstrings`. The youth rules of batch 2 were not approved.

D-109: on a normal day, progression starts from the last time the exercise was done in a session that was neither light nor deload (`progressionHistory`, deload via `proposal.deload`), falling back to any session; it feeds `suggestWorkFor`, mastery (`adaptDifficulty`, chosen level) and `stallStage`. Light and deload days still start from the latest performance (D-099).

Audit batches 1 (rest), 7 and 4 (D-110): `no_time_before_activity` (RECOVERY when there is no session-sized gap before today's activity); onboarding age starts empty; in change mode an acknowledgement or emoji never re-judges the pending change; XP and Historial stats read every session, AXIS and day screens the last `SESSION_HISTORY_LIMIT` = 200.

Audit batch 6, chat (D-111): alternatives skip `blockedFocuses` and asking for one says the care zones leave it without exercises; prompt-injection phrases, politics and religion are out of scope; the D-097 fallback no longer blames the connection; «N horas» counts as stated time and > 120 min is declined; session summaries list net exercise changes (`summarizeModifications`, max 4).

Skipping a week (D-112, `lib/domain/profile/skips.ts`): a recurring activity keeps `skippedDates` (this week and next, from today; older ones pruned on save) and `activityOccursOn` ignores those days, so engine, week view, weekly cap and reminders follow. Marked from the week line in Entrenamiento («Esta semana no hay …» / «Sí que hay»), from Perfil («No hay esta semana» / «No hay la que viene», store `setActivitySkipped`) and from the chat (`conversation/skip-week.ts` → action `skip_activity`, saved through `AxisMemoryPort.saveActivity`, undone via `LastApplied.replacedActivities`). `briefing.weeklySports` never reaches the language layer.

Coach review of a real case (D-116, amends D-019/D-065/D-089/D-108/D-040/D-050/D-038): a bodyweight rep exercise whose best set fell below `FALL_SHORT_SHARE` = 70 % of the target asks next time for what came out and climbs from there (`LastPerformance.targetReps`); two normal sessions in a row like that (`fallingShort`) drop to the easier variant, even below the chosen level. A beginner with ≤ 3 weekly sessions (`facts.fullBodyWeek`) trains `cuerpo_completo` (also the D-108 leg day). `withPriority` never replaces the only push, pull or legs exercise of a session (`PROTECTED_CATEGORIES`). Supersets (`withSupersets`, `PlannedExercise.superset`, `ActiveExerciseEntry.superset`, only upper/full body, not timed, rest ≤ 120 s): push + pull, biceps + triceps, adjacent; the active workout alternates set by set (`afterSet`: 15 s switch, 75 s round rest), skip/swap unpair, `estimateMinutes` counts the pair together. Targets: past 60 s plank / 90 s wall sit no longer more seconds — hollow hold 30 s or single-leg box squat 6, replacing the old target (`TargetDraft.replaces`); with a pull-up bar the pull target is pull-ups; after the first test only these three are proposed. D-038 notes `weight_dropping` (wanting to gain — `ganar_musculo` or a lean minor — and ≥ 0.5 kg below the peak of 10–42 days before; never eat less) and `weigh_in` (> 7 days without weighing), in `lib/domain/axis/weight-note.ts`.

Changing zone with a tired zone (D-118): `detectFocusRoles` separates the zone the user says is tired («cansado de piernas») from the one asked for; tired + another zone is `want_focus` of the other (`ChangeRequest.tiredFocus`), only the tired one is `avoid_focus`, and the avoid swap never loads the tired zone. Outside change mode a zone asked **instead of** something («cambiar a…», «en vez de…», or with a tired zone) opens the negotiation. `evaluateWant` compares the requested focus with the planned one (sessions + medium/high sport of the last 3 days, `facts.recentSportMuscleGroups`/`recentSportNames`, + what the user says) and accepts without caveat when the plan loads the tired zones more. D-108 amendment: yesterday's medium leg sport counts as a match for `legDayDue`.

Strength and sets (D-119, `lib/domain/history/strength-marks.ts`, replaces the first bodyweight-volume version): Historial no longer shows kg. Work = sets (`workingSets`: completed main sets, 1 each, plausible only — chart, total, session list, session detail, workout summary, active workout). Performance = strength: each exercise's best mark in the period (`exerciseMark`: Epley 1RM on reps to failure with load = `BODYWEIGHT_SHARE` × body weight + external kg; timed → seconds; no load → reps to failure), and the % is the mean per-exercise change vs the whole previous period over exercises done in both (`bestMarks`, `strengthChange`; none in common → unavailable). Body weight per day via `bodyWeightOn` (`computeHistoryStats(…, bodyWeightOf)`); AXIS uses today's. AXIS week/last-session answers speak in sets and strength % (`BriefingWeek.totalSets`, `BriefingSession.sets`). Stored `totalVolumeKg`, Training Load and the ecosystem snapshot are unchanged.

Easy cardio and active minutes (D-120, amends D-047). New focus `cardio_suave` (category `cardio`, family `cardio-suave`; `isEnduranceFocus` groups it with `acondicionamiento`, both serve `resistencia`): one continuous timed block (`reps` = seconds, 1 set) of brisk walking, easy bike (`bici`), easy jog or easy rope (`comba`), at «talk test» pace. `resistanceFocusFor` (`weekly-plan.ts`) alternates by the last completed resistance session (after easy cardio → intervals, otherwise easy cardio); a light day or blocked intervals → easy cardio, blocked cardio → intervals. The builder (`buildCardioSession`) takes the chosen form (`exerciseLevels['cardio-suave']`), else walking for beginners/light days and jogging otherwise, respecting gear, care zones (no jog with knee, ankle or hip; no rope with knee or ankle) and dislikes; no warm-up, no muscle groups, never a hard day. Minutes (`lib/domain/workouts/cardio.ts`, `cardioMinutesFor`): 20/30/40 by experience, +5 after a completed block, what came out (rounded down to 5) after a cut one, repeat on light/deload/«al límite»; 15–60 and never above the day's minutes. Alternative `alternative_cardio`. Cardio is out of weekly sets, subgroups, records, strength marks, progress and goals, and asks no hold reserve; it is shown in minutes everywhere (`formatMinutes`; stepper ±1 min, ±5 long press, max `MAX_CARDIO_SECONDS` = 3600; swapping the form keeps the minutes). `lib/domain/workouts/active-minutes.ts`: under «Esta semana», this week's active minutes (completed sessions except mobility + timed calendar activities already over; untimed ones are named, not guessed) against WHO 2020 by profile age (`activityReferenceFor`: < 18 → 60 min/day on average, else 150–300 min/week).

Your focus goals (D-123, `lib/domain/profile/focus-goals.ts`, `focus-reading.ts`): `UserProfile.focusGoals` — what the user wants, in their words, with a deadline (1/2/3/6 months, 1 year, next 21 June, or a date 14 days–2 years), read into 1–3 muscle groups (+ aesthetic flag) by the model through `/api/axis-ai` (text only, no name, like the health note) with a keyword fallback, always shown («Lo he entendido así») and confirmed before saving; at most 2 active. Active groups get ×1.5 weekly sets (`FOCUS_VOLUME_FACTOR`, `volumeFactorFor` in `facts.ts`; the larger of this and the scan's 1.25) and `withFocusGroups` in the builder puts one exercise of each missing group into every strength session whose pool has one (slot like a measurable goal), core appended when the focus has none; factor `focus_goal`. Aesthetic goals are accepted (Alex, D-123): AXIS says once that what shows also depends on fat, never diets or deficits («nada de dietas» to minors). UI «Tus enfoques» in Tu progreso (`components/progress/focus-section.tsx`); chat `conversation/focus-goal.ts` (intent `focus_goal`, deterministic) → action `add_focus_goal`, undoable (`AxisMemoryPort.addFocusGoal/removeFocusGoal`, `LastApplied.createdFocusGoalId`). For 3 days after one ends, the D-038 note `focus_ended` (after weight_dropping, before monthly_check) offers to renew it; «Renovar» (`renewFocusGoal`, `renewedFocusDraft`) restarts it from today. With several (D-124, `focusPlan`/`focusPriority`): the nearest deadline is `principal` (all of the above); the others are `base` (×1.2 weekly sets, `FOCUS_BASE_VOLUME_FACTOR`, no forced exercise) until the earlier one ends or 70 days remain (`FOCUS_PEAK_DAYS`); `facts.focusGroups` = principal, `facts.focusBaseGroups` = base; factor, UI, chat and briefing say the phase.

Without recovery data (D-049; its Inicio check-in card was removed on 2026-10-21, recovery is registered only in Recuperación). Without today's recovery, `unknown_recovery` no longer always means light: it is `TRAINING` (rule `unknown_recovery_normal`, moderate, never hard, «No sé cómo llegas hoy…» and a «Sesión normal, sin apretar de más» closing) unless yesterday or the day before had a registered score below 75 (`facts.recentLowRecovery`, from `context.recentRecovery`, loaded with `recovery.recent(4)`), tomorrow has a high-intensity sport or the training load is high — then `LIGHT_TRAINING` as before.

Input scales, normalization and the "enough data" policy are closed by D-009. Since D-125, up to 1 h above the age band still scores 100 (`SLEEP_OVERSHOOT_GRACE_HOURS`), then −5 per hour with floor 80, and Recuperación says below/within/above the reference (`sleepStatusText`). They live in `lib/domain/recovery/scales.ts` and `lib/domain/recovery/weights.ts` — change them there, nowhere else. Since D-083, hydration scores against the glasses expected at the record's `updatedAt` (`expectedGlassesFor`: 1 until 9:30, then one more every 90 minutes, 8 at 20:00), so the score never drifts on its own during the day.

### AXIS visual identity

- Brand mark (D-029): an **«A» with a rising arrow**, traced from Alex's logo into `docs/design/AXTHLETICS_LOGO.svg` (`components/axis-mark.tsx`, `AxisMark`). In the header it is the `BrandTile` (D-077): the white mark on a cobalt tile, followed by «axthletics» in lowercase. The app icons (`public/icon-*.png`) still use the D-029 colours.
- AXIS symbol (D-077): the ecosystem's «Three Elements» (`components/axis-symbol.tsx`). Wherever AXIS speaks it appears as `AxisBadge` (the full-colour symbol on a dark ink tile, like the AXIS app icon and like Finax and Mentax — D-077 amendment 2; its pieces and gradients are a copy of the AXIS repo component); AXIS strips and notes use `axis-soft` with «AXIS ·» in `axis-ink`. The former dark `bg-ink` AXIS card is gone.
- AXIS should guide decisions through concise, authoritative copy and a clear reason.
- AXIS should feel integrated into Axtlhetics, not like a separate chatbot product.
- Do not use decorative orbits, orbital rings, floating chatbot mascots, giant assistant avatars or oversized robot/chat imagery.
- Do not make AXIS visually dominate every screen. Its role is to clarify the next decision.

---

## 12. Core visual patterns

### Circular Metric

Use a reusable `Circular Metric` pattern for circular 0–100 metrics such as:

- Recovery Score
- Training Load / Carga
- future compatible metrics approved later

The pattern uses:

- thin circular ring
- subtle neutral track
- large central value
- `/100` treatment where applicable
- restrained semantic state color
- optional short label/context

Do not create separate one-off ring components for Recovery and Load when their visual structure is the same.

### Cards

Cards are a grouping tool, not the default container for every section.

Use cards when they:

- group related information;
- separate an actionable module from surrounding content;
- provide a meaningful interaction boundary;
- improve scanning on a dense mobile screen.

Prefer direct canvas content when typography, whitespace and dividers already provide sufficient hierarchy.

### Hydration

Use **8 interactive glasses**, not a main millilitre counter.

States:

- empty
- filled
- complete

Interaction (implemented in Recuperación, persisted in the day's recovery inputs):

- tap empty → fill
- tap filled → empty
- transition ≈ 200 ms
- summary: `n / 8 vasos`

The hydration component must remain visually simple and clearly interactive.

---

## 13. Development workflow

Never build the whole application in one task.

Develop one feature or clearly bounded technical block at a time.

Use this cycle for significant work:

1. PLAN — inspect the relevant project and understand the goal.
2. PROPOSAL — explain architecture, files, dependencies and risks.
3. APPROVAL — obtain confirmation for important decisions.
4. IMPLEMENTATION — make the smallest clean change that solves the task.
5. TEST — run the relevant tests, checks and production build when appropriate.
6. REVIEW — critically inspect the implementation for bugs, regressions, unnecessary complexity and architectural problems.
7. REPORT — explain what changed, what was tested and what remains.

Do not move to the next feature until the current feature is genuinely complete.

---

## 14. Starting a session

The first Claude Code session was an audit; that step is done. Every later session starts the same way in miniature: read the decisions register, check `git log` for what changed last, and inspect the store and domain that the task touches before proposing anything.

Do not re-audit the whole repository for a bounded task. Do not start implementing a product change without checking it against the register first.

---

## 15. Feature completion criteria

A feature is not complete merely because the page renders.

A complete feature should include, where applicable:

- Correct UI
- Separated business logic
- Persistence
- Loading state
- Empty state
- Error state
- Correct navigation
- Appropriate tests
- Successful build
- Review against the Master Document

The visual prototype phase is over: a feature that touches user data is not complete until it reads and writes through the store and the repositories, survives a reload, and its domain logic is tested with `pnpm test`. Before calling it done: `pnpm test`, `pnpm typecheck`, `pnpm build`.

Do not leave known critical issues behind and call the feature finished.

---

## 16. Testing and review

Test business logic especially carefully:

- calculations
- Recovery Score
- statistics
- persistence
- AXIS rules

After implementation, review the code independently and actively look for:

- bugs
- regressions
- race conditions or state problems
- unnecessary complexity
- duplicated logic
- accessibility problems
- performance problems
- violations of the approved architecture

Fix problems before moving forward.

---

## 17. Git and change control

Use Git for meaningful checkpoints.

Before risky or large changes, create a recoverable commit/checkpoint.

Use clear commit messages.

Review diffs before considering important work complete.

Keep changes focused: avoid mixing unrelated features or refactors in the same change.

---

## 18. When Claude must ask

Ask before changing:

- product requirements
- core navigation
- visual decisions already approved
- data model in an incompatible way
- persistence strategy
- privacy/security behavior
- fundamental AXIS behavior
- major architecture
- scope of Core v0.1

For small technical decisions that are reversible and clearly consistent with the project, choose a sensible solution and explain it.

---

## 19. Things Claude must avoid

- Overengineering.
- Unnecessary dependencies.
- Features that were not requested.
- Arbitrary UI redesigns after the visual language has been approved.
- Large refactors without a clear reason.
- Giant files/components.
- Duplicated code.
- Invented requirements.
- Premature cloud infrastructure.
- Premature AI integration.
- Sacrificing quality for speed.
- Treating future roadmap features as current requirements.
- Turning every section into a card.
- Using the primary blue everywhere just because it is available.
- Adding a fifth tab (Progreso or Perfil) without explicit approval: Progreso lives inside Entrenamiento (D-040).

---

## 20. Product principle

**Axtlhetics is the operating system for your body.**

The objective is not to maximize the number of features or metrics.

The objective is to help the user understand **what to do today to move closer to their physical goals**, with as little unnecessary decision-making as possible.

The visual language must communicate:

- calm confidence
- clarity
- intelligence
- action
- trust
- evolution

When choosing between two valid implementations, prefer the simpler one that preserves a clean path for future evolution.

If something is unclear, ask rather than guess.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
