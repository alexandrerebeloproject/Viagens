# Plano de Implementação — "Viagens": Consultor de Viagens Pessoal (gratuito)

> Documento destinado a ser executado por um modelo (Sonnet) numa sessão futura.
> Executa as fases **por ordem**. No fim de cada fase: corre `npm run build`, `npm test`, faz commit e só depois avança.
> Língua da interface e do conteúdo gerado: **Português de Portugal**.

---

## 0. Resumo e decisões de arquitetura

### Objetivo
Uma aplicação web pessoal (PWA instalável no telemóvel e no computador) que, a partir de um destino, datas, nº de viajantes e orçamento, gera um planeamento completo da viagem nas 10 vertentes pedidas (planeador, itinerário, hotéis, transportes, orçamento, experiências, segundo cérebro, dashboard, comparação de destinos, concierge total), guarda tudo localmente e funciona **offline durante a viagem**.

### Restrições que guiam a arquitetura
1. **Gratuita e de uso individual** → sem servidor próprio, sem base de dados na nuvem, sem custos de alojamento.
2. **Booking, Trivago, Skyscanner, Trainline, Omio, GetYourGuide não têm APIs públicas gratuitas** e proíbem scraping nos termos de utilização. Por isso:
   - A informação é obtida através de um **LLM com pesquisa web integrada** (Google Gemini com *Grounding with Google Search*, que tem nível gratuito), que pesquisa e cita essas e outras fontes públicas.
   - A app gera **links diretos pré-preenchidos** (deep links) para cada um desses sites (destino, datas, nº pessoas), para o utilizador confirmar preços reais e reservar lá.
   - Todos os preços são apresentados como **estimativas com data e fonte**, nunca como preços garantidos.
3. **Chave de API trazida pelo utilizador (BYOK)**: o utilizador cola a sua chave gratuita do Google AI Studio nas Definições; fica guardada só no navegador (IndexedDB). Opcionalmente suporta Anthropic Claude (pago) como fornecedor alternativo.
4. **APIs abertas e gratuitas sem chave** para dados objetivos: meteorologia, mapas, rotas, câmbio, dados de países.

### Stack
| Camada | Escolha | Motivo |
|---|---|---|
| Framework | **Vite + React 18 + TypeScript** | SPA estática, deploy grátis |
| UI | **Tailwind CSS** + **shadcn/ui** (Radix) + **lucide-react** | Componentes acessíveis, rápidos de montar |
| Estado/rotas | **React Router**, **Zustand** | Simples |
| Persistência | **Dexie (IndexedDB)** | Viagens, definições e cache offline |
| Validação | **Zod** (+ `zod-to-json-schema`) | Esquemas das respostas do LLM |
| LLM | **@google/genai** (Gemini, grátis); **@anthropic-ai/sdk** (opcional) | Pesquisa web com citações |
| Mapas | **Leaflet + react-leaflet**, tiles OpenStreetMap | Grátis, sem chave |
| Geocodificação | **Nominatim** (OSM) — máx. 1 pedido/seg, com cache | Grátis |
| Tempos de deslocação | **OSRM** público (`router.project-osrm.org`) a pé/carro; estimativa por distância para transportes públicos | Grátis |
| Meteorologia | **Open-Meteo** (previsão + clima histórico) | Grátis, sem chave |
| Câmbio | **Frankfurter** (`api.frankfurter.app`) | Grátis, BCE |
| Países | **REST Countries** | Moeda, língua, indicativo, tomadas |
| Gráficos | **Recharts** | Dashboard |
| Excel / Power BI | **ExcelJS** (xlsx com várias folhas, fórmulas e formatação) + CSV | |
| PDF | **jsPDF + jspdf-autotable** | Orçamento e plano completo |
| Calendário | geração de ficheiro **.ics** (sem biblioteca) | Importar no Google/Outlook |
| Offline/PWA | **vite-plugin-pwa** (Workbox) | Consulta durante a viagem |
| Testes | **Vitest** + **@testing-library/react**; **Playwright** (smoke) | |
| Deploy | **GitHub Pages** via GitHub Actions | Grátis |

