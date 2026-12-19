import { describe, expect, it } from 'vitest'
import * as d from './deeplinks'

const p = { destino: 'São Paulo, Brasil', origem: 'Lisboa', checkin: '2026-05-01', checkout: '2026-05-05', adultos: 2, criancas: 1, iataOrigem: 'LIS', iataDestino: 'GRU' }

describe('deeplinks', () => {
  it('Booking codifica acentos e leva datas e pessoas', () => {
    const u = new URL(d.bookingUrl(p))
    expect(u.hostname).toBe('www.booking.com')
    expect(u.searchParams.get('ss')).toBe('São Paulo, Brasil')
    expect(u.searchParams.get('checkin')).toBe('2026-05-01')
    expect(u.searchParams.get('checkout')).toBe('2026-05-05')
    expect(u.searchParams.get('group_adults')).toBe('2')
    expect(u.searchParams.get('group_children')).toBe('1')
  })
  it('Booking sem datas não inclui checkin/checkout', () => {
    const u = new URL(d.bookingUrl({ destino: 'Roma' }))
    expect(u.searchParams.has('checkin')).toBe(false)
    expect(u.searchParams.get('group_adults')).toBe('2')
  })
  it('Skyscanner usa IATA em minúsculas e datas AAMMDD', () => {
    expect(d.skyscannerUrl(p)).toBe('https://www.skyscanner.pt/transporte/voos/lis/gru/260501/260505/?adultsv2=2&childrenv2=')
    expect(d.toSkyscannerDate('2026-12-09')).toBe('261209')
  })
  it('Skyscanner sem IATA cai para a página inicial', () => {
    expect(d.skyscannerUrl({ destino: 'Roma' })).toBe('https://www.skyscanner.pt/')
  })
  it('Skyscanner só ida omite data de regresso', () => {
    expect(d.skyscannerUrl({ ...p, checkout: undefined, criancas: 0 })).toBe('https://www.skyscanner.pt/transporte/voos/lis/gru/260501/?adultsv2=2')
  })
  it('Google Flights e Rome2Rio', () => {
    expect(decodeURIComponent(d.googleFlightsUrl(p))).toContain('Voos de Lisboa para São Paulo, Brasil em 2026-05-01 regresso 2026-05-05')
    expect(d.rome2rioUrl(p)).toBe('https://www.rome2rio.com/map/Lisboa/S%C3%A3o%20Paulo%2C%20Brasil')
    expect(d.rome2rioUrl({ destino: 'Roma' })).toBe('https://www.rome2rio.com/')
  })
  it('Maps (pesquisa e direções)', () => {
    expect(d.mapsSearchUrl('Torre Eiffel & arredores')).toContain('query=Torre%20Eiffel%20%26%20arredores')
    const u = new URL(d.mapsDirectionsUrl('A b', 'C/d'))
    expect(u.searchParams.get('origin')).toBe('A b')
    expect(u.searchParams.get('destination')).toBe('C/d')
    expect(u.searchParams.get('travelmode')).toBe('transit')
  })
  it('atividades e restaurantes escapam o texto', () => {
    expect(d.activityLinks('tour & vinho').map((l) => l.id)).toEqual(['gyg', 'civitatis', 'viator'])
    expect(d.getYourGuideUrl('a b&c')).toBe('https://www.getyourguide.pt/s/?q=a%20b%26c')
    expect(d.restaurantLinks('sushi').length).toBe(3)
  })
  it('TripAdvisor: pesquisa por nome em atrações, restaurantes e hotéis', () => {
    expect(d.tripAdvisorUrl('Duomo & Terraços Milão')).toBe('https://www.tripadvisor.pt/Search?q=Duomo%20%26%20Terra%C3%A7os%20Mil%C3%A3o')
    expect(d.restaurantLinks('Da Enzo Roma').map((l) => l.id)).toEqual(['thefork', 'tripadvisor', 'maps'])
    expect(d.hotelLinks(p).map((l) => l.id)).toContain('tripadvisor')
  })
  it('conjuntos de links têm URLs https válidos', () => {
    for (const l of [...d.hotelLinks(p), ...d.flightLinks(p), ...d.groundTransportLinks(p)]) {
      expect(new URL(l.url).protocol).toBe('https:')
    }
  })
  it('modeLinks devolve links para cada modo', () => {
    const p = { destino: 'Milão', origem: 'Porto', checkin: '2026-05-01', checkout: '2026-05-05' }
    for (const m of ['aviao', 'comboio', 'autocarro', 'metro', 'taxi', 'uber', 'aluguer_carro', 'caminhada']) {
      expect(d.modeLinks(m, 'chegada', p).length).toBeGreaterThan(0)
      expect(d.modeLinks(m, 'local', p).length).toBeGreaterThan(0)
    }
    // sem datas no texto da pesquisa: o Google não encontra nada quando as datas vão na pesquisa
    expect(d.modeLinks('comboio', 'chegada', p)[0].url).not.toContain('2026')
    expect(d.modeLinks('comboio', 'chegada', p)[0].url).toContain('thetrainline.com')
  })
  it('Expedia, Hotels.com e Trivago usam moradas que existem', () => {
    const lp = { destino: 'Six Senses Douro Valley, Lamego', checkin: '2026-12-27', checkout: '2026-12-28', adultos: 2 }
    expect(d.expediaUrl(lp)).toMatch(/^https:\/\/www\.expedia\.com\/Hotel-Search\?/)
    expect(d.expediaUrl(lp)).toContain('startDate=2026-12-27')
    expect(d.hotelsComUrl(lp)).toMatch(/^https:\/\/www\.hotels\.com\/Hotel-Search\?/)
    expect(d.trivagoUrl(lp)).not.toContain('site%3A')
    expect(d.trivagoUrl(lp)).not.toContain('2026')
    expect(d.trivagoUrl(lp)).toContain('trivago')
  })
  it('ticketLinks inclui nome e destino', () => {
    const l = d.ticketLinks('MilanoCard', 'Milão')
    expect(l.length).toBe(4)
    expect(l.every((x) => decodeURIComponent(x.url).includes('MilanoCard Milão'))).toBe(true)
  })
  it('ticketLinks põe o site oficial primeiro só se for https válido', () => {
    expect(d.ticketLinks('X', 'Y', 'https://www.trenord.it/pt')[0].id).toBe('site-oficial')
    expect(d.ticketLinks('X', 'Y', 'http://inseguro.com')[0].id).toBe('oficial')
    expect(d.ticketLinks('X', 'Y', 'javascript:alert(1)')[0].id).toBe('oficial')
    expect(d.ticketLinks('X', 'Y', 'lixo')[0].id).toBe('oficial')
  })
  it('hotelUrl aponta ao hotel com datas', () => {
    const u = decodeURIComponent(d.hotelUrl('Hotel Scala', { destino: 'Milão', checkin: '2026-05-01', checkout: '2026-05-05' }))
    expect(u).toContain('ss=Hotel+Scala,+Milão')
    expect(u).toContain('checkin=2026-05-01')
  })
  it('monumentUrl usa o site oficial https ou cai para pesquisa', () => {
    expect(d.monumentUrl('Duomo', 'Milão', 'https://www.duomomilano.it/pt/')).toBe('https://www.duomomilano.it/pt/')
    expect(d.monumentUrl('Duomo', 'Milão', 'javascript:x')).toContain('google.com/search')
    expect(decodeURIComponent(d.monumentUrl('Duomo', 'Milão'))).toContain('Duomo Milão site oficial')
  })
})
