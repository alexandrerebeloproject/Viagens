import type { BestWeekData } from '@/lib/schemas/bestWeek'

const m = (min: number, max: number) => ({ min, max, moeda: 'EUR' })
// Janela 2027-05-01..2027-05-28, 7 dias, passo 7 → partidas 05-01, 05-08, 05-15, 05-22
export const bestWeekFixture: BestWeekData = {
  janelas: [
    { inicio: '2027-05-01', voos: m(300, 400), hoteis: m(500, 600), restantes: m(300, 300), fatores: ['Feriado em Itália'] },
    { inicio: '2027-05-08', voos: m(200, 240), hoteis: m(400, 440), restantes: m(280, 320), fatores: ['Época baixa'] },
    { inicio: '2027-05-15', voos: m(210, 230), hoteis: m(410, 430), restantes: m(290, 310), fatores: ['Voo a meio da semana'] },
    { inicio: '2027-05-22', voos: m(500, 700), hoteis: m(700, 900), restantes: m(300, 300), fatores: ['Festival'] },
  ],
  pressupostos: ['2 pessoas, quarto duplo 3★'],
  dicas: ['Parte a uma terça-feira'],
}
