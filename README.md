# Viagens — consultor de viagens pessoal (gratuito)

App web (PWA) para planear viagens. Os dados ficam **só no teu dispositivo** (IndexedDB).
Plano completo de desenvolvimento em [`PLANO.md`](PLANO.md). **Estado atual: Fase 8 concluída** (Planear tudo com Insights, Segundo cérebro com chat contextual e ações «Aplicar», Dashboard, Plano de viagem offline e exportações). A comparação de destinos (heatmap, radar, rankings do assistente e ponderados) já está em «Comparar destinos»; a Fase 9 é o polimento final.

## Desenvolver
```bash
npm install
npm run dev      # http://localhost:5173/Viagens/
npm test
npm run build
```

## Chave do Gemini (gratuita)
1. Vai a <https://aistudio.google.com> → *Get API key* → *Create API key*.
2. Na app, abre **Definições**, cola a chave e carrega em **Testar ligação**.
A chave é guardada apenas no navegador e enviada só à Google. Nunca a coloques no código.

## Deploy (GitHub Pages)
Em *Settings → Pages* escolhe *Source: GitHub Actions*. O workflow `.github/workflows/deploy.yml` publica a cada push para `main`.

## Power BI

No Dashboard, «Excel para Power BI» gera um `.xlsx` com uma Tabela Excel por folha (modelo em estrela): `Viagem`, `Dias`, `Atividades`, `Hoteis`, `Custos`, `Reservas`, `Checklist`, `Documentos` e `Contactos`. Só aparecem as tabelas para as quais já há dados. Em alternativa, «ZIP de CSV» dá um CSV por tabela.

1. Power BI Desktop → **Obter dados → Excel** e escolhe o ficheiro `…-powerbi.xlsx`.
2. Seleciona todas as tabelas e carrega.
3. Em **Modelo**, liga `Viagem[IdViagem]` às outras tabelas por `IdViagem` e `Dias[IdDia]` a `Atividades[IdDia]`.
4. Usa os campos `Lat` e `Lon` (de `Atividades` e `Hoteis`) no visual **Mapa**.

## Usar sem internet

O plano de viagem, o dashboard e os módulos já gerados ficam guardados no dispositivo (IndexedDB) e a app é uma PWA: depois de abrires a app uma vez com ligação, abre sem rede. O separador **Plano de viagem** é a vista de consulta para o dia a dia. Sem rede, os mapas aparecem sem o fundo (os pontos e a lista de locais continuam disponíveis), e a previsão do tempo e novas gerações precisam de ligação.
