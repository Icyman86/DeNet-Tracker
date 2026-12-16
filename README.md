# DeNet Tracker

DeNet Tracker scant publieke TBY-gegevens op peaq-mainnet (chain ID 3338).
Kies wallets en een periode van 7 of 30 kalenderdagen in UTC. De walletfilter
bovenaan bepaalt de scope van het overzicht, de pools, de licenties en de
transacties. De walletlijst toont de afzonderlijke cijfers voor alle
toegevoegde wallets. Het vaste TBY-contract is
`0xFA99C5A41EB33521CBa06d5De0F9Fd93837E5C99`.

- **Saldo** gebruikt ERC-20 `balanceOf` op het laatste gescande blok.
- **Ontvangen** telt alle inkomende TBY-logs in de periode, ook transfers
  tussen ingevoerde wallets. Dit is een bruto-ontvangsttotaal.
- **Poolopbrengst** telt de inkomende transfers van bekende DeNet-pooladressen.
  Overige of nog niet herkende transfers staan apart. Een handmatig poollabel
  verandert de herkenning of de cijfers niet.
- **Gemiddelde per dag** gebruikt alleen volledige UTC-dagen in het
  scanbereik, inclusief dagen zonder betaling. Ontvangsten vandaag blijven
  zichtbaar in het totaal en de grafiek. Een achterlopende RPC kan maken
  dat ook eerdere onvolledige dagen buiten het gemiddelde vallen.

Alle bedragen blijven intern gehele basiseenheden. De interface toont
maximaal 18 decimalen. Voor een positief, kleiner daggemiddelde toont ze
`< 0,000000000000000001 TBY`.

## Klassement en bereikbaarheid

Open **Rankings** om alle bij de DeNet-poolmanager geregistreerde pools te
laden. Selecteer een pool voor de rang binnen die pool of gebruik **My
licenses only** om je walletlicenties terug te vinden. De rang wordt vóór
het filteren berekend. Gelijke scores delen dezelfde plaats.

De score gaat tot 100 punten. De laatste bevestigde proof levert maximaal
60 punten, lineair dalend naar nul na 24 uur. De penalty levert maximaal
40 punten met vier punten aftrek per penalty-punt. Licenties zonder
verifieerbare proof-tijd krijgen geen score. De gegevens komen uit het
laatste gefinaliseerde peaq-blok. De score is een trackermaatstaf.

Met `SUBSCAN_API_KEY` toont een geselecteerde pool hoeveel transacties
mislukten in een steekproef van maximaal 100 recente geïndexeerde
transacties die rechtstreeks aan het poolcontract werden gericht. De
steekproef geldt voor de pool. Penalty-punten gaan over mislukte bewijzen
en zijn geen cumulatieve teller van mislukte transacties.

Voor je eigen nodes kun je naast `server.cjs` een lokaal bestand
`node-endpoints.json` maken, met het IP-adres en de TCP-poort per
licentie-ID. De inhoud wordt niet meegestuurd naar peaq of Subscan.
Als alternatief kun je `DENET_NODE_ENDPOINTS` naar een bestand wijzen.

```json
{
  "2135": {"ip": "192.0.2.10", "port": 4001}
}
```

Vervang het voorbeeldadres en de poort door die van je eigen node. Bij
het laden van het klassement probeert de tracker de ingestelde poort te
openen vanaf de computer waarop de app draait. De TCP-controle weegt
niet mee in de score en toont de bereikbaarheid vanaf die computer.

## Taal en dashboardindeling

Nieuwe gebruikers voegen eerst hun eigen wallet toe. Eerder opgeslagen wallets
blijven beschikbaar. Onder **Settings → Language** kies je de interfacetaal.
Engels is standaard. Klik op de pc op het slot linksboven en sleep een paneel
aan de greep naar de gewenste rij en kolom. Met ↔ wissel je tussen volle,
halve en kwartbreedte. Klik opnieuw op het slot om de indeling vast te zetten.
Een smaller venster herschikt de panelen tijdelijk. Bij verbreden keren ze
terug naar de opgeslagen posities. Taal en indeling worden per browser bewaard.
Via **Arrange dashboard** blijven de indelingsknoppen ook bereikbaar.

## Automatische updates en vergelijking

Zolang het dashboard openstaat, scant de app standaard bij het openen en
vijf minuten na afloop van elke scan. Via **Automatisch bijwerken** kan
dit worden uitgezet. Na controle van de vorige blokhash haalt dezelfde
RPC voor dezelfde selectie alleen nieuwe logs op. De app scant tot het
laatste gefinaliseerde blok op peaq. Bij een gewijzigde
blokhash of een andere provider wordt de periode volledig gescand.

