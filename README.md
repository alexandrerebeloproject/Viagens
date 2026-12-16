# Viagens — consultor de viagens pessoal (gratuito)

App web (PWA) para planear viagens. Os dados ficam **só no teu dispositivo** (IndexedDB).
Plano completo de desenvolvimento em [`PLANO.md`](PLANO.md). **Estado atual: Fase 4 concluída** (Planeador, Hotéis, Transportes, Experiências e Itinerário com mapa, alertas e exportação .ics). O orçamento chega na Fase 5.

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
