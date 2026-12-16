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

import type { ExperiencesData } from '@/lib/schemas/experiences'
import type { ItineraryData } from '@/lib/schemas/itinerary'

const place = (nome: string, extra: object = {}) => ({ nome, bairro: 'Centro', ...extra })

export const experiencesRoma: ExperiencesData = {
  experiencias: [
    { nome: 'Passeio ao pôr do sol em Gianicolo', categoria: 'natureza', descricao: 'Vista panorâmica gratuita.', preco: eur(0, 0), duracao: '1h30', local: place('Gianicolo'), ondeReservar: 'sem reserva', pontuacaoExperiencia: 8, poucoConhecida: true },
    { nome: 'Jantar privado com chef', categoria: 'gastronomia', descricao: 'Experiência exclusiva.', preco: eur(180, 220), duracao: '3 horas', local: place('Trastevere'), ondeReservar: 'GetYourGuide', pontuacaoExperiencia: 9, poucoConhecida: false },
    { nome: 'Aula de massa fresca', categoria: 'gastronomia', descricao: 'Aprende a fazer fettuccine.', preco: eur(45, 60), duracao: '2h', local: place('Monti'), ondeReservar: 'Civitatis', pontuacaoExperiencia: 8, poucoConhecida: false },
    { nome: 'Catacumbas de São Calisto', categoria: 'historia', descricao: 'Visita guiada.', preco: eur(10, 12), duracao: '45 min', local: place('Via Appia'), ondeReservar: 'site oficial', pontuacaoExperiencia: 7, poucoConhecida: false },
  ],
  melhorRelacaoPrecoExperiencia: [{ nome: 'Passeio ao pôr do sol em Gianicolo', motivo: 'Grátis e memorável.' }],
}

const bloco = (hora: string, atividade: string, min: number, desl: number, extra: object = {}) => ({
  hora, atividade, local: place(atividade), duracaoMin: min,
  deslocacaoAnterior: { modo: 'a pé', minutos: desl }, reservaNecessaria: false, ...extra,
})

export const itineraryRoma: ItineraryData = {
  hotelBase: { nome: 'Hotel Família', motivo: 'Central em Monti' },
  resumo: 'Roma em 2 dias.',
  dias: [
    {
      numero: 1, tema: 'Roma antiga', zona: 'Monti / Fórum',
      blocos: [
        bloco('09:00', 'Coliseu', 150, 10, { custo: eur(16, 18), reservaNecessaria: true, dicaFila: 'Entra pelo acesso do Fórum.' }),
        bloco('12:00', 'Almoço em Monti', 60, 5),
        bloco('14:00', 'Fórum Romano', 120, 10),
      ],
      restaurantes: { almoco: [{ nome: 'Trattoria Monti', tipo: 'Romana', precoMedio: eur(20, 30) }], jantar: [{ nome: 'Da Enzo al 29' }] },
      fotografia: [{ local: 'Coliseu', melhorHora: '07:30', dica: 'Luz suave e sem multidões.' }],
      custoDia: eur(60, 90), planoChuva: ['Museus Capitolinos'],
    },
    {
      numero: 2, tema: 'Vaticano', zona: 'Vaticano',
      blocos: [
        bloco('08:30', 'Museus do Vaticano', 180, 40, { reservaNecessaria: true }),
        bloco('11:00', 'Basílica de São Pedro', 90, 30), // conflito: o anterior termina às 11:30
        bloco('14:00', 'Castel Sant\'Angelo', 90, 25),
      ],
      restaurantes: { almoco: [], jantar: [] }, fotografia: [], custoDia: eur(70, 100), planoChuva: [],
    },
  ],
}

export const budgetRoma: import('@/lib/schemas/budget').BudgetData = {
  imprevistosPct: 10,
  categorias: [
    { categoria: 'voos', base: '2 pessoas · ida e volta', economico: { valor: 200, detalhe: '2 × 100 € low-cost' }, intermedio: { valor: 400, detalhe: '2 × 200 € TAP' } },
    { categoria: 'hoteis', base: '3 noites', economico: { valor: 270, detalhe: '3 × 90 €' }, intermedio: { valor: 540, detalhe: '3 × 180 €' } },
    { categoria: 'refeicoes', base: '2 pessoas × 4 dias', economico: { valor: 160, detalhe: '20 €/pessoa/dia' }, intermedio: { valor: 320, detalhe: '40 €/pessoa/dia' } },
    { categoria: 'transportes', base: 'Transportes locais', economico: { valor: 40, detalhe: 'Bilhetes 24 h' }, intermedio: { valor: 80, detalhe: 'Táxis pontuais' } },
    { categoria: 'entradas', base: 'Coliseu, Vaticano', economico: { valor: 60, detalhe: 'só o essencial' }, intermedio: { valor: 120, detalhe: 'com visitas guiadas' } },
    { categoria: 'seguros', base: 'Seguro de viagem', economico: { valor: 20, detalhe: 'básico' }, intermedio: { valor: 40, detalhe: 'completo' } },
    { categoria: 'compras', base: 'Lembranças', economico: { valor: 0, detalhe: '—' }, intermedio: { valor: 60, detalhe: 'lembranças' } },
  ],
  pressupostos: ['Preços de maio de 2026 (época média)', 'Câmbio EUR=EUR'],
  dicasPoupanca: ['Reserva o Coliseu online com antecedência', 'Usa o bilhete de 72 h'],
  sugestoesCorte: [{ onde: 'Hotéis', poupanca: 150, como: 'Fica em Termini em vez de Monti' }],
}

export const conciergeRoma: import('@/lib/schemas/concierge').ConciergeData = {
  alternativasMauTempo: [{ dia: 1, alternativa: 'Museus Capitolinos' }],
  checklist: [
    { categoria: 'documentos', texto: 'Passaporte válido', prazo: '2026-04-01' },
    { categoria: 'tecnologia', texto: 'Comprar eSIM', prazo: 'em breve' },
  ],
  documentosLembrete: [{ documento: 'Seguro de viagem', prazo: '2 semanas antes' }],
  riscos: [{ risco: 'Greve de transportes', probabilidade: 'media', impacto: 'alta', mitigacao: 'Ter alternativa de táxi' }],
  planosAlternativos: [{ cenario: 'Atraso de voo', oQueFazer: ['Pedir assistência à companhia'], direitos: 'Regulamento UE 261/2004', contactos: ['Companhia aérea'] }],
  contactosUteis: [{ nome: 'Emergência', telefone: '112' }, { nome: 'Embaixada de Portugal', telefone: '+39 06 1234' }],
  reservasSugeridas: [
    { tipo: 'atividade', descricao: 'Coliseu — bilhete com hora', quandoReservar: '2026-04-01', link: 'https://example.com/coliseu' },
    { tipo: 'hotel', descricao: 'Hotel Família, 3 noites', quandoReservar: '2 meses antes' },
  ],
}

export const brainRoma: import('@/lib/schemas/brain').BrainData = {
  insights: [
    { tipo: 'poupanca', titulo: 'Bilhete de 72 h compensa', texto: 'Com 6 viagens de metro por dia poupas cerca de 18 €.', acaoSugerida: 'Compra o bilhete na chegada.', pagina: 'transportes' },
    { tipo: 'alternativa', titulo: 'Fica em Termini', texto: 'Poupas 40 €/noite e 25 min por dia em deslocações.', pagina: 'hoteis' },
    { tipo: 'local_escondido', titulo: 'Giardino degli Aranci', texto: 'Vista gratuita ao pôr do sol, perto do Aventino.', pagina: 'geral' },
  ],
}