De daggrafiek stapelt herkende poolbetalingen per wallet. Kies een staaf
voor bedragen, aantallen en aandelen per wallet. De korte bedragnotatie
rondt het getoonde bedrag af op maximaal vijf decimalen. De berekening
gebruikt de volledige waarde.

De vergelijking gebruikt de bewezen opslag van bekende licenties per
beloningsadres. Dit is een momentopname die wordt doorgetrokken over
dezelfde verstreken tijd als het ontvangsttotaal, inclusief de verstreken
uren van vandaag. Het model gebruikt één decimale TB (10¹² bytes), een
jaar van 365 dagen, één TBY per TB-jaar en een aangenomen koers van
US$ 170 per TBY. Werkelijke opbrengst telt herkende DeNet-poolbetalingen
op. Bij ontbrekende opslaggegevens laat de app de verwachting open.

## Actuele licenties per wallet

Bij het openen van de app en na het toevoegen van een wallet laadt de
licentietabel automatisch, onafhankelijk van de gekozen betaalperiode.
De tabel toont het NFT-eigendom, de activatie, actuele pool, het
afzonderlijke beloningsadres, de penalty en de bewezen opslag in GiB.
De activiteitsstatus volgt het laatste bewijs of een pooltoetreding in de
afgelopen zes uur, zoals in de DeNet Datakeeper Console. TBY staat
alleen per licentie in de tabel als een betaling eenduidig is toegewezen.

Met de omgevingsvariabele `SUBSCAN_API_KEY` gebruikt de server
`POST /api/scan/evm/erc721/collectibles` op `peaq.api.subscan.io` met
paginering en een filter op het DeNet ERC-721-contract. Het aantal en
het eigendom worden op hetzelfde peaq-blok via het contract gecontroleerd.
Zonder sleutel, of wanneer Subscan geen volledige, actuele lijst levert,
leest de tracker de eigenaarslijst rechtstreeks uit dat contract.
Activatie, pool en opslag worden op datzelfde blok gelezen. Op Windows
kan de sleutel in PowerShell worden ingesteld met
`$env:SUBSCAN_API_KEY = 'jouw-sleutel'` voordat de EXE wordt gestart.
De browser krijgt de sleutel niet.

## Toewijzing aan pools en licenties

De scanner gebruikt uitsluitend `Transfer`-logs van het vaste TBY-contract.
De afzender in de log bepaalt het poolcontract. Alleen transfers naar de
geselecteerde wallets tellen mee. De unieke sleutel is
chain ID, transactiehash en logindex. Meerdere logs per batch blijven behouden.
Voor bekende poolcontracten leest de scanner pool-ID via `0xe0d7d0e9` op het
betalingsblok. Inhoud van batchcall `0x7177db87` wordt alleen getoond bij **Input**.

Van het opgegeven snapshot leest de app licentie-ID uit het eerste
ABI-woord van `0x8929ed2f` en controleert ze de geslaagde receipt en het
doelcontract. Het tweede en derde woord spelen geen rol. Snapshots zijn geen
betalingen en bewijzen geen actueel poollidmaatschap. Het snapshot is een
aanvullende bron van bekende licenties, naast de actuele leden van
geconfigureerde pools. Er is geen algemene historische snapshot-index.

Voor licentietoewijzing leest de app de volledige ledenlijst voor en na het
betalingsblok. Ze vraagt de beloningsadressen op met `0xd0018234(uint32)`
bij poolmanager `0x591e97ec28476762bc376000258715682a14ff04`. Resultaten
worden per blok en aanroep gecachet. De app vereist een consistente ledenlijst
en overeenkomende kandidaten. Ze controleert met
`debug_traceBlockByNumber` (prestateTracer in diffmodus) of pool of manager in
het blok veranderde. Ze controleert ook de opslagcontexten in
`debug_traceTransaction` om tijdelijke writes tijdens de betaling te signaleren.
Een write, onleesbare trace, onbekende callframe of onvolledige historische
data leidt tot een conservatieve onbekende status.

Eén kandidaat telt mee op licentieniveau. Bij meerdere kandidaten wordt de
betaling één keer bij de pool en wallet opgeteld en staat ze als **Gedeeld, niet
toegewezen** in de transactielijst. Bekende licenties zonder eenduidige
betalingen staan ook in de tabel. De actuele pool is gekoppeld aan het
actuele beloningsadres. De historische pool staat per betaling.