> Nota para o executor: confirma na documentação atual do Google AI os nomes dos modelos Gemini e os limites do nível gratuito (mudam com frequência). O modelo por omissão deve ser configurável nas Definições (ex.: o "Flash" mais recente para rapidez/quota, o "Pro" para qualidade).

---

## 1. Estrutura de pastas alvo

```
/
├─ PLANO.md
├─ README.md                      # instruções de uso + como obter chave Gemini grátis
├─ index.html
├─ vite.config.ts                 # base: '/Viagens/' para GitHub Pages; PWA
├─ .github/workflows/deploy.yml
├─ public/ (ícones PWA, manifest)
└─ src/
   ├─ main.tsx, App.tsx, routes.tsx
   ├─ lib/
   │  ├─ db.ts                    # Dexie: trips, settings, cache, chat
   │  ├─ llm/
   │  │  ├─ provider.ts           # interface LLMProvider
   │  │  ├─ gemini.ts             # implementação com googleSearch grounding
   │  │  ├─ anthropic.ts          # implementação opcional (web_search tool)
   │  │  ├─ runModule.ts          # pipeline pesquisa → estruturação → validação
   │  │  └─ jsonRepair.ts         # extrair/reparar JSON
   │  ├─ prompts/                 # 1 ficheiro por módulo + system.ts
   │  ├─ schemas/                 # Zod: 1 ficheiro por módulo + common.ts
   │  ├─ apis/                    # openMeteo.ts, nominatim.ts, osrm.ts, frankfurter.ts, restCountries.ts
   │  ├─ deeplinks.ts             # URLs Booking/Skyscanner/Trainline/Omio/GYG/Trivago/Google Flights/Maps
   │  ├─ budget.ts                # cálculos determinísticos do orçamento
   │  ├─ export/                  # excel.ts, pdf.ts, csv.ts, ics.ts, powerbi.ts
   │  └─ format.ts                # moeda, datas (pt-PT)
   ├─ store/                      # zustand: tripStore, settingsStore
   ├─ components/
   │  ├─ ui/ (shadcn)
   │  ├─ TripForm.tsx, SourceList.tsx, PriceTag.tsx, DeepLinkButtons.tsx,
   │  ├─ MapView.tsx, ModuleRunner.tsx (estado: a gerar / erro / tentar de novo)
   │  └─ Disclaimer.tsx
   └─ pages/
      ├─ Home.tsx                 # lista de viagens + "Nova viagem" + "Comparar destinos"
      ├─ Settings.tsx             # chave API, modelo, moeda, perfil do viajante
      ├─ trip/
      │  ├─ TripLayout.tsx        # separadores por módulo
      │  ├─ Overview.tsx          # Módulo 1
      │  ├─ Itinerary.tsx         # Módulo 2
      │  ├─ Hotels.tsx            # Módulo 3
      │  ├─ Transport.tsx         # Módulo 4
      │  ├─ Budget.tsx            # Módulo 5
      │  ├─ Experiences.tsx       # Módulo 6
      │  ├─ Brain.tsx             # Módulo 7 (chat + insights)
      │  ├─ Dashboard.tsx         # Módulo 8
      │  └─ Concierge.tsx         # Módulo 10 (plano total + riscos + plano B)
      └─ Compare.tsx              # Módulo 9
```

---

## 2. Modelo de dados (src/lib/db.ts + schemas/common.ts)

