import originsJson from './origins.json'

import type { SkillId } from '../domain/agent.types'

export interface AgentOriginOption {
  id: string
  name: string
  trainedSkills: SkillId[]
  skillsNote?: string
}

/** Lista de origens e perícias treinadas carregada do arquivo JSON. */
export const AGENT_ORIGINS: AgentOriginOption[] = originsJson as AgentOriginOption[]