### Ondersteunde contractprofielen

Pool **26** heeft ingebouwde ondersteuning op
`0xfef4d0071e5f0077fe6ef0c4bfc02be13d758b45` voor de opgegeven
implementatie `0xeccc025b10e11ebb8f6147faa780581aad981610`. De scanner
controleert per blok het implementatieadres via een standaard EIP-1167
minimal proxy of het EIP-1967-implementatieslot bij een proxy die dat slot
in zijn runtimecode bevat. Bij een afwijkende implementatie, onbekende
proxyvariant of ontbrekende code blijft de licentie onbekend.

De historische `eth_getStorageAt`-aanroepen gaan naar het **pooladres**.
Slots 1 t/m 4 bevatten elk acht `uint32`-posities, gelezen vanaf de minst
significante bits. Het aantal actieve posities is `(slot8 >> 72) & 0xff`.
De scanner gebruikt alleen de eerste posities tot dit aantal en verwerpt
een telling boven 32 of dubbele actieve IDs. De fixture voor blok
`0xc101d3` bevat gesimuleerde opslagwoorden op basis van de opgegeven feiten:
28 actieve licenties, waaronder 2135. Deze woorden zijn geen live RPC-export.

Pools met dezelfde geverifieerde implementatie worden voor de geselecteerde
wallets automatisch gevonden via de poolmanager. Het huidige lidmaatschap
is geen bewijs voor een betaling. De historische controles blijven per
betalingsblok nodig. Voor andere, onafhankelijk geverifieerde pools ondersteunt de app directe
pool- en managerimplementaties waarvan de getters alleen afhangen van hun
eigen contracttoestand. De pool-getter moet zonder argumenten aanroepbaar
zijn en één ABI-array `uint32[]` teruggeven. Per profiel is één
runtimecodeversie ondersteund. Andere proxy- en storage-layouts zijn niet
ondersteund.

Plaats een optioneel `pool-profiles.json` naast de EXE of in de projectmap.
`DENET_POOL_PROFILES` kan ook naar een expliciet absoluut pad verwijzen.
Voor pool 26 zijn bytecodehashes optionele extra controles. Een
`membersSelector` wordt voor pool 26 genegeerd. Voor andere bekende pools
zijn de geverifieerde selector en beide hashes verplicht.

```json
{
  "pools": {
    "0xfef4d0071e5f0077fe6ef0c4bfc02be13d758b45": {
      "id": "26"
    }
  }
}
```

Hash de **bytes** van `eth_getCode` met SHA-256, dus decodeer eerst de
hexstring. De app vergelijkt de pool- en managerhashes met de historische
runtimecode. De tracker probeert standaard QuickNode 1, 2 en 3 op `peaq.xyz`.
Daarna volgen OnFinality, `evm.peaq.network` en `rpc.denetwork.xyz`.
De laatste vereist authenticatie en geeft zonder toegangsgegevens HTTP 401.
Stel zo nodig `PEAQ_RPC_URL` en `PEAQ_RPC_FALLBACK_URL` in voor archief-RPC's
met trace-ondersteuning. Ingestelde endpoints krijgen voorrang, gevolgd
door de standaardendpoints. Tijdelijke RPC-fouten krijgen één retry per
request. Bij een lange `Retry-After` schakelt de tracker door en wacht
met nieuwe verzoeken aan de betreffende provider. Bij een aanhoudende fout op `eth_getLogs` verkleint de tracker
het blokbereik naar minimaal 125 blokken. QuickNode begint met maximaal
10.000 blokken en de overige endpoints met maximaal 2.000. Per scan
lopen maximaal drie RPC-verzoeken tegelijk. Een overstap naar de fallback
start een nieuwe scan en mengt geen data van verschillende providers.
Bij een mislukte scan blijft de laatste geslaagde scan voor dezelfde
wallets en periode zichtbaar, met tijdstempel. De browser onthoudt maximaal
acht selecties lokaal, zolang daarvoor opslagruimte beschikbaar is.
Een scan met ontbrekende saldi of onvolledige poolherkenning vervangt
geen betere eerdere scan. Waarschuwingen over licentietoewijzing blijven
zichtbaar bij nieuwe pooltotalen.

Via **Input** staan het TBY-contract, de ruwe waarde, logindex en
decimalen bij de betaling. Met `DENET_DIAGNOSTICS=1` logt de app deze
gegevens ook in de terminal, samen met ruwe `balanceOf`-waarden en het
ruwe ontvangen totaal als afzonderlijke velden.