```ts
TravelerProfile { tipo: 'solo'|'casal'|'familia'|'amigos'; adultos; criancas; idadesCriancas[];
                  interesses: string[]; ritmo: 'calmo'|'moderado'|'intenso';
                  mobilidadeReduzida: boolean; dieta?: string; nacionalidade: string /* p/ vistos, default 'PT' */ }

Trip { id; titulo; origem: string; destino: string; destinosExtra?: string[];
       dataInicio?: string; dataFim?: string; flexivel: boolean;
       orcamentoTotal?: number; moeda: 'EUR'|...; perfil: TravelerProfile;
       modules: Partial<Record<ModuleKey, ModuleResult<any>>>;
       bookings: Booking[]; checklist: ChecklistItem[]; notes: string; createdAt; updatedAt }

ModuleKey = 'overview'|'itinerary'|'hotels'|'transport'|'budget'|'experiences'|'brain'|'dashboard'|'concierge'
ModuleResult<T> { data: T; sources: Source[]; generatedAt: string; model: string; inputsHash: string }
Source { title; url; site?: string }
Money { min: number; max: number; moeda: string; nota?: string }   // usar sempre intervalos
Place { nome; morada?; lat?; lon?; bairro?; url? }
Booking { id; tipo: 'voo'|'hotel'|'comboio'|'autocarro'|'carro'|'atividade'|'restaurante'|'seguro'|'outro';
          descricao; data; hora?; referencia?; preco?; moeda?; link?; estado: 'por_reservar'|'reservado'|'pago'|'cancelado'; notas? }
ChecklistItem { id; categoria: 'documentos'|'saude'|'bagagem'|'reservas'|'dinheiro'|'tecnologia'|'outro'; texto; feito: boolean; prazo? }
Settings { provider: 'gemini'|'anthropic'; apiKey; model; moedaPreferida; idioma: 'pt-PT'; perfilPorOmissao }
```

- `inputsHash`: hash dos dados da viagem relevantes → mostrar aviso "dados alterados, regenerar?" quando difere.
- Dexie versão 1 com tabelas `trips`, `settings`, `cache` (chave = URL de API aberta, TTL), `chats` (por tripId).
- Exportar/Importar viagem em JSON (backup manual, já que não há nuvem).

---

## 3. Camada LLM (o "motor")

### 3.1 Interface
```ts
interface LLMProvider {
  research(prompt: string, opts: { system: string; signal?: AbortSignal }): Promise<{ text: string; sources: Source[] }>;
  structure<T>(text: string, schema: ZodType<T>, opts: { system: string }): Promise<T>;
  chat(messages: ChatMsg[], opts: { system: string; useSearch: boolean }): AsyncIterable<string>;
}
```

### 3.2 Pipeline `runModule(moduleKey, trip)` — em 2 passos
1. **Pesquisa (grounded)**: chamada ao Gemini com a ferramenta `googleSearch` ativa e o prompt do módulo. Recolher `groundingMetadata.groundingChunks` → `Source[]` (título + URL).
2. **Estruturação**: segunda chamada **sem** pesquisa, com `responseMimeType: 'application/json'` e `responseSchema` (gerado de Zod via `zod-to-json-schema`, simplificado ao subconjunto OpenAPI que o Gemini aceita), pedindo para converter o texto da pesquisa em JSON.
   - Motivo: em vários modelos Gemini não é possível combinar pesquisa e saída estruturada na mesma chamada. Se o modelo configurado suportar ambos, permitir modo de 1 passo (flag interna).
3. **Validação** com Zod `safeParse`. Se falhar: 1 nova tentativa enviando os erros de validação ao modelo; depois `jsonRepair`; se continuar a falhar, mostrar erro com botão "Tentar de novo" e o texto bruto da pesquisa (nunca perder o conteúdo).
4. **Pós-processamento determinístico** (código, não LLM): geocodificar locais sem coordenadas (Nominatim, com cache e 1 req/s), calcular tempos de deslocação (OSRM), converter moedas (Frankfurter), somar orçamentos (`budget.ts`), anexar deep links.
5. Guardar `ModuleResult` na viagem (Dexie).

- Tratar erros: chave inválida (401/403), quota esgotada (429 → mensagem clara "limite gratuito diário atingido, tenta mais tarde ou muda para o modelo Flash"), sem rede.
- Streaming de estado na UI: "A pesquisar fontes… / A organizar resultados… / A calcular rotas…".
- Módulos dependentes recebem como contexto o JSON dos módulos já gerados (ex.: itinerário recebe hotéis e atrações; orçamento recebe hotéis, transportes e itinerário) para manter coerência e poupar quota.

