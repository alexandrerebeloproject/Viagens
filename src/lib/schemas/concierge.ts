import { z } from 'zod'

const list = () => z.array(z.string()).default([])
const nivel = () => z.enum(['baixa', 'media', 'alta'])

export const ConciergeSchema = z.object({
  alternativasMauTempo: z.array(z.object({ dia: z.number(), alternativa: z.string() })).default([]),
  checklist: z.array(z.object({
    categoria: z.enum(['documentos', 'saude', 'bagagem', 'reservas', 'dinheiro', 'tecnologia', 'outro']),
    texto: z.string(),
    prazo: z.string().optional().describe('Data limite AAAA-MM-DD, só se for possível calcular'),
  })).default([]),
  documentosLembrete: z.array(z.object({ documento: z.string(), prazo: z.string().describe('Quando tratar, ex.: 6 semanas antes') })).default([]),
  riscos: z.array(z.object({ risco: z.string(), probabilidade: nivel(), impacto: nivel(), mitigacao: z.string() })).default([]),
  planosAlternativos: z.array(z.object({
    cenario: z.string().describe('Ex.: atraso de voo, greve, perda de bagagem, doença, mau tempo, overbooking'),
    oQueFazer: list(),
    direitos: z.string().optional().describe('Direitos do passageiro, ex.: Regulamento UE 261/2004'),
    contactos: list(),
  })).default([]),
  contactosUteis: z.array(z.object({ nome: z.string(), telefone: z.string().optional(), nota: z.string().optional() })).default([]),
  reservasSugeridas: z.array(z.object({
    tipo: z.enum(['voo', 'hotel', 'comboio', 'autocarro', 'carro', 'atividade', 'restaurante', 'seguro', 'outro']),
    descricao: z.string(),
    quandoReservar: z.string().describe('Ex.: 2 meses antes. Se souberes a data limite, AAAA-MM-DD'),
    link: z.string().optional(),
  })).default([]),
})
export type ConciergeData = z.infer<typeof ConciergeSchema>
