import type { Overview } from '@/lib/schemas/overview'
import type { HotelsData } from '@/lib/schemas/hotels'
import type { TransportData } from '@/lib/schemas/transport'

const eur = (min: number, max: number) => ({ min, max, moeda: 'EUR' })

export const overviewRoma: Overview = {
  pais: 'Italy', iataOrigem: 'LIS', iataDestino: 'FCO',
  melhorEpoca: { meses: ['Abril', 'Maio', 'Outubro'], porque: 'Clima ameno e menos multidões.', epocasEvitar: 'Agosto (calor e fecho de restaurantes)' },
  duracaoRecomendada: { dias: 4, justificacao: 'Cobre o essencial sem pressa.' },
  documentacao: { disponivel: true, itens: ['Cartão de cidadão ou passaporte'], vistos: 'Não necessário para cidadãos da UE', saude: 'Cartão Europeu de Seguro de Doença' },
  orcamentoEstimado: { economico: eur(600, 800), intermedio: eur(1100, 1500), porPessoaPorDia: eur(80, 150) },
  transporteRecomendado: { chegada: 'Voo direto Lisboa–Fiumicino', local: 'Metro, autocarros e a pé' },
  recomendacoes: { hoteis: ['Hotel Teatro di Pompeo'], voos: ['TAP', 'ITA Airways'], comboios: ['Leonardo Express'] },
  restaurantes: [{ nome: 'Da Enzo al 29', tipo: 'Romana tradicional', precoMedio: eur(25, 35), bairro: 'Trastevere', porqueIr: 'Carbonara autêntica.' }],
  atracoesImperdiveis: [
    { nome: 'Coliseu', tempoVisita: '2-3 h', preco: eur(16, 18), reservarAntecipado: true, dica: 'Reserva o bilhete combinado Fórum.' },
    { nome: 'Fontana di Trevi', tempoVisita: '30 min', reservarAntecipado: false, dica: 'Vai de manhã cedo.' },
  ],
  experienciasLocais: ['Aperitivo em Testaccio'],
  custosMedios: [{ item: 'Café ao balcão', preco: eur(1, 1.5) }],
  dicasSeguranca: ['Atenção a carteiristas no metro.'],
  dicasCulturais: ['Cobrir ombros nas igrejas.'],
  errosTuristas: ['Comer em restaurantes junto às atrações.'],
  itinerarioResumo: [{ dia: 1, titulo: 'Roma antiga', destaques: ['Coliseu', 'Fórum'] }],
}

export const hotelsRoma: HotelsData = {
  bairros: [{ nome: 'Monti', perfil: 'Boémio e central', pros: ['Perto do Coliseu'], contras: ['Ruas inclinadas'] }],
  hoteis: [
    { nome: 'Hotel Barato', localizacao: { nome: 'Hotel Barato', bairro: 'Termini', morada: 'Via X 1' }, categoria: 2, precoMedioNoite: eur(60, 80), avaliacao: { nota: 7.5, escala: 10, fonte: 'Booking' },
      vantagens: ['Preço'], desvantagens: ['Ruído'], distanciaAtracoes: [], acessoTransportes: 'Junto à estação Termini', perfilIdeal: ['solo'], relacaoQualidadePreco: 7 },
    { nome: 'Hotel Luxo', localizacao: { nome: 'Hotel Luxo', bairro: 'Centro', morada: 'Via Y 2' }, categoria: 5, precoMedioNoite: eur(350, 450), avaliacao: { nota: 9.4, escala: 10, fonte: 'Booking' },
      vantagens: ['Serviço'], desvantagens: ['Preço'], distanciaAtracoes: [], acessoTransportes: 'Metro a 5 min', perfilIdeal: ['casais'], relacaoQualidadePreco: 6 },
    { nome: 'Hotel Família', localizacao: { nome: 'Hotel Família', bairro: 'Monti' }, categoria: 4, precoMedioNoite: eur(150, 200), vantagens: ['Quartos grandes'], desvantagens: [], distanciaAtracoes: [], acessoTransportes: 'Metro Cavour', perfilIdeal: ['famílias'], relacaoQualidadePreco: 9 },
  ],
  rankings: {
    avaliacoes: [{ nome: 'Hotel Luxo', motivo: 'Melhor nota' }], melhorPreco: [{ nome: 'Hotel Barato', motivo: 'Mais barato' }],
    familias: [{ nome: 'Hotel Família', motivo: 'Quartos grandes' }], casais: [{ nome: 'Hotel Luxo', motivo: 'Romântico' }],
  },
}

export const transportRoma: TransportData = {
  iataOrigem: 'LIS', iataDestino: 'FCO',
  opcoes: [
    { modo: 'aviao', ambito: 'chegada', disponivel: true, precoMedio: eur(60, 200), tempo: '2h50', vantagens: ['Rápido'], desvantagens: ['Aeroporto longe'], conforto: 4, seguranca: 5, sustentabilidade: 2, co2Kg: 250, operadores: ['TAP'], dicas: 'Reserva com antecedência' },
    { modo: 'comboio', ambito: 'chegada', disponivel: false, tempo: '—', vantagens: [], desvantagens: [], conforto: 3, seguranca: 5, sustentabilidade: 5, operadores: [] },
    { modo: 'metro', ambito: 'local', disponivel: true, precoMedio: eur(1.5, 1.5), tempo: '10-20 min', vantagens: ['Barato'], desvantagens: ['Cobertura limitada'], conforto: 3, seguranca: 4, sustentabilidade: 5, operadores: ['ATAC'] },
  ],
  passesTuristicos: [{ nome: 'Roma Pass 72h', preco: eur(52, 52), inclui: 'Transportes + 2 museus', compensaSe: 'Visitas 2+ museus pagos' }],
  aeroportoCentro: [{ modo: 'Leonardo Express', tempo: '32 min', preco: eur(14, 14) }],
  recomendacoes: [{ situacao: 'Do aeroporto ao hotel de noite', melhorOpcao: 'Táxi tarifa fixa', porque: 'Os comboios param cedo.' }],
}
