import { z } from 'zod'
import { newId } from './db'
import { SYSTEM_PROMPT, tripContext } from './prompts/system'
import { buildDependencyContext } from './llm/runModule'
import type { HotelsData } from './schemas/hotels'
import type { ItineraryData } from './schemas/itinerary'
import type { ChecklistCategory, ModuleKey, Trip } from './types'

const TODOS: ModuleKey[] = ['overview', 'hotels', 'transport', 'experiences', 'itinerary', 'budget', 'concierge', 'brain']

export const ACOES_DELIMITADOR = 'acao'

export const AcaoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('trocar_hotel_base'), nome: z.string().min(1), motivo: z.string().default('') }),
  z.object({ tipo: z.literal('adicionar_checklist'), texto: z.string().min(1), categoria: z.enum(['documentos', 'saude', 'bagagem', 'reservas', 'dinheiro', 'tecnologia', 'outro']).default('outro') }),
  z.object({ tipo: z.literal('adicionar_reserva'), descricao: z.string().min(1), reservaTipo: z.enum(['voo', 'hotel', 'comboio', 'autocarro', 'carro', 'atividade', 'restaurante', 'seguro', 'outro']).default('outro'), data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
])
export type Acao = z.infer<typeof AcaoSchema>

export function chatSystemPrompt(trip: Trip): string {
  const ctx = buildDependencyContext(trip, TODOS, 70000)
  return `${SYSTEM_PROMPT}

Estás a conversar com o viajante sobre ESTA viagem. Conheces tudo o que já foi planeado:

DADOS DA VIAGEM
${tripContext(trip)}
Reservas registadas: ${trip.bookings.length ? trip.bookings.map((b) => `${b.descricao} (${b.estado})`).join('; ') : 'nenhuma'}

${ctx ? `INFORMAÇÃO JÁ GERADA\n${ctx}` : 'Ainda não foi gerado nenhum módulo; diz ao viajante que pode usar «Planear tudo» e responde com o que souberes.'}

Regras de resposta:
- Responde de forma direta e concreta, usando os dados acima (nomes, horas, valores). Pesquisa na web quando precisares de dados atuais.
- Não respondas apenas ao que é perguntado: no fim de cada resposta sugere 1 a 3 decisões ou alternativas relevantes (por exemplo, mais baratas, mais perto ou com menos filas).
- Se propuseres uma alteração concreta, descreve-a e acrescenta no fim um bloco de código com a etiqueta ${ACOES_DELIMITADOR} e JSON numa só linha, que a app mostra como botão «Aplicar»; só altera dados depois de o viajante confirmar. Formatos aceites:
  \`\`\`${ACOES_DELIMITADOR}
  {"tipo":"trocar_hotel_base","nome":"<nome exato de um hotel da lista>","motivo":"..."}
  \`\`\`
  \`\`\`${ACOES_DELIMITADOR}
  {"tipo":"adicionar_checklist","texto":"...","categoria":"documentos|saude|bagagem|reservas|dinheiro|tecnologia|outro"}
  \`\`\`
  \`\`\`${ACOES_DELIMITADOR}
  {"tipo":"adicionar_reserva","descricao":"...","reservaTipo":"voo|hotel|comboio|autocarro|carro|atividade|restaurante|seguro|outro","data":"AAAA-MM-DD"}
  \`\`\`
- Não uses estes blocos para mais nada e nunca inventes hotéis fora da lista.`
}

export const ACOES_RAPIDAS: { rotulo: string; pergunta: string }[] = [
  { rotulo: 'Mais barato?', pergunta: 'Como posso gastar menos nesta viagem sem perder o essencial? Indica cortes concretos e quanto poupo.' },
  { rotulo: 'Plano para chuva', pergunta: 'Se chover, como adapto o itinerário dia a dia? Sugere alternativas cobertas perto de cada zona.' },
  { rotulo: 'Bairro alternativo', pergunta: 'Existe um bairro ou hotel alternativo que me poupe tempo ou dinheiro? Compara com o hotel base atual.' },
  { rotulo: 'O que estou a esquecer?', pergunta: 'O que é que ainda me falta tratar ou decidir antes da viagem? Verifica documentos, reservas, transportes e seguros.' },
]

const BLOCO = new RegExp('```' + ACOES_DELIMITADOR + '\\s*([\\s\\S]*?)```', 'g')

/** Separa o texto visível das ações propostas (apenas as que passam a validação). */
export function extrairAcoes(texto: string): { texto: string; acoes: Acao[] } {
  const acoes: Acao[] = []
  for (const m of texto.matchAll(BLOCO)) {
    try {
      const r = AcaoSchema.safeParse(JSON.parse(m[1].trim()))
      if (r.success) acoes.push(r.data)
    } catch { /* bloco inválido: ignora */ }
  }
  // remove também um bloco ainda incompleto (durante o streaming)
  const limpo = texto.replace(BLOCO, '').replace(new RegExp('```' + ACOES_DELIMITADOR + '[\\s\\S]*$'), '').trim()
  return { texto: limpo, acoes }
}

export const descreverAcao = (a: Acao): string =>
  a.tipo === 'trocar_hotel_base' ? `Trocar o hotel base para «${a.nome}»` : a.tipo === 'adicionar_checklist' ? `Adicionar à checklist: ${a.texto}` : `Registar reserva por fazer: ${a.descricao}${a.data ? ` (${a.data})` : ''}`

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export type ResultadoAcao = { ok: true; patch: (t: Trip) => Partial<Trip>; hotelBase?: string } | { ok: false; erro: string }

/** Prepara a alteração (sem a gravar). Só toca em dados estruturados depois de o utilizador confirmar. */
export function prepararAcao(trip: Trip, a: Acao): ResultadoAcao {
  if (a.tipo === 'adicionar_checklist') {
    if (trip.checklist.some((c) => norm(c.texto) === norm(a.texto))) return { ok: false, erro: 'Esse item já existe na checklist.' }
    return { ok: true, patch: (t) => ({ checklist: [...t.checklist, { id: newId(), categoria: a.categoria as ChecklistCategory, texto: a.texto, feito: false }] }) }
  }
  if (a.tipo === 'adicionar_reserva') {
    if (trip.bookings.some((b) => norm(b.descricao) === norm(a.descricao))) return { ok: false, erro: 'Essa reserva já está registada.' }
    return { ok: true, patch: (t) => ({ bookings: [...t.bookings, { id: newId(), tipo: a.reservaTipo, descricao: a.descricao, data: a.data ?? t.dataInicio ?? '', estado: 'por_reservar' as const }] }) }
  }
  const itin = trip.modules.itinerary
  if (!itin) return { ok: false, erro: 'Gera primeiro o Itinerário para poderes trocar o hotel base.' }
  const hoteis = (trip.modules.hotels?.data as HotelsData | undefined)?.hoteis ?? []
  const alvo = hoteis.find((h) => norm(h.nome) === norm(a.nome)) ?? hoteis.find((h) => norm(h.nome).includes(norm(a.nome)) || norm(a.nome).includes(norm(h.nome)))
  if (hoteis.length && !alvo) return { ok: false, erro: `«${a.nome}» não está na lista de hotéis da viagem.` }
  const nome = alvo?.nome ?? a.nome
  return {
    ok: true, hotelBase: nome,
    patch: (t) => {
      const m = t.modules.itinerary!
      return { modules: { ...t.modules, itinerary: { ...m, data: { ...(m.data as ItineraryData), hotelBase: { nome, motivo: a.motivo || 'Escolhido no chat' } } } } }
    },
  }
}