### 3.3 System prompt comum (`prompts/system.ts`)
Conteúdo essencial:
- "Atuas como consultor internacional de viagens. Respondes em português de Portugal."
- "Pesquisa preferencialmente em: Booking.com, Trivago, Skyscanner, Google Flights, Trainline, Omio, Rome2Rio, GetYourGuide, Civitatis, Viator, TripAdvisor, Google Maps, TheFork, Wikivoyage, sites oficiais de turismo, Portal das Comunidades / Conselhos aos Viajantes (MNE, para documentação e segurança de cidadãos portugueses), embaixadas, operadores de transporte locais."
- "Nunca inventes preços, horários, nomes de hotéis/restaurantes ou requisitos de documentação. Se não encontrares, diz 'não disponível nas fontes'. Apresenta preços como intervalos com moeda e indica a época a que se referem."
- "Sinaliza armadilhas para turistas, alternativas mais económicas e locais pouco conhecidos."
- Inclui sempre o perfil do viajante, datas, orçamento e moeda.

---

## 4. Esquemas e prompts por módulo

Para cada módulo criar `schemas/<modulo>.ts` (Zod) e `prompts/<modulo>.ts` (função `(trip, contexto) => string`). Abaixo os campos obrigatórios — correspondem exatamente aos pontos pedidos.

### Módulo 1 — Planeador Completo (`overview`)
`melhorEpoca {meses, porque, epocasEvitar}` · `duracaoRecomendada {dias, justificacao}` · `documentacao {itens[], vistos, saude/vacinas, fonte, disponivel: boolean}` · `orcamentoEstimado {economico: Money, intermedio: Money, porPessoaPorDia: Money}` · `transporteRecomendado {chegada, local}` · `recomendacoes {hoteis[], voos[], comboios[]}` (resumo; detalhe nos módulos 3/4) · `restaurantes[] {nome, tipo, precoMedio, bairro, porqueIr}` · `atracoesImperdiveis[] {nome, tempoVisita, preco, reservarAntecipado: boolean, dica}` · `experienciasLocais[]` · `custosMedios {refeicaoBarata, refeicaoMedia, cafe, agua, transportePublico, taxi km, cerveja, ...}` · `dicasSeguranca[]` · `dicasCulturais[]` (gorjetas, vestuário, horários, frases úteis) · `errosTuristas[]` · `itinerarioResumo[] {dia, titulo, destaques[]}`.
Complementar com dados determinísticos: clima médio por mês (Open-Meteo histórico/climate API), moeda/câmbio, língua, tomadas, indicativo (REST Countries).
UI: cartões por secção + gráfico de clima mensal + botão "Gerar itinerário detalhado →".

### Módulo 2 — Melhor Itinerário (`itinerary`)
Objetivo no prompt: **minimizar** tempo perdido, deslocações, filas e custos; **maximizar** experiências, conforto, tempo útil e qualidade. Agrupar atrações por proximidade geográfica (bairro) por dia; atrações com filas → primeira hora ou bilhete antecipado; respeitar dias/horas de fecho; ritmo do perfil.
Esquema: `dias[] { data?, numero, tema, zona, blocos[] { hora: "09:00", atividade, local: Place, duracaoMin, deslocacaoAnterior {modo, minutos, custo}, custo: Money, dicaFila?, reservaNecessaria, linkReserva? }, restaurantes { almoco[], jantar[] }, fotografia[] { local, melhorHora, dica }, custoDia: Money, planoChuva[] }`.
Pós-processamento: recalcular `deslocacaoAnterior.minutos` com OSRM (a pé se < 2 km, senão estimativa transporte) e sinalizar dias com > 90 min de deslocação.
UI: linha temporal por dia + mapa com os pontos do dia numerados e linha de percurso + total diário + exportar .ics.

### Módulo 3 — Melhores Hotéis (`hotels`)
Pedir 8–12 hotéis variados em preço e zona, privilegiando os melhores bairros para o perfil.
Esquema: `bairros[] {nome, perfil, pros, contras}` · `hoteis[] { nome, localizacao: Place, categoria (estrelas), precoMedioNoite: Money, avaliacao {nota, escala, fonte}, vantagens[], desvantagens[], distanciaAtracoes[] {atracao, km, minutosAPe}, acessoTransportes, perfilIdeal[], relacaoQualidadePreco (1-10) }` · `rankings { avaliacoes[], melhorPreco[], familias[], casais[] }` (listas de nomes ordenadas, com justificação curta).
Pós-processamento: geocodificar, recalcular distâncias às atrações do módulo 1/2 (haversine + OSRM a pé), deep links Booking/Trivago/Google Hotels por hotel com datas e nº pessoas.
UI: tabela ordenável + mapa hotéis vs atrações + separadores de ranking + filtro por preço.

