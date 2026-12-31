export type ModuleKey =
  | 'overview' | 'itinerary' | 'hotels' | 'transport' | 'budget'
  | 'experiences' | 'brain' | 'dashboard' | 'concierge' | 'connections'

export interface Source { title: string; url: string; site?: string }
export interface Money { min: number; max: number; moeda: string; nota?: string }
export interface Place { nome: string; morada?: string; lat?: number; lon?: number; bairro?: string; url?: string }

export interface TravelerProfile {
  tipo: 'solo' | 'casal' | 'familia' | 'amigos'
  adultos: number
  criancas: number
  idadesCriancas: number[]
  interesses: string[]
  ritmo: 'calmo' | 'moderado' | 'intenso'
  mobilidadeReduzida: boolean
  dieta?: string
  nacionalidade: string
}

export interface ModuleResult<T = unknown> {
  data: T
  sources: Source[]
  generatedAt: string
  model: string
  inputsHash: string
}

export type BookingType =
  | 'voo' | 'hotel' | 'comboio' | 'autocarro' | 'carro'
  | 'atividade' | 'restaurante' | 'seguro' | 'outro'
export type BookingState = 'por_reservar' | 'reservado' | 'pago' | 'cancelado'

export interface Booking {
  id: string
  tipo: BookingType
  descricao: string
  data: string
  hora?: string
  referencia?: string
  preco?: number
  moeda?: string
  link?: string
  estado: BookingState
  notas?: string
}

export type ChecklistCategory = 'documentos' | 'saude' | 'bagagem' | 'reservas' | 'dinheiro' | 'tecnologia' | 'outro'
export interface ChecklistItem {
  id: string
  categoria: ChecklistCategory
  texto: string
  feito: boolean
  prazo?: string
}

export interface Despesa { id: string; data: string; descricao: string; valor: number; moeda: string; categoria: CategoriaEscolha }

export interface Contact { id: string; nome: string; telefone?: string; nota?: string }

export interface Trip {
  id: string
  titulo: string
  origem: string
  destino: string
  destinosExtra?: string[]
  dataInicio?: string
  dataFim?: string
  flexivel: boolean
  orcamentoTotal?: number
  moeda: string
  perfil: TravelerProfile
  modules: Partial<Record<ModuleKey, ModuleResult>>
  bookings: Booking[]
  checklist: ChecklistItem[]
  contactos?: Contact[]
  /** Opções que o utilizador confirmou (a base do orçamento realista). */
  escolhas?: Escolha[]
  /** Preferências de pesquisa (ex.: perto do centro histórico) que restringem o Planeador e os Hotéis. */
  preferenciasBusca?: Partial<Record<'planeador' | 'hoteis', { escolhas: string[]; nota?: string }>>
  /** Roteiro com várias cidades: cada etapa é uma viagem-filha (com todos os módulos). */
  etapas?: Etapa[]
  /** Roteiro: volta à origem no fim. */
  regresso?: boolean
  /** Id do roteiro a que esta viagem (uma cidade) pertence. */
  filhaDe?: string
  /** Plano final (cópia das escolhas, só editável à mão; nunca é gerado nem substituído pela IA). */
  planoFinal?: PlanoFinal
  /** Opções guardadas para decidir depois (♡), por nome. Não contam para o orçamento. */
  guardados?: string[]
  /** Preços por noite que o utilizador viu nos sites de reservas, por nome do hotel. `valor` é o mais barato. */
  precosVistos?: Record<string, PrecoVisto>
  /** Idades das crianças, pedidas para ir buscar preços. */
  idadesCriancas?: number[]
  /** Histórico das estimativas (ponto médio por noite) a cada geração dos hotéis, por nome. */
  historicoPrecos?: Record<string, { em: string; valor: number }[]>
  /** Despesas reais registadas durante a viagem. */
  despesas?: Despesa[]
  /** Ids de insights que o utilizador ignorou. */
  insightsDispensados?: string[]
  notes: string
  createdAt: string
  updatedAt: string
}

export type CategoriaEscolha = 'hotel' | 'transporte' | 'atividade' | 'restaurante' | 'outro'
export type UnidadePreco = 'pessoa' | 'grupo' | 'noite'

