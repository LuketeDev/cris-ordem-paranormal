import { doc, writeBatch } from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import type { Agent } from '../domain/agent.types'
import { serializeAgentSkillSets, serializeAgentV2Parent, SKILL_SET_IDS } from './agent.skill-sets'

/** Atomically creates the v2 parent and its four required skill-set documents. */
export async function writeAgentSkillSetsV2(db: Firestore, agent: Agent): Promise<void> {
  const batch = writeBatch(db)
  batch.set(doc(db, 'characters', agent.id), serializeAgentV2Parent(agent))
  const sets = serializeAgentSkillSets(agent)
  for (const groupId of SKILL_SET_IDS) {
    batch.set(doc(db, 'characters', agent.id, 'skillSets', groupId), sets[groupId])
  }
  await batch.commit()
}
