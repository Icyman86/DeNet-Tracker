# DeNet Tracker lokaal starten

1. Installeer Node.js 24 LTS of nieuwer via https://nodejs.org/.
2. Pak het ZIP-bestand uit en open een terminal in de map DeNet-Tracker.
3. Voer `npm start` uit. Er zijn geen npm-pakketten om vooraf te installeren.
4. Open http://localhost:3000 in je browser. Laat de terminal open zolang je het dashboard gebruikt.

De app opent met demodata zolang je geen TBY-contractadres hebt opgeslagen. Voor live scans voeg je onder Wallets en scaninstellingen het geverifieerde TBY-contractadres op peaq toe. Koppel onder Pools de uitbetalingsadressen van de pools die je wilt volgen. Live scans gebruiken standaard https://evm.peaq.network en vereisen een werkende internetverbinding.

Druk op Ctrl+C in de terminal om de app te stoppen.

## Windows-versie

- [Download voor Windows x64](downloads/DeNet-Tracker-Windows-x64.zip)
- [Download voor Windows ARM64](downloads/DeNet-Tracker-Windows-arm64.zip)

Pak de ZIP voor jouw processor uit en dubbelklik op de EXE. Kies x64 voor de
meeste Intel- en AMD-pc's. Kies ARM64 voor Windows op ARM. Het dashboard opent
in je standaardbrowser. Laat het venster van DeNet Tracker open en sluit het
om de app te stoppen.

De EXE bevat de runtime en de interface. Node.js hoeft alleen geïnstalleerd te
zijn als je zelf wilt bouwen. De EXE heeft geen Windows-codehandtekening.

### Windows-versie bouwen

Voer met Node.js 24.22.3 eerst `npm ci` uit en daarna `npm run build:windows`.
De build controleert de SHA-256-hashes van de officiële Node.js-programma's
en schrijft beide architecturen naar `dist/`.