### Módulo 4 — Transportes Inteligentes (`transport`)
Duas partes: **chegada** (origem → destino) e **mobilidade local**.
Esquema: `opcoes[] { modo: 'aviao'|'comboio'|'metro'|'autocarro'|'taxi'|'uber'|'aluguer_carro'|'caminhada', ambito: 'chegada'|'local', disponivel: boolean, precoMedio: Money, tempo, vantagens[], desvantagens[], conforto (1-5), seguranca (1-5), sustentabilidade (1-5, CO2 estimado kg), operadores[], dicas }` · `passesTuristicos[] {nome, preco, inclui, compensaSe}` · `aeroportoCentro[] {modo, tempo, preco}` · `recomendacoes[] { situacao (ex.: "do aeroporto ao hotel à noite", "dia com chuva", "família com bagagem", "orçamento mínimo"), melhorOpcao, porque }`.
Deep links: Skyscanner, Google Flights, Trainline, Omio, Rome2Rio, FlixBus, comparadores de aluguer.
UI: tabela comparativa com barras/estrelas por critério + cartões de recomendação por situação.

### Módulo 5 — Quanto Vai Custar (`budget`)
Usa como contexto hotéis, transportes, itinerário e experiências já gerados (se existirem).
Esquema: `categorias[] { categoria: 'voos'|'hoteis'|'refeicoes'|'transportes'|'entradas'|'seguros'|'compras'|'imprevistos', economico: {valor, detalhe}, intermedio: {valor, detalhe}, base: string /* ex. "3 noites × 85€" */ }` · `pressupostos[]` · `dicasPoupanca[]`.
**Cálculos em código** (`budget.ts`): totais por cenário, por pessoa, por dia, % por categoria, imprevistos = 10% (configurável), conversão de moeda, comparação com o orçamento do utilizador (alerta se excedido + sugestões de corte vindas do LLM).
Utilizador pode editar qualquer valor na tabela (os totais recalculam e a edição é guardada).
Exportações:
- **Excel** (`export/excel.ts`, ExcelJS): folha "Orçamento" com colunas Categoria | Detalhe | Económico | Intermédio, **fórmulas SUM reais**, formato moeda, cabeçalho a negrito, linha de totais, folha "Pressupostos".
- **PDF** (`export/pdf.ts`, jsPDF+autotable): título, dados da viagem, tabela dos 2 cenários, gráfico (imagem PNG do Recharts via canvas) opcional, pressupostos, data e aviso de estimativa.
- **CSV** para compatibilidade máxima.

### Módulo 6 — Experiências Únicas (`experiences`)
Esquema: `experiencias[] { nome, categoria: 'natureza'|'gastronomia'|'cultura'|'aventura'|'historia'|'vida_noturna'|'compras'|'bem_estar'|'familia', descricao, preco: Money, duracao, local: Place, ondeReservar, pontuacaoExperiencia (1-10), poucoConhecida: boolean }` · `melhorRelacaoPrecoExperiencia[]` (top 5 com justificação).
Cálculo em código: índice valor = pontuacaoExperiencia / log(preço médio + 10) para ordenar; destacar gratuitas.
Deep links GetYourGuide/Civitatis/Viator com pesquisa pelo nome.
UI: separadores por categoria + badge "joia escondida" + botão "Adicionar ao itinerário" (insere bloco num dia).

### Módulo 7 — Segundo Cérebro (`brain`)
Duas componentes:
1. **Insights proativos** (gerados após cada módulo, esquema `insights[] {tipo: 'poupanca'|'armadilha'|'alternativa'|'local_escondido'|'conflito'|'decisao', titulo, texto, acaoSugerida?}`): relaciona hotéis↔atrações (ex.: "o hotel X fica a 40 min das 4 atrações principais; o bairro Y poupa 2h/dia"), transportes↔horários (último metro, fechos), conflitos no itinerário (museu fechado à segunda), alternativas mais baratas, sempre com alternativa.
   Mais deteções em código: dia sobrecarregado, orçamento excedido, reserva antecipada necessária sem booking registado, documentos por tratar a < 30 dias.
