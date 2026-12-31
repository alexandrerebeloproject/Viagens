# Rabbelo's Travel — consultor de viagens pessoal (gratuito)

App web (PWA) para planear viagens para uma só pessoa: planeador completo, itinerário otimizado com mapa, hotéis, transportes, orçamento (com exportação para Excel e PDF), experiências, «segundo cérebro» com chat, dashboard (Excel pronto para Power BI), comparação de destinos e plano total em modo offline.

**Não há servidor nem conta.** Tudo fica no teu dispositivo (IndexedDB) e a app corre no navegador. Plano de desenvolvimento em [`PLANO.md`](PLANO.md). **Estado: Fases 1 a 10 concluídas** (a 10.ª é «Melhor semana»).

## Como funciona
1. Crias uma viagem (destino, datas, orçamento, perfil).
2. Cada módulo pede ao modelo de IA que **pesquise na web** e depois **estruture** o resultado; a app valida os dados e faz **em código** todas as contas (somas, câmbios, distâncias, rankings).
3. As ligações de reserva (Booking, Skyscanner, Trainline…) abrem diretamente com as tuas datas. **A app nunca faz scraping** nem reserva nada por ti.

## Melhor semana
Em «Melhor semana» indicas o período em que podes viajar (ex.: 4 semanas), a duração (ex.: 7 dias) e o destino. A app compara as datas de partida possíveis (no máximo 14, para poupar quota) e mostra as 3 mais baratas, com o custo total estimado (voos, hotel e restantes), o que pesa em cada data e ligações diretas (Skyscanner, Google Flights, Booking) com essas datas para confirmares os preços reais. **São estimativas** feitas pelo modelo com pesquisa na web (épocas, feriados, eventos), não preços em tempo real; as somas e o ranking são calculados pela app.

## Minhas escolhas
Cada opção sugerida (hotéis, transportes, passes, experiências, atrações, restaurantes e atividades do itinerário) tem uma caixa **«Escolher»**. O separador **Minhas escolhas** junta só o que escolheste: totais (por pessoa, por dia, por categoria), comparação com o orçamento sugerido e com o teu, e o preço de cada opção, editável quando souberes o real. Podes **adicionar opções tuas** (uma atração que a app não sugeriu, um hotel teu…), com o dia do itinerário se quiseres, e marcar **«Já reservado»**: isso tira também o aviso «Reservar…» dos insights. Hotéis contam por noite e por quarto (1 por cada 2 adultos); o resto, por pessoa ou para o grupo.