## Starten en testen

Gebruik Node.js 24 of nieuwer, voer `npm start` uit en open
http://localhost:3000. `npm test` voert de lokale fixtures zonder internet uit.
De normale app en de tests gebruiken alleen ingebouwde Node.js-modules.

## Transacties en dagelijkse rankings

Transactions toont betalingen waarvoor alle historisch gekoppelde licentie-ID’s
voorkomen in de eigendomsinventaris van de geselecteerde wallets. Een gedeelde
betaling verschijnt één keer. Walletontvangsten en saldo behouden hun eigen
totalen. Bij Input staat de methode uit de eerste vier bytes van de aanroep.
De zes protocolnamen komen uit het aangeleverde overzicht. Een batchaanroep
kan meerdere interne handelingen bevatten. Poolstatistieken tonen aantallen
per selector wanneer Subscan deze meelevert.

Rankings bewaart per UTC-dag één meting in de lokale IndexedDB. De datumkeuze
toont het toenmalige algemene en poolklassement. Kies een ontbrekende datum in de laatste 30 dagen om de stand op het laatste
gefinaliseerde blok van die UTC-dag te reconstrueren. De app markeert zo'n stand.

In Rankings kies je 1, 3, 7 of 30 UTC-kalenderdagen tot het blok van de gekozen stand.
Bij openen van het paneel laadt de app de recentste pooldagen eerst. De poolfilter
beperkt de opvraag en de telling tot die pool. In het algemene overzicht telt de app
per licentie over alle pools uit de gekozen stand. Voltooide resultaten worden
lokaal bewaard. Kleine intervallen binnen dezelfde vier uur kunnen onzichtbaar zijn:
de kolommen voor bewijzen en positieve penaltyverschillen zijn ondergrenzen.
Subscan levert met een API-sleutel gepagineerde transacties per pool en blokbereik.
Alleen directe nodesnapshots met verifieerbare licentie-ID tellen mee. De kolom
voor mislukte snapshots gebruikt de transactiestatus. Een penaltystijging is
een aparte protocolmeting. Eén fout kan in beide bronnen zichtbaar zijn.
De succeskanskolom toont het waargenomen percentage bij volledige indexdekking.
Kies een kolom in het sorteermenu en gebruik de pijl voor de sorteerrichting. Het Windows-dashboard controleert dit
zolang het geopend is. Android plant daarnaast een achtergrondtaak zodra de
app na installatie is geopend. Android bepaalt het uitvoermoment en vereist
netwerkverbinding. Het wissen van de app- of browsergegevens wist het log.

## Gemiste TBY en synchronisatie

De kolom voor opeenvolgende penalties toont de stand op het meetblok, met
10 als uitzettingsgrens. Bij een herkende uitbetalingsbatch met TBY-transfers
van de pool vergelijkt de tracker de licentietoestand vóór en na het blok.
Een stijging van precies één strafpunt bij hetzelfde bewijsblok telt als
waargenomen gemiste cyclus. De tracker schat het verlies met de fondsstand
vóór het blok gedeeld door 30, vermenigvuldigd met de eerder bewezen opslag
van de licentie gedeeld door de totale opslag van de pool. De kolom vermeldt
hoeveel van de gevonden gemiste cycli konden worden gewaardeerd.
Blokken zonder herkenbare uitbetaling, gewijzigde poolleden en onvolledige
archiefgegevens beperken de dekking. Een stijging tussen twee vieruursmetingen
wordt niet als een afzonderlijk geprijsde cyclus toegevoegd.

RPC en Subscan hebben afzonderlijke voortgang en caches. Subscan vereist een
eigen API-sleutel. Voor rankings kun je die op localhost, HTTPS en Android
in Instellingen opslaan. De pc-versie ondersteunt ook SUBSCAN_API_KEY.
Bij een geweigerde sleutel of een aanvraaglimiet loopt de RPC-scan door.
Met **Synchronisatie opnieuw proberen** worden ontbrekende of onvolledige
resultaten opnieuw opgevraagd. Het eigen-licentiefilter beperkt deze scan
tot de pools van die licenties op het gekozen meetmoment.

## Android

[Download de zelfstandige Android-APK](downloads/DeNet-Tracker-Android.apk)
voor Android 8 of nieuwer met een actuele Android System WebView. Voeg je
publieke walletadres toe. De telefoon leest de peaq-blockchain via wifi of
mobiele data. Meer informatie staat in de [Android-handleiding](android/README.md).

