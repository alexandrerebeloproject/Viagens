import { describe, expect, it } from 'vitest'
import { buildIcs, escapeIcs, foldLine } from './export/ics'
import { CATEGORIA_LABEL, addToItinerary, groupByCategoria, isGratis, parseDuracaoMin, sortByValue, topValue, valueIndex } from './experiencesView'
import { custoTotalDias, dataDoDia, deslocacaoTotalMin, diaSobrecarregado, encontrarConflitos, formatHora, ordenarBlocos, parseHora, proximaHoraLivre } from './itineraryView'
import { ExperiencesSchema } from './schemas/experiences'
import { ItinerarySchema } from './schemas/itinerary'
import { experiencesRoma, itineraryRoma } from '@/test/fixtures/roma'

describe('fixtures validam os esquemas', () => {
  it('experiências e itinerário', () => {
    expect(ExperiencesSchema.safeParse(experiencesRoma).success).toBe(true)
    expect(ItinerarySchema.safeParse(itineraryRoma).success).toBe(true)
  })
  it('rejeita categoria desconhecida e pontuação fora de 1-10', () => {
    const e = experiencesRoma.experiencias[0]
    expect(ExperiencesSchema.safeParse({ experiencias: [{ ...e, categoria: 'futebol' }] }).success).toBe(false)
    expect(ExperiencesSchema.safeParse({ experiencias: [{ ...e, pontuacaoExperiencia: 11 }] }).success).toBe(false)
  })
})

describe('horas', () => {
  it('parseHora / formatHora', () => {
    expect(parseHora('09:30')).toBe(570)
    expect(parseHora('9h05')).toBe(545)
    expect(parseHora('25:00')).toBeUndefined()
    expect(parseHora('abc')).toBeUndefined()
    expect(formatHora(570)).toBe('09:30')
    expect(formatHora(24 * 60 + 5)).toBe('00:05')
  })
  it('dataDoDia atravessa meses e anos', () => {
    expect(dataDoDia('2026-05-01', 1)).toBe('2026-05-01')
    expect(dataDoDia('2026-05-30', 3)).toBe('2026-06-01')
    expect(dataDoDia('2026-12-31', 2)).toBe('2027-01-01')
    expect(dataDoDia(undefined, 1)).toBeUndefined()
  })
})

describe('itinerário: deslocação e conflitos', () => {
  const [d1, d2] = itineraryRoma.dias
  it('soma deslocações e sinaliza dias acima de 90 min', () => {
    expect(deslocacaoTotalMin(d1)).toBe(25)
    expect(diaSobrecarregado(d1)).toBe(false)
    expect(deslocacaoTotalMin(d2)).toBe(95)
    expect(diaSobrecarregado(d2)).toBe(true)
    expect(diaSobrecarregado(d2, 100)).toBe(false)
  })
  it('dia coerente não tem conflitos', () => expect(encontrarConflitos(d1)).toEqual([]))
  it('deteta sobreposição considerando o tempo de deslocação', () => {
    const c = encontrarConflitos(d2)
    expect(c).toHaveLength(1)
    expect(c[0].tipo).toBe('sobreposicao')
    expect(c[0].mensagem).toContain('Museus do Vaticano')
    expect(c[0].mensagem).toContain('11:30')
  })
  it('deteta horas inválidas e atividades que passam da meia-noite', () => {
    const d = { ...d1, blocos: [{ ...d1.blocos[0], hora: '99:99' }, { ...d1.blocos[1], hora: '23:00', duracaoMin: 120 }] }
    expect(encontrarConflitos(d).map((c) => c.tipo)).toEqual(['hora_invalida', 'noite'])
  })
  it('proximaHoraLivre', () => {
    expect(proximaHoraLivre(d1)).toBe('16:15') // 14:00 + 120 + 15
    expect(proximaHoraLivre({ ...d1, blocos: [] })).toBe('09:00')
  })
  it('ordenarBlocos ordena por hora', () => {
    const d = ordenarBlocos({ ...d1, blocos: [d1.blocos[2], d1.blocos[0]] })
    expect(d.blocos.map((b) => b.hora)).toEqual(['09:00', '14:00'])
  })
  it('custo total soma os dias', () => expect(custoTotalDias(itineraryRoma)).toEqual({ min: 130, max: 190 }))
})

