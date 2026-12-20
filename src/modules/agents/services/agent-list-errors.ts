import { AgentDocumentError } from '../repositories/agent.repository.errors'

function isUnauthenticatedAgentError(error: unknown): boolean {
  return typeof error === 'object' && error !== null
    && 'name' in error && error.name === 'UnauthenticatedAgentError'
}

export class AgentListTimeoutError extends Error {
  readonly code = 'diagnostic-timeout'

  constructor(readonly timeoutMs: number) {
    super(`A consulta não respondeu em ${timeoutMs} ms.`)
    this.name = 'AgentListTimeoutError'
  }
}

export function getAgentListErrorMessage(error: unknown): string {
  if (error instanceof AgentListTimeoutError) {
    return 'A consulta está demorando mais que o esperado. Verifique a conexão e tente novamente.'
  }
  if (isUnauthenticatedAgentError(error)) {
    return 'Sua sessão não está autenticada. Entre novamente e tente carregar os agentes.'
  }
  if (error instanceof AgentDocumentError) {
    return 'Os dados recebidos do Firestore não correspondem ao formato esperado. A equipe pode usar o código do erro para investigar.'
  }

  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code.replace(/^firestore\//, '')
    : ''
  if (code === 'permission-denied') return 'O Firestore recusou o acesso a estes agentes. Confira a sessão e as permissões da conta.'
  if (code === 'unauthenticated') return 'Sua sessão não está autenticada. Entre novamente e tente carregar os agentes.'
  if (code === 'failed-precondition') return 'O Firestore não conseguiu executar a consulta. Confira o índice composto da listagem de agentes.'
  if (code === 'unavailable' || code === 'deadline-exceeded' || code === 'network-request-failed') {
    return 'O Firestore está indisponível ou a conexão expirou. Verifique a conexão e tente novamente.'
  }
  return 'Não foi possível carregar seus agentes. Tente novamente; o erro foi registrado para diagnóstico.'
}

export function getAgentListErrorKind(error: unknown): string {
  if (error instanceof AgentListTimeoutError) return 'timeout'
  if (isUnauthenticatedAgentError(error)) return 'authentication'
  if (error instanceof AgentDocumentError) return 'document-validation'
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code.replace(/^firestore\//, '')
    : ''
  if (code === 'failed-precondition') return 'index-or-precondition'
  if (code === 'permission-denied') return 'permission'
  if (code === 'unauthenticated') return 'authentication'
  if (code === 'unavailable' || code === 'deadline-exceeded' || code === 'network-request-failed') return 'network'
  return 'unknown'
}
