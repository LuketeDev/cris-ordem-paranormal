export interface AgentOriginOption {
  id: string
  name: string
}

// Lista estrutural de origens usada pelo fluxo de criação e validação da ficha.
export const AGENT_ORIGINS: AgentOriginOption[] = [
  { id: 'academico', name: 'Acadêmico' },
  { id: 'agente-de-saude', name: 'Agente de Saúde' },
  { id: 'amnesico', name: 'Amnésico' },
  { id: 'artista', name: 'Artista' },
  { id: 'atleta', name: 'Atleta' },
  { id: 'chef', name: 'Chef' },
  { id: 'criminoso', name: 'Criminoso' },
  { id: 'cultista-arrependido', name: 'Cultista Arrependido' },
  { id: 'desgarrado', name: 'Desgarrado' },
  { id: 'engenheiro', name: 'Engenheiro' },
  { id: 'executivo', name: 'Executivo' },
  { id: 'investigador', name: 'Investigador' },
  { id: 'lutador', name: 'Lutador' },
  { id: 'magnata', name: 'Magnata' },
  { id: 'mercenario', name: 'Mercenário' },
  { id: 'militar', name: 'Militar' },
  { id: 'operario', name: 'Operário' },
  { id: 'policial', name: 'Policial' },
  { id: 'religioso', name: 'Religioso' },
  { id: 'servidor-publico', name: 'Servidor Público' },
  { id: 'teorico-da-conspiracao', name: 'Teórico da Conspiração' },
  { id: 'ti', name: 'T.I.' },
  { id: 'trabalhador-rural', name: 'Trabalhador Rural' },
  { id: 'trambiqueiro', name: 'Trambiqueiro' },
  { id: 'universitario', name: 'Universitário' },
  { id: 'vitima', name: 'Vítima' },
]