2. **Chat contextual**: conversa com o LLM (com pesquisa) cujo system prompt inclui o resumo JSON de toda a viagem + perfil. Instrução: "Não respondas apenas ao que é perguntado: no fim de cada resposta sugere 1–3 decisões ou alternativas relevantes." Histórico guardado em Dexie. Botões rápidos: "Mais barato?", "Plano para chuva", "Bairro alternativo", "O que estou a esquecer?".
   O chat pode propor alterações (ex.: trocar hotel) — mostrar como sugestão com botão "Aplicar" que atualiza o módulo correspondente (só altera dados estruturados após confirmação do utilizador).

### Módulo 8 — Dashboard da Viagem (`dashboard`)
Sem LLM — agrega dados existentes:
- KPIs: orçamento total, custo diário, gasto previsto vs orçamento, nº reservas feitas/pendentes, dias até à partida.
- Mapa único com camadas (hotéis, atrações, restaurantes) e legenda.
- Gráfico de gastos por categoria (donut) e por dia (barras); tempo de deslocação por dia.
- Calendário (vista por dia com eventos do itinerário + reservas).
- Gestor de **Reservas** (CRUD de `Booking`, com deep links e estado).
- **Checklist** (gerada pelo módulo 10 / editável manualmente).
- Documentos necessários (do módulo 1) com estado.
- Contactos úteis: emergência local, embaixada/consulado de Portugal, hotel, seguradora (do LLM + edição manual).
- Previsão meteorológica real (Open-Meteo) se a viagem for nos próximos 16 dias.
Exportações:
- **Excel "Power BI ready"** (`export/powerbi.ts`): um ficheiro xlsx com tabelas planas e chaves (modelo em estrela): `Viagem`, `Dias`, `Atividades` (dia, hora, local, lat, lon, custo, categoria), `Hoteis` (lat, lon…), `Custos` (categoria, cenário, valor), `Reservas`, `Checklist`, `Contactos`, `Documentos`. Cada folha como Tabela Excel nomeada. Também ZIP de CSVs (JSZip).
- Incluir no README instruções curtas para importar no Power BI (Obter Dados → Excel → selecionar tabelas; usar lat/lon no visual Mapa).
- **.ics** com todo o itinerário e reservas.

### Módulo 9 — Comparar Destinos (`Compare.tsx`, fora de uma viagem)
Entrada: 2–5 destinos, mês da viagem, duração, perfil, orçamento.
Esquema: `destinos[] { nome, clima, seguranca, custo, gastronomia, transportes, hoteis, atracoes, facilidadeDeslocacao, vidaNoturna, praias, cultura, compras }` — cada critério `{ nota: 1-10, resumo }` + `custoDiarioEstimado: Money` · `rankings { familias[], casais[], soloTravel[], aventura[], luxo[], orcamentoReduzido[] }` com justificação.
Complementar: clima real do mês (Open-Meteo climate) para cada destino.
Cálculo em código: rankings ponderados com pesos por perfil (tabela de pesos em `schemas/compare.ts`), mostrados ao lado do ranking do LLM.
UI: tabela/heatmap destino × critério, gráfico radar (Recharts), rankings, botão "Planear viagem para este destino" (cria Trip).

### Módulo 10 — Planeamento Total / Concierge (`concierge`)
Botão principal na criação da viagem: **"Planear tudo"** — orquestra por ordem, mostrando progresso:
1. overview → 2. hotels → 3. transport → 4. experiences → 5. itinerary (com contexto dos anteriores) → 6. budget → 7. concierge extra → 8. insights (brain) → dashboard pronto.
- Respeitar limites de quota: pedidos em série com pequena pausa; se um passo falhar, continuar os seguintes e marcar o falhado para repetir.
Esquema extra do módulo concierge: `alternativasMauTempo[] {dia, alternativa}` · `checklist[] ChecklistItem` (documentos, saúde, bagagem adaptada ao clima, reservas com prazo, dinheiro/cartões, tecnologia/eSIM, seguro) · `documentosLembrete[] {documento, prazo}` · `riscos[] {risco, probabilidade, impacto, mitigacao}` · `planosAlternativos[] {cenario: 'atraso_voo'|'cancelamento_voo'|'greve'|'perda_bagagem'|'doenca'|'mau_tempo'|'overbooking_hotel'|..., oQueFazer[], direitos (ex.: Regulamento UE 261/2004), contactos}` · `contactosUteis[]` · `reservasSugeridas[] {tipo, descricao, quandoReservar, link}` → convertidas em `Booking` com estado `por_reservar`.
Saída final: página **"Plano de Viagem"** (vista de consulta, otimizada para telemóvel e offline): hoje/amanhã em destaque, itinerário do dia, reservas do dia, mapa, contactos, plano B. Exportar **PDF completo** (todos os módulos) e Excel completo.

