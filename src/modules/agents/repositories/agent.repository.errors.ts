export class AgentDocumentError extends Error {
  constructor(
    message = 'O documento do agente contém dados inválidos.',
    readonly validationIssues?: { path: string; code: string }[],
  ) {
    super(message)
    this.name = 'AgentDocumentError'
  }
}

export class AgentNotFoundError extends Error {
  constructor() {
    super('O agente não existe mais.')
    this.name = 'AgentNotFoundError'
  }
}

export class AgentConflictError extends Error {
  constructor() {
    super('Esta ficha foi alterada em outra sessão. Recarregue antes de salvar novamente.')
    this.name = 'AgentConflictError'
  }
}