describe('experiências: índice de valor', () => {
  const [gratis, caro, medio, catacumbas] = experiencesRoma.experiencias
  it('gratuita com boa pontuação vence a cara', () => {
    expect(isGratis(gratis)).toBe(true)
    expect(isGratis(caro)).toBe(false)
    expect(valueIndex(gratis)).toBeGreaterThan(valueIndex(caro))
    expect(valueIndex(gratis)).toBeCloseTo(8 / Math.log(10), 1)
  })
  it('ordena por valor e não altera a lista original', () => {
    const lista = [caro, medio, gratis, catacumbas]
    expect(sortByValue(lista).map((e) => e.nome)).toEqual([gratis.nome, catacumbas.nome, medio.nome, caro.nome])
    expect(lista[0]).toBe(caro)
  })
  it('topValue junta o motivo do modelo pelo nome', () => {
    const t = topValue(experiencesRoma, 2)
    expect(t).toHaveLength(2)
    expect(t[0].exp.nome).toBe(gratis.nome)
    expect(t[0].motivo).toBe('Grátis e memorável.')
    expect(t[1].motivo).toBeUndefined()
  })
  it('agrupa por categoria', () => {
    const g = groupByCategoria(experiencesRoma.experiencias)
    expect(Object.keys(g).sort()).toEqual(['gastronomia', 'historia', 'natureza'])
    expect(g.gastronomia?.map((e) => e.nome)).toEqual([medio.nome, caro.nome])
    expect(CATEGORIA_LABEL.vida_noturna).toBe('Vida noturna')
  })
  it('parseDuracaoMin', () => {
    expect(parseDuracaoMin('2h')).toBe(120)
    expect(parseDuracaoMin('1h30')).toBe(90)
    expect(parseDuracaoMin('3 horas')).toBe(180)
    expect(parseDuracaoMin('45 min')).toBe(45)
    expect(parseDuracaoMin('2-3 h')).toBe(150)
    expect(parseDuracaoMin('1,5 h')).toBe(90)
    expect(parseDuracaoMin('uma tarde')).toBe(90)
  })
})

describe('addToItinerary', () => {
  const [gratis, caro] = experiencesRoma.experiencias
  it('insere no dia certo, depois do último bloco, sem alterar o original', () => {
    const novo = addToItinerary(itineraryRoma, 1, caro, 'Roma')
    const d1 = novo.dias[0]
    expect(d1.blocos).toHaveLength(4)
    const b = d1.blocos.at(-1)!
    expect(b).toMatchObject({ atividade: caro.nome, hora: '16:15', duracaoMin: 180, reservaNecessaria: true })
    expect(b.linkReserva).toContain('getyourguide.pt')
    expect(novo.dias[1]).toBe(itineraryRoma.dias[1]) // outro dia intacto
    expect(itineraryRoma.dias[0].blocos).toHaveLength(3) // original intacto
  })
  it('não marca reserva se "sem reserva" e respeita a hora pedida (ordenando)', () => {
    const novo = addToItinerary(itineraryRoma, 1, gratis, 'Roma', '8:00')
    const b = novo.dias[0].blocos[0]
    expect(b).toMatchObject({ atividade: gratis.nome, hora: '08:00', reservaNecessaria: false })
    expect(b.linkReserva).toBeUndefined()
  })
  it('dia inexistente não altera nada', () => {
    expect(addToItinerary(itineraryRoma, 9, gratis, 'Roma').dias.map((d) => d.blocos.length)).toEqual([3, 3])
  })
})

describe('.ics', () => {
  it('escapa vírgulas, pontos-e-vírgulas, barras e quebras de linha', () => {
    // entrada: a,b;c\d<quebra de linha>e   →   saída: a\,b\;c\\d\ne (barra + n literais)
    expect(escapeIcs('a,b;c\\d\ne')).toBe(String.raw`a\,b\;c\\d\ne`)
  })
  it('dobra linhas longas a 75 octetos sem partir caracteres', () => {
    const l = 'SUMMARY:' + 'ã'.repeat(100)
    const f = foldLine(l)
    const partes = f.split('\r\n')
    expect(partes.length).toBeGreaterThan(1)
    for (const p of partes) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75)
    expect(f.replace(/\r\n /g, '')).toBe(l)
    expect(foldLine('curta')).toBe('curta')
  })
  it('gera eventos com data, hora local, UID estável e CRLF', () => {
    const ics = buildIcs({ tripId: 't1', titulo: 'Roma; 2026', dataInicio: '2026-05-01', itinerario: itineraryRoma, agora: new Date('2026-01-02T03:04:05Z') })
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(6)
    expect(ics).toContain('DTSTAMP:20260102T030405Z')
    expect(ics).toContain('DTSTART:20260501T090000')
    expect(ics).toContain('DTEND:20260501T113000')
    expect(ics).toContain('DTSTART:20260502T083000') // dia 2
    expect(ics).toContain('UID:t1-d1-b0@viagens')
    expect(ics).toContain(String.raw`X-WR-CALNAME:Roma\; 2026`)
    expect(ics).toContain('SUMMARY:Coliseu')
    expect(ics).toContain('Reserva necessária')
    expect(ics).not.toMatch(/[^\r]\n/)
  })
  it('ignora blocos com hora inválida', () => {
    const it = { ...itineraryRoma, dias: [{ ...itineraryRoma.dias[0], blocos: [{ ...itineraryRoma.dias[0].blocos[0], hora: 'xx' }] }] }
    expect(buildIcs({ tripId: 't', titulo: 'x', dataInicio: '2026-05-01', itinerario: it }).match(/BEGIN:VEVENT/g)).toBeNull()
  })
})
