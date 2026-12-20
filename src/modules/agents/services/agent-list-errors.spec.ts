import { describe, expect, it } from 'vitest'
import { AgentDocumentError } from '../repositories/agent.repository.errors'
import { AgentListTimeoutError, getAgentListErrorKind, getAgentListErrorMessage } from './agent-list-errors'

describe('agent list errors', () => {
  it.each([
    ['permission-denied', 'permission', 'recusou o acesso'],
    ['unauthenticated', 'authentication', 'sessão não está autenticada'],
    ['failed-precondition', 'index-or-precondition', 'índice composto'],
    ['unavailable', 'network', 'indisponível'],
    ['deadline-exceeded', 'network', 'indisponível'],
  ])('maps Firebase code %s to a recoverable diagnostic', (code, kind, messagePart) => {
    const error = Object.assign(new Error('firebase failure'), { code: `firestore/${code}` })
    expect(getAgentListErrorKind(error)).toBe(kind)
    expect(getAgentListErrorMessage(error)).toContain(messagePart)
  })

  it('identifies invalid documents separately from network and permission errors', () => {
    const error = new AgentDocumentError('invalid data')
    expect(getAgentListErrorKind(error)).toBe('document-validation')
    expect(getAgentListErrorMessage(error)).toContain('formato esperado')
  })

  it('presents the diagnostic timeout as recoverable', () => {
    const error = new AgentListTimeoutError(20_000)
    expect(getAgentListErrorKind(error)).toBe('timeout')
    expect(getAgentListErrorMessage(error)).toContain('demorando')
  })

  it('reports a mismatch between route auth state and Firebase currentUser as an auth error', () => {
    const error = Object.assign(new Error('Unauthenticated'), { name: 'UnauthenticatedAgentError' })
    expect(getAgentListErrorKind(error)).toBe('authentication')
    expect(getAgentListErrorMessage(error)).toContain('sessão não está autenticada')
  })
})
