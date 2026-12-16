import { TTL, cached, getJson } from './cache'

export interface CountryInfo {
  nome: string
  codigo: string
  capital?: string
  moedas: { codigo: string; nome: string; simbolo?: string }[]
  linguas: string[]
  indicativo?: string
  fusosHorarios: string[]
}

interface RawCountry {
  name: { common: string }
  cca2: string
  capital?: string[]
  currencies?: Record<string, { name: string; symbol?: string }>
  languages?: Record<string, string>
  idd?: { root?: string; suffixes?: string[] }
  timezones?: string[]
}

export function parseCountry(c: RawCountry): CountryInfo {
  return {
    nome: c.name.common,
    codigo: c.cca2,
    capital: c.capital?.[0],
    moedas: Object.entries(c.currencies ?? {}).map(([codigo, v]) => ({ codigo, nome: v.name, simbolo: v.symbol })),
    linguas: Object.values(c.languages ?? {}),
    indicativo: c.idd?.root ? c.idd.root + (c.idd.suffixes?.length === 1 ? c.idd.suffixes[0] : '') : undefined,
    fusosHorarios: c.timezones ?? [],
  }
}

const FIELDS = 'name,cca2,capital,currencies,languages,idd,timezones'

/** Procura um país por nome (em inglês ou nome nativo) ou código ISO-2. */
export async function getCountry(nameOrCode: string): Promise<CountryInfo | undefined> {
  const q = nameOrCode.trim()
  if (!q) return undefined
  const isCode = /^[A-Za-z]{2}$/.test(q)
  const url = isCode
    ? `https://restcountries.com/v3.1/alpha/${q}?fields=${FIELDS}`
    : `https://restcountries.com/v3.1/name/${encodeURIComponent(q)}?fields=${FIELDS}`
  try {
    const r = await cached(`country:${q.toLowerCase()}`, TTL.pais, async () => {
      const j = await getJson<RawCountry | RawCountry[]>(url)
      return parseCountry(Array.isArray(j) ? j[0] : j)
    })
    return r
  } catch {
    return undefined
  }
}
