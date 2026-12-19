/** Un aviso ya, para comprobar que llega (D-044). */

import { test } from '../../../../lib/push/handlers'
import { pushDepsFromEnv } from '../../../../lib/push/env'
import { withAccess } from '../../../../lib/access/server'

export const runtime = 'nodejs'
export const maxDuration = 10

export function POST(request: Request): Promise<Response> {
  // Solo con acceso (D-036 de AXIS).
  return withAccess(request, () => test(request, pushDepsFromEnv(request)))
}