## Windows-versie

- [Download voor Windows x64](downloads/DeNet-Tracker-Windows-x64.zip)
- [Download voor Windows ARM64](downloads/DeNet-Tracker-Windows-arm64.zip)

Pak de ZIP uit en dubbelklik op de EXE. Het dashboard opent in je
standaardbrowser. Laat het appvenster open. De EXE bevat de runtime en heeft
geen Windows-codehandtekening.

Bouw met Node.js 24.22.3 via `npm ci` en `npm run build:windows`. De build
controleert de SHA-256-hashes van de officiële Node.js-programma's en schrijft
beide architecturen naar `dist/`.

### Verwachte opbrengst en klanttegoed

Het dashboard schat de volgende uitbetaling per pool en beloningswallet. Het gebruikt het fonds op het gescande blok en het aandeel in bewezen opslag vlak vóór de laatste waargenomen uitbetalingsronde. Dit veronderstelt dat de licenties, hun begunstigden en hun opslagaandelen gelijk blijven. Per licentie rekent de scanner in gehele eenheden van 10⁻¹⁸ TBY met `(fonds / 30) × bewezen opslag / totale bewezen opslag`. Beide opslagwaarden hebben dezelfde contracteenheid. De historische vergelijking herhaalt de berekening met het fonds vóór de betaling. Gedeelde ERC-20-transfers tellen één keer per wallet. De afzonderlijke opslagbenchmark gebruikt 1 TBY per decimale TB per jaar.

Voor pool 26 kwamen de drie ERC-20-transfers in de testfixture overeen met respectievelijk 2589971665505, 2580523897373 en 2572669601610 basiseenheden. De staat van licentie 2135 op de drie voorgaande blokken verklaart deze bedragen. Een numerieke overeenkomst bewijst op zichzelf geen toewijzing aan een licentie.

De klantlijst toont accounts uit geobserveerde UserRootHashUpdated-events en directe deposit/depositFor-stortingen in de laatste 2.000 blokken. Bij depositFor toont de app het account waaraan het contract het tegoed toekent. Een klant zonder recente activiteit kan ontbreken. Het dashboard leest users(address) en het poolfonds afzonderlijk. Voor de ondersteunde implementatie rekent tick(address) met minimaal 102400 opslageenheden, 1048576 eenheden per contract-TB, 31536000 seconden per jaar en maximaal 30 dagen opgebouwde kosten per afschrijving. De opwaardeerdatum schat wanneer het tegoed opraakt bij gelijkblijvende opslag en regelmatige afschrijving.

De ABI komt uit de officiële denode-linux-amd64-release v4.1.4. In pool 26, blok 0xc310d3, daalde het klanttegoed voor 0xc72d22c2105f0498850322f56150b76a8d8615cb met 4403449628995 basiseenheden na 1422 seconden. Dit komt overeen met het minimumtarief in tick(address).

### Controle van versie 2.3.1

Het hoofdscherm telt per geselecteerde wallet de verwachte, verdiende en gemiste beloningen over afsluitingen met waargenomen pooltransfers. Voor iedere historische ronde controleert het de pool, de begunstigde, de opslag en het bewijsblok. Een onleesbare periode of onzekere bewijsstatus geeft een gedeeltelijke telling. De kolom ontvangen komt onafhankelijk uit de ERC-20-logs. Een cyclus waarin niemand een transfer krijgt kan via die logs ontbreken. Het vrije wallets­aldo staat afzonderlijk bovenaan.

Op 30 november 2026 UTC, van peaq-blok 12577561 tot en met 12590075, waren er vijf waargenomen uitbetalingsrondes per pool. Onderstaande bedragen zijn gehele basiseenheden van 10⁻¹⁸ TBY.

| Pool | Licenties | Verdiend | Ontvangen | Gemist |
|---|---|---:|---:|---:|
| 19 | 20, 1416 | 19214583661696 | 19214583661696 | 0 |
| 22 | 1177, 1494, 1530 | 32803227383659 | 32803227383659 | 8182705309515 |
| 24 | 2075 | 9259011762447 | 9259011762447 | 0 |
| 26 | 2135 | 9032821199884 | 9032821199884 | 2235583651965 |
| 28 | 1493 | 11595879618018 | 11595879618018 | 0 |

In blok 12578653 ging log 0x5f van pool 26 naar de beloningswallet. De transfer van 2262695946610 raw komt overeen met de formule voor licentie 2135. Andere transfers van hetzelfde bedrag in die batch gingen naar andere wallets.