## Fontes e quota
- **Origem da informação:** cada resultado gerado mostra «Onde obtive esta informação»: os sites que o modelo citou na pesquisa e os serviços abertos usados pela app (clima, câmbio, mapas, rotas). Também as respostas do chat mostram as fontes. Sem pesquisa web não há sites citados e a app avisa que a informação vem só do conhecimento do modelo.
- **Quota Gemini:** a Google não deixa consultar a quota restante, por isso a página «Quota Gemini» conta o que esta app pediu neste dispositivo (pedidos, pesquisas, tokens), mostra quantas gerações deves ainda conseguir fazer e quando se repõe a quota (meia-noite do Pacífico). Os limites são valores de referência editáveis: confirma os da tua conta no [AI Studio](https://aistudio.google.com/usage).

## Privacidade
- Viagens, chats e definições ficam só no teu navegador. Para os guardares ou passares para outro dispositivo usa **Exportar/Importar** na página inicial.
- A chave de API fica no navegador e é enviada **apenas ao fornecedor de IA escolhido** (Google ou Anthropic), nunca a outro sítio. Nunca a coloques no código nem no repositório.
- Os pedidos de IA vão diretamente do navegador ao fornecedor. Para mapas, clima e câmbios são usados serviços abertos (OpenStreetMap/Nominatim/OSRM, Open-Meteo, RestCountries, Frankfurter), apenas com nomes de locais e coordenadas.
- «Limpar dados do site» no navegador apaga as viagens e a chave: exporta antes. A exportação inclui os ficheiros anexados.
- Ao escrever o destino e a origem, as sugestões de cidades vêm do Photon (`photon.komoot.io`, só o texto escrito).
- Só quando carregas em «Buscar preços», o nome do hotel, o destino, as datas e o número de pessoas (e idades das crianças) são enviados à trivago (`mcp.trivago.com`).

## Chave de API
**Google Gemini (gratuito, recomendado)**
1. Vai a <https://aistudio.google.com> → *Get API key* → *Create API key*.
2. Na app, abre **Definições**, cola a chave, carrega em **Carregar modelos** e escolhe um (ex.: `gemini-flash-latest`; `gemini-flash-lite-latest` se a quota apertar) e depois **Testar ligação**.

**Anthropic Claude (opcional, pago)**
1. Cria uma chave em <https://console.anthropic.com> (requer crédito).
2. Em **Definições → Fornecedor** escolhe *Anthropic Claude*, cola a chave e testa. A pesquisa na web usa a ferramenta `web_search` da Anthropic (tem custo por pesquisa; podes desligá-la). A app envia o cabeçalho `anthropic-dangerous-direct-browser-access` porque a chamada é feita do teu navegador com a tua própria chave.

Cada fornecedor guarda a sua chave e modelo; podes alternar sem voltar a colar nada.

Se aparecer «limite atingido»: espera um minuto, desliga a **Pesquisa na web** em Definições ou usa um modelo *lite*.

## Limitações (lê isto)
- Preços, horários e disponibilidade são **estimativas** obtidas de fontes públicas e podem estar desatualizados: confirma sempre nos sites oficiais antes de reservar.
- Requisitos de documentação, vistos e saúde: confirma no [Portal das Comunidades / Conselhos aos Viajantes](https://portaldascomunidades.mne.gov.pt) do MNE e na embaixada do país.
- O modelo pode errar. Cada resultado mostra as fontes e a data de geração; tudo é editável.
- Sem rede: mapas sem fundo e sem previsão do tempo nem novas gerações (o resto funciona, ver «Usar sem internet»).

## Desenvolver
```bash
npm install
npm run dev      # http://localhost:5173/Viagens/
npm test         # testes unitários e de componentes (Vitest)
npm run lint
npm run build
npm run e2e      # smoke test no navegador com IA e serviços simulados (precisa de build prévio e do Chromium do Playwright)
```
O smoke test (`e2e/smoke.mjs`) usa respostas simuladas em `src/test/fixtures/`, por isso não precisa de chave real.

## Deploy (GitHub Pages)
Em *Settings → Pages* escolhe *Source: GitHub Actions*. O workflow `.github/workflows/deploy.yml` corre os testes, compila e publica a cada push para `main`. Depois de uma atualização, faz `Ctrl+Shift+R` (às vezes duas vezes) por causa da cache da PWA.

## Power BI

No Dashboard, «Excel para Power BI» gera um `.xlsx` com uma Tabela Excel por folha (modelo em estrela): `Viagem`, `Dias`, `Atividades`, `Hoteis`, `Custos`, `Reservas`, `Checklist`, `Documentos` e `Contactos`. Só aparecem as tabelas para as quais já há dados. Em alternativa, «ZIP de CSV» dá um CSV por tabela.

1. Power BI Desktop → **Obter dados → Excel** e escolhe o ficheiro `…-powerbi.xlsx`.
2. Seleciona todas as tabelas e carrega.
3. Em **Modelo**, liga `Viagem[IdViagem]` às outras tabelas por `IdViagem` e `Dias[IdDia]` a `Atividades[IdDia]`.
4. Usa os campos `Lat` e `Lon` (de `Atividades` e `Hoteis`) no visual **Mapa**.

## Usar sem internet

O plano de viagem, o dashboard e os módulos já gerados ficam guardados no dispositivo (IndexedDB) e a app é uma PWA: depois de abrires a app uma vez com ligação, abre sem rede. O separador **Guia offline** é a vista de consulta para o dia a dia. Sem rede, os mapas aparecem sem o fundo (os pontos e a lista de locais continuam disponíveis), e a previsão do tempo e novas gerações precisam de ligação.

## Gerar tudo, estado «a gerar» e Resumo

- **Gerar tudo**: botão no cabeçalho da viagem e no Resumo. Gera por ordem (Planeador → … → Insights), um módulo de cada vez e com pausa, só o que falta ou está desatualizado. A geração individual em cada aba continua igual.
- **«A gerar» persistente**: as gerações correm num estado global (`src/store/generationStore.ts`), por isso a mensagem de progresso, o botão Cancelar e o ícone na aba mantêm-se ao mudar de aba e voltar; há ainda uma faixa visível em todas as abas.
- **Resumo**: dados da viagem, estado de cada módulo (gerado / desatualizado / por gerar), dinheiro (orçamento, escolhas, reservas), essencial do destino, avisos e previsão do tempo.

## Preferências de pesquisa (Planeador e Hotéis)

Nestas duas abas há um bloco «Preferências de pesquisa» (perto do centro histórico, do aeroporto, da estação de comboio… ou texto livre). Entram no pedido como condição obrigatória, para a app descartar opções que não as cumprem. Aplicam-se na próxima geração; alterá-las marca o módulo como «desatualizado».

## Em viagem (plano final + ficheiros)

Em «Minhas escolhas», o botão **Concluir plano** copia as escolhas para a aba **Em viagem** (barra lateral). Aí o plano só se edita à mão (nome, data, hora, local, nº de reserva, preço, notas, «reservado», adicionar/remover itens): nunca é gerado nem substituído pela IA. Voltar a clicar só **acrescenta** escolhas novas e não mexe no que já lá está. Cada item e o plano em geral aceitam ficheiros (PDF, imagens…: bilhetes, faturas), guardados **apenas neste browser** (IndexedDB) e disponíveis sem internet. A cópia de segurança (Exportar na lista de viagens) inclui estes ficheiros.

## Roteiro com várias cidades

Em «Nova viagem» → **Várias cidades (roteiro)**: indicas a origem, as datas, e para cada cidade o intervalo de dias (ex.: Milão 1–3, Veneza 3–5, Como 5–9; o dia em que sais de uma pode ser o dia em que chegas à seguinte) e se voltas à origem. Cada cidade passa a ter o seu plano completo (hotéis, transportes, atrações, itinerário, orçamento, «Minhas escolhas», «Em viagem»), com origem e datas encadeadas automaticamente. A barra «Roteiro» permite saltar entre a visão geral, a comparação de ligações e cada cidade.
- **Avião vs comboio**: para cada deslocação (incluindo a ida e o regresso) compara tempo porta a porta, preço por pessoa, prós e contras, indica a mais barata, a mais rápida e a recomendada, e quanto se poupa; com links para Skyscanner, Google Flights, Trainline, Omio e Rome2Rio.
- **Gerar roteiro completo**: gera o que falta em todas as cidades (uma de cada vez) e depois as ligações. São cerca de 8 pedidos por cidade + 1, por isso pode esgotar a quota gratuita diária; podes gerar por cidade.
- O orçamento do roteiro soma o orçamento de cada cidade e as ligações recomendadas (pode contar algum transporte de chegada duas vezes).

Na visão geral do roteiro, **Concluir plano do roteiro** junta num só plano da aba «Em viagem» as escolhas de todas as cidades e as ligações recomendadas entre elas (cada item mostra a sua cidade). Funciona como o plano de uma cidade: só se edita à mão, aceita ficheiros, e voltar a clicar só acrescenta o que é novo.

## Novo visual

Redesenho só visual (a lógica e as funcionalidades são as mesmas): paleta oceano + areia + pôr do sol, letra Fraunces (títulos) e Plus Jakarta Sans (texto), instaladas na própria app (funciona offline); capas com a foto do destino (Wikipédia, sem chave; se não houver ligação ou foto, mostra uma paisagem ilustrada); animações suaves (desligam-se com «reduzir movimento» do sistema); janelas de confirmação/aviso da própria app em vez das do browser; sons curtos e suaves ao toque, gerados no momento (botão «Sons» na barra lateral para desligar). Pedido de rede novo: `pt.wikipedia.org`/`en.wikipedia.org` (só o nome da cidade) e `upload.wikimedia.org` para as fotos.

## Landing, fundo e mapa da rota

- **Página inicial** (`#/`): foto de paisagem em ecrã inteiro, título grande, resumo dos teus números e barra de pesquisa (origem, destino, datas, viajantes) que abre «Nova viagem» já preenchida. A lista de viagens passou para `#/viagens`.
- **Fundo da app**: o lago de montanha (`src/assets/fundo.jpg`) no topo, dissolvido no creme; paleta bege/creme com acento bronze (tema claro por omissão; o escuro usa castanho-café).
- **«As minhas viagens»**: mapa escuro com um fio dourado animado da origem ao destino da viagem escolhida (num roteiro, passa por todas as cidades). O mapa é desenhado pela própria app (contornos de `world-atlas`, sem mosaicos); as coordenadas vêm do Nominatim e ficam em cache.

## Hotéis ao estilo Booking/Trivago

- **Total da estadia** em cada hotel (preço por noite × noites × quartos, 1 quarto por cada 2 adultos), além do preço por noite.
- **Filtros**: preço mínimo e máximo, estrelas, nota mínima, bairro, tipo, pequeno-almoço incluído, cancelamento gratuito e «só guardados».
- **Mapa com preços**: cada hotel aparece com o preço no pino; tocar no pino leva ao cartão e passar o rato num cartão destaca o pino.
- **Comparar lado a lado** até 4 hotéis (preço, total, nota, bairro, transportes, prós e contras).
- **Guardar ♡** (para decidir depois, não conta para o orçamento) é diferente de **Escolher** (entra em «Minhas escolhas»).
- **Vi o preço real**: escreve o preço que encontraste no site; passa a ser usado no total, na ordenação e ao escolher.
- **Comparar preços entre sites**: em cada hotel (e em «Procurar um hotel»), abre Booking, Trivago, Google Hotéis, Expedia, Hotels.com ou o site do hotel, escreve o preço que vês (por noite ou total da estadia) e a app assinala o mais barato e quanto poupas. «Preços que já comparaste» junta todos os hotéis numa tabela. Se mudares as datas ou o número de pessoas, os preços deixam de contar.
- **Buscar preços** (em cada hotel ou em todos): a app pede à [trivago](https://mcp.trivago.com) os preços reais para as tuas datas (Booking.com e outros sites), com ligação para a oferta e condições (pequeno-almoço, cancelamento). Não precisa de chave. Com crianças, pede as idades. O serviço é gratuito mas não tem garantias: pode mudar ou falhar, e os termos da trivago limitam o uso a pessoal e não comercial (para vender a app é preciso autorização deles).
- **TripAdvisor e mapa** em cada hotel.
- **Tendência**: cada vez que regeneras, a app guarda a estimativa e mostra ↑/↓ face à anterior.

## Navegação

Os separadores da viagem estão agrupados por fase: **Planear** (Resumo, Planeador, Itinerário), **Reservar** (Hotéis, Transportes, Experiências), **Dinheiro** (Orçamento, Minhas escolhas), **Análise** (Segundo cérebro, Dashboard) e **Levar** (Plano total, Guia offline). No telemóvel a barra desliza na horizontal. «Apagar» está no menu «⋯» do cabeçalho.

## Durante a viagem

- **Despesas** (Em viagem): regista o que gastas, em qualquer moeda; a app converte e compara com o orçamento.
- **Prazos**: cada item do plano final aceita «Cancelamento grátis até»; a app avisa nos 7 dias anteriores e lembra o check-in online dos voos.
- **Calendário com lembretes (.ics)**: itens com data, check-in (24 h antes) e prazos de cancelamento, com alarme.
- **Sugestões de bagagem** (Dashboard): com base na previsão do tempo ou no clima médio do mês, para juntar à checklist.

## Dados, partilha e lembretes

- **Dados:** a app pede ao browser armazenamento permanente, lembra de fazer cópias de segurança e, no Chrome/Edge do computador, pode manter uma cópia automática num ficheiro à escolha.
- **Partilha:** o plano final pode ser enviado como texto, PDF ou link só de leitura (o plano vai comprimido no próprio link).
- **Lembretes:** voos, cancelamentos e check-out aparecem na app; as notificações do sistema só surgem com a app aberta (para alarmes, usa o `.ics`).
- **Quota:** uma pesquisa exatamente igual é reaproveitada durante 3 dias; «Regenerar» pesquisa sempre de novo.

