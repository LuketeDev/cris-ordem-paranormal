export interface DiagnosticContext {
  executionId: string
  uidPresent: boolean
  setPendingStage?: (stage: string) => void
}

export interface DiagnosticFields extends Record<string, unknown> {
  durationMs?: number
  outcome?: string
  errorCode?: string
  errorName?: string
}

let sequence = 0

export function createDiagnosticId(prefix: string): string {
  sequence += 1
  return `${prefix}-${Date.now().toString(36)}-${sequence.toString(36)}`
}

export function diagnosticNow(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

export function getSafeErrorDetails(error: unknown): Pick<DiagnosticFields, 'errorCode' | 'errorName'> {
  if (typeof error !== 'object' || error === null) {
    return { errorName: typeof error }
  }

  const name = 'name' in error && typeof error.name === 'string' ? error.name : 'Error'
  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined
  return { errorName: name, ...(code ? { errorCode: code } : {}) }
}

export function logDiagnostic(
  stage: string,
  executionId: string,
  fields: DiagnosticFields = {},
  level: 'info' | 'warn' | 'error' = 'info',
): void {
  const event = {
    timestamp: new Date().toISOString(),
    stage,
    executionId,
    ...fields,
  }
  console[level]('[CRIS_DIAG]', event)
}