/** Uma opção que o utilizador decidiu fazer (sugerida pela app ou adicionada à mão). */
export interface Escolha {
  id: string
  categoria: CategoriaEscolha
  nome: string
  origem: 'sugerida' | 'manual'
  /** Preço unitário em `moeda` (ponto médio da estimativa, ou o valor que o utilizador definiu). */
  preco: number
  moeda: string
  /** Intervalo estimado original, quando veio de uma sugestão. */
  estimativa?: { min: number; max: number }
  /** true quando o utilizador alterou o preço (já não é a estimativa da app). */
  precoAjustado?: boolean
  /** O preço veio da comparação entre sites (acompanha o mais barato registado). */
  precoDoSite?: boolean
  unidade: UnidadePreco
  /** Nº de noites, refeições, bilhetes por pessoa, etc. */
  quantidade: number
  dia?: number
  link?: string
  notas?: string
  reservado: boolean
  reservadoEm?: string
  criadaEm: string
}

export type SitePreco = 'booking' | 'trivago' | 'google' | 'expedia' | 'hotels' | 'outro'
export interface PrecoSite {
  valor: number
  em: string
  /** Datas e hóspedes em que foi visto. */
  para?: string
  /** Preço trazido pela app (trivago), com a ligação para a oferta e as condições. */
  auto?: boolean
  url?: string
  condicoes?: string
}
export interface PrecoVisto {
  valor: number
  em: string
  /** Preço em cada site: um dos `SitePreco` ou o nome de outro site. Ausente nas viagens antigas (um só preço). */
  sites?: Record<string, PrecoSite>
}

export type Provider = 'gemini' | 'anthropic'
export interface Settings {
  id: 'main'
  provider: Provider
  apiKey: string
  model: string
  moedaPreferida: string
  idioma: 'pt-PT'
  perfilPorOmissao: TravelerProfile
  tema: 'sistema' | 'claro' | 'escuro'
  /** Já se passou para o novo visual noturno (feito uma vez; depois o tema é o que o utilizador escolher). */
  layoutNoite?: boolean
  /** Usar pesquisa na web (Google Search). Desligar poupa quota mas perde fontes e dados recentes. */
  pesquisaWeb: boolean
  /** Chave e modelo guardados de cada fornecedor (o ativo está em apiKey/model). */
  /** Limites de quota do Gemini definidos pelo utilizador (por omissão: valores de referência por modelo). */
  quotaLimites?: { pedidosDia?: number; pesquisasDia?: number; pedidosMin?: number; tokensMin?: number }
  guardados?: Partial<Record<Provider, { apiKey: string; model: string }>>
  /** Data da última cópia de segurança (exportação manual ou automática). */
  ultimaCopia?: string
}

export interface CacheEntry { key: string; value: unknown; expiresAt: number }
export interface ChatMessage { id?: number; tripId: string; role: 'user' | 'assistant'; content: string; createdAt: string; /** Índices das ações propostas já aplicadas. */ aplicadas?: number[]; /** Fontes web em que o assistente se baseou. */ fontes?: Source[] }

/** Um item do plano final: bilhete, reserva, atividade… Cópia independente da escolha de origem. */
export interface ItemPlano {
  id: string
  categoria: CategoriaEscolha
  titulo: string
  /** Cidade (só em planos de roteiro com várias cidades). */
  cidade?: string
  /** AAAA-MM-DD */
  data?: string
  /** HH:MM */
  hora?: string
  local?: string
  /** Nº de reserva / código do bilhete. */
  referencia?: string
  preco?: number
  moeda?: string
  link?: string
  notas?: string
  reservado: boolean
  /** Id da escolha de onde veio (evita duplicar ao atualizar o plano). */
  escolhaId?: string
  /** AAAA-MM-DD: último dia para cancelar sem custos. */
  cancelarAte?: string
}
export interface PlanoFinal { concluidoEm: string; atualizadoEm: string; itens: ItemPlano[]; notas: string }

/** Ficheiro do utilizador (bilhete, fatura…), guardado só neste browser. `itemId` vazio = geral. */
export interface Ficheiro { id: string; tripId: string; itemId?: string; nome: string; tipo: string; tamanho: number; blob: Blob; criadoEm: string }

/** Uma cidade do roteiro. Dias do roteiro, começando em 1; o dia em que acaba uma etapa pode ser o dia em que começa a seguinte (dia de viagem). */
export interface Etapa { id: string; cidade: string; diaInicio: number; diaFim: number; tripId: string }