---

## 5. Deep links (`src/lib/deeplinks.ts`)
Funções puras que recebem `{destino, origem, checkin, checkout, adultos, criancas}` e devolvem URL. Usar apenas parâmetros de pesquisa públicos; se o formato de um site mudar, cair para pesquisa genérica (`https://www.google.com/search?q=site:booking.com+<destino>`).
Sites: Booking.com (`/searchresults.html?ss=&checkin=&checkout=&group_adults=&group_children=`), Trivago (pesquisa por texto), Google Hotels, Skyscanner (`/transport/flights/{iataOrigem}/{iataDestino}/{yymmdd}/` quando houver IATA; senão página inicial), Google Flights (`/travel/flights?q=Flights to X from Y on DATE`), Trainline, Omio, Rome2Rio (`/map/{origem}/{destino}`), FlixBus, GetYourGuide (`/s/?q=`), Civitatis, Viator, TheFork, Google Maps (`/maps/search/?api=1&query=`, `/maps/dir/?api=1&origin=&destination=&travelmode=transit`).
Pedir ao LLM o código IATA dos aeroportos no módulo 1/4 para melhorar os links.
Testes unitários para cada função (codificação de caracteres, datas).

---

## 6. Fases de execução

### Fase 1 — Esqueleto (≈ fundação)
- `npm create vite@latest` (react-ts) na raiz, Tailwind, shadcn/ui, React Router, Zustand, Dexie, Vitest, ESLint/Prettier.
- Layout base responsivo (sidebar no desktop, tab bar no telemóvel), tema claro/escuro, Home, Settings (guardar chave/modelo, botão "Testar ligação").
- Dexie com esquema da secção 2; criar/editar/apagar viagem (`TripForm`); exportar/importar JSON.
- `vite-plugin-pwa` com manifest pt-PT e cache das rotas/estáticos.
- Workflow GitHub Pages (`base: '/Viagens/'`, `HashRouter` ou fallback 404.html para SPA).
- ✅ Critério: app abre, cria viagens, persiste após recarregar, build sem erros, deploy configurado.

### Fase 2 — Motor LLM + APIs abertas
- `provider.ts`, `gemini.ts` (research com googleSearch + extração de fontes; structure com responseSchema; chat em streaming), `runModule.ts`, `jsonRepair.ts`, tratamento de erros/quotas.
- `apis/*` com cache em Dexie (TTL: câmbio 12h, clima 24h, geocode 30 dias) e limitador 1 req/s para Nominatim (com `User-Agent`/`Referer` genérico da app, sem dados pessoais).
- `deeplinks.ts` + testes.
- Componentes `ModuleRunner`, `SourceList`, `PriceTag`, `DeepLinkButtons`, `Disclaimer`.
- ✅ Critério: testes unitários a `jsonRepair`, `deeplinks`, conversões; um "ping" ao Gemini funciona a partir das Definições.

### Fase 3 — Módulos 1, 3, 4 (informação base)
- Esquemas, prompts, páginas Overview, Hotels, Transport, com mapa (MapView reutilizável) e pós-processamento.
- ✅ Critério: com uma chave real, "Lisboa → Roma, 5 dias, casal" produz os 3 módulos válidos, com fontes clicáveis e mapa.

### Fase 4 — Módulos 6 e 2 (experiências e itinerário)
- Experiences com índice valor e "Adicionar ao itinerário".
- Itinerary com contexto dos módulos anteriores, OSRM, mapa por dia, plano chuva, exportar .ics.
- ✅ Critério: itinerário agrupado por zona, horários coerentes, alerta de dias com deslocação excessiva.

### Fase 5 — Módulo 5 (orçamento) + exportações
- `budget.ts` (100% testado), tabela editável, comparação com orçamento, gráficos.
- `export/excel.ts`, `export/pdf.ts`, `export/csv.ts`.
- ✅ Critério: Excel abre no Excel/LibreOffice com fórmulas a funcionar; PDF legível com acentos (usar fonte com suporte a pt, ex. embutir Roboto/Noto Sans no jsPDF).

### Fase 6 — Módulos 10 e 8 (concierge + dashboard)
- Orquestrador "Planear tudo" com barra de progresso e retoma de passos falhados.
- Concierge: riscos, planos B, checklist, reservas sugeridas.
- Dashboard: KPIs, mapa com camadas, gráficos, calendário, reservas CRUD, checklist, documentos, contactos, previsão real.
- `export/powerbi.ts` (xlsx em estrela + ZIP CSV), `export/ics.ts`, PDF completo.
- Página "Plano de Viagem" modo consulta (offline).
- ✅ Critério: uma viagem completa gerada de ponta a ponta; com o navegador offline, o plano e o dashboard continuam acessíveis (os mapas mostram tiles já em cache ou lista de locais como alternativa).

### Fase 7 — Módulo 7 (segundo cérebro)
- Insights (LLM + regras em código) mostrados no dashboard e em cada página.
- Chat contextual com streaming, ações rápidas, sugestões "Aplicar".
- ✅ Critério: o chat conhece os dados da viagem e propõe alternativas sem que se peça.

### Fase 8 — Módulo 9 (comparar destinos)
- Página Compare, heatmap, radar, rankings LLM + ponderados, "Planear este destino".

### Fase 9 — Polimento e qualidade
- Fornecedor Anthropic opcional (`anthropic.ts`, ferramenta web_search; cabeçalho `anthropic-dangerous-direct-browser-access: true` para chamadas no navegador).
- Acessibilidade (labels, contraste, teclado), estados vazios, skeletons, mensagens de erro em pt-PT.
- Playwright smoke test com respostas LLM simuladas (mock do provider via fixture JSON em `src/test/fixtures/`), para não depender de chave real.
- README completo: o que é, como obter chave gratuita no Google AI Studio, privacidade (tudo local; os pedidos vão diretamente do navegador ao Google), limitações (preços estimados, confirmar sempre nos sites oficiais; documentação de viagem confirmar no MNE/embaixada), como importar no Power BI, como fazer deploy.

---

## 7. Regras transversais para o executor
1. **Nunca** fazer scraping de Booking/Skyscanner/etc. nem usar APIs não oficiais; usar LLM com pesquisa + deep links.
2. Todos os valores monetários em intervalos `Money`, com fonte e data de geração visíveis; componente `Disclaimer` em hotéis, transportes, orçamento e documentação.
3. Cálculos (somas, conversões, distâncias, rankings ponderados) **sempre em código**, nunca confiar em contas do LLM.
4. A chave da API nunca é enviada a lado nenhum além do fornecedor LLM escolhido; nunca registar em consola.
5. Tudo editável pelo utilizador; regenerar um módulo não apaga edições manuais sem confirmação.
6. Mobile-first: o uso principal durante a viagem é no telemóvel.
7. Commits pequenos por fase, mensagens em português, `npm run build && npm test` verdes antes de cada commit.
8. Datas e moeda formatadas com `Intl` em `pt-PT`; moeda por omissão EUR.

## 8. Fora do âmbito (explicitamente)
- Reservas/pagamentos dentro da app (a app organiza e liga aos sites; a reserva é feita no site do fornecedor).
- Contas de utilizador, sincronização na nuvem, multi-utilizador.
- Preços em tempo real garantidos.

---

## 9. Prompt sugerido para iniciar a sessão de execução
> "Lê o ficheiro `PLANO.md` na raiz do repositório e implementa-o fase a fase, começando pela Fase 1. No fim de cada fase corre build e testes, faz commit e resume o que ficou feito antes de avançar para a fase seguinte."
