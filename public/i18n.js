export const languages = {
  en: 'English', de: 'Deutsch', fr: 'Français', ru: 'Русский',
  nl: 'Nederlands', 'zh-CN': '简体中文', ja: '日本語', es: 'Español'
};

const messages = `
overview|Overview|Übersicht|Vue d’ensemble|Обзор|Overzicht|概览|概要|Resumen
title|TBY overview|TBY-Übersicht|Vue d’ensemble TBY|Обзор TBY|TBY-overzicht|TBY 概览|TBY 概要|Resumen de TBY
receipts|TBY receipts on peaq|TBY-Eingänge auf peaq|Réceptions de TBY sur peaq|Поступления TBY в peaq|TBY-ontvangsten op peaq|peaq 上的 TBY 收款|peaq での TBY 受取|Ingresos de TBY en peaq
nav|Navigation|Navigation|Navigation|Навигация|Navigatie|导航|ナビゲーション|Navegación
settings|Settings|Einstellungen|Paramètres|Настройки|Instellingen|设置|設定|Configuración
subscanKey|Subscan API key (optional)|Subscan-API-Schlüssel (optional)|Clé API Subscan (facultative)|API-ключ Subscan (необязательно)|Subscan-API-sleutel (optioneel)|Subscan API 密钥（可选）|Subscan API キー（任意）|Clave API de Subscan (opcional)
language|Language|Sprache|Langue|Язык|Taal|语言|言語|Idioma
unlockLayout|Unlock panel positions|Panelpositionen entsperren|Déverrouiller les panneaux|Разблокировать панели|Paneelposities ontgrendelen|解锁面板位置|パネル位置のロックを解除|Desbloquear paneles
lockLayout|Lock panel positions|Panelpositionen sperren|Verrouiller les panneaux|Закрепить панели|Paneelposities vergrendelen|锁定面板位置|パネル位置をロック|Bloquear paneles
layout|Arrange dashboard|Dashboard anordnen|Organiser le tableau de bord|Настроить панели|Dashboard indelen|排列仪表板|ダッシュボードを並べ替え|Organizar paneles
layoutHelp|Drag panels or use the arrow buttons to reorder them. Use the width button to change their size.|Ziehe die Bereiche oder verschiebe sie mit den Pfeiltasten. Die Breitentaste ändert ihre Größe.|Faites glisser les panneaux ou utilisez les flèches pour les déplacer. Le bouton de largeur change leur taille.|Перетаскивайте панели или перемещайте их кнопками со стрелками. Кнопка ширины меняет размер.|Versleep panelen of verplaats ze met de pijltjes. Met de breedteknop wijzig je hun grootte.|拖动面板或用箭头按钮调整顺序。用宽度按钮调整大小。|パネルをドラッグするか矢印ボタンで移動します。幅ボタンでサイズを変えられます。|Arrastra los paneles o usa las flechas para moverlos. El botón de ancho cambia su tamaño.
resetLayout|Reset layout|Layout zurücksetzen|Réinitialiser la disposition|Сбросить расположение|Indeling herstellen|重置布局|配置をリセット|Restablecer diseño
drag|Drag panel|Bereich ziehen|Faire glisser le panneau|Перетащить панель|Paneel verslepen|拖动面板|パネルをドラッグ|Arrastrar panel
earlier|Move earlier|Nach vorn verschieben|Déplacer vers le début|Переместить назад по порядку|Eerder plaatsen|向前移动|前に移動|Mover antes
later|Move later|Nach hinten verschieben|Déplacer vers la fin|Переместить вперёд по порядку|Later plaatsen|向后移动|後ろに移動|Mover después
width|Toggle panel width|Bereichsbreite umschalten|Changer la largeur du panneau|Изменить ширину панели|Paneelbreedte wisselen|切换面板宽度|パネルの幅を切り替え|Cambiar ancho del panel
done|Done|Fertig|Terminé|Готово|Klaar|完成|完了|Listo
welcome|Add your first wallet|Erste Wallet hinzufügen|Ajoutez votre premier portefeuille|Добавьте первый кошелёк|Voeg je eerste wallet toe|添加第一个钱包|最初のウォレットを追加|Añade tu primera cartera
welcomeHelp|Enter a public peaq wallet address to see its TBY rewards and DeNet licenses.|Gib eine öffentliche peaq-Wallet-Adresse ein, um ihre TBY-Belohnungen und DeNet-Lizenzen zu sehen.|Saisissez une adresse publique peaq pour voir ses récompenses TBY et ses licences DeNet.|Введите публичный адрес peaq, чтобы увидеть награды TBY и лицензии DeNet.|Voer een openbaar peaq-walletadres in om de TBY-beloningen en DeNet-licenties te bekijken.|输入 peaq 公开钱包地址以查看 TBY 奖励和 DeNet 许可证。|公開 peaq ウォレットアドレスを入力すると、TBY 報酬と DeNet ライセンスを確認できます。|Introduce una dirección pública de peaq para ver sus recompensas TBY y licencias DeNet.
addWallet|Add wallet|Wallet hinzufügen|Ajouter un portefeuille|Добавить кошелёк|Wallet toevoegen|添加钱包|ウォレットを追加|Añadir cartera
addPool|Label pool address|Pool-Adresse benennen|Nommer une adresse de pool|Назвать адрес пула|Pooladres labelen|为矿池地址命名|プールアドレスに名前を付ける|Etiquetar dirección del pool
name|Name|Name|Nom|Имя|Naam|名称|名前|Nombre
address|Address|Adresse|Adresse|Адрес|Adres|地址|アドレス|Dirección
cancel|Cancel|Abbrechen|Annuler|Отмена|Annuleren|取消|キャンセル|Cancelar
add|Add|Hinzufügen|Ajouter|Добавить|Toevoegen|添加|追加|Añadir
close|Close|Schließen|Fermer|Закрыть|Sluiten|关闭|閉じる|Cerrar
wallet|Wallet|Wallet|Portefeuille|Кошелёк|Wallet|钱包|ウォレット|Cartera
wallets|Wallets|Wallets|Portefeuilles|Кошельки|Wallets|钱包|ウォレット|Carteras
allWallets|All wallets|Alle Wallets|Tous les portefeuilles|Все кошельки|Alle wallets|所有钱包|すべてのウォレット|Todas las carteras
selectWallet|Select wallet|Wallet auswählen|Choisir un portefeuille|Выбрать кошелёк|Selecteer wallet|选择钱包|ウォレットを選択|Seleccionar cartera
period|Period|Zeitraum|Période|Период|Periode|时段|期間|Período
last7|Last 7 days|Letzte 7 Tage|7 derniers jours|Последние 7 дней|Laatste 7 dagen|最近 7 天|過去7日間|Últimos 7 días
last30|Last 30 days|Letzte 30 Tage|30 derniers jours|Последние 30 дней|Laatste 30 dagen|最近 30 天|過去30日間|Últimos 30 días
format|Amount format|Betragsformat|Format des montants|Формат суммы|Bedragnotatie|金额格式|金額表示|Formato de importe
long|Full precision|Volle Genauigkeit|Précision complète|Полная точность|Lange notatie|完整精度|全桁表示|Precisión completa
short|Short · 5 decimals|Kurz · 5 Dezimalstellen|Court · 5 décimales|Кратко · 5 знаков|Kort · 5 decimalen|简短 · 5 位小数|短縮 · 小数5桁|Corto · 5 decimales
scan|Scan wallets|Wallets scannen|Analyser les portefeuilles|Проверить кошельки|Wallets scannen|扫描钱包|ウォレットをスキャン|Escanear carteras
auto|Auto refresh|Automatisch aktualisieren|Actualisation automatique|Автообновление|Automatisch bijwerken|自动刷新|自動更新|Actualización automática
metrics|Key figures|Kennzahlen|Chiffres clés|Основные показатели|Kerncijfers|关键指标|主要指標|Cifras clave
currentBalance|Current balance|Aktueller Saldo|Solde actuel|Текущий баланс|Actueel saldo|当前余额|現在の残高|Saldo actual
balanceHint|Balance of selected wallets|Saldo der ausgewählten Wallets|Solde des portefeuilles sélectionnés|Баланс выбранных кошельков|Saldo van de geselecteerde wallets|所选钱包的余额|選択したウォレットの残高|Saldo de las carteras seleccionadas
receivedTotal|Total received|Gesamteingang|Total reçu|Всего получено|Totaal ontvangen|收款总额|受取総額|Total recibido
incomingHint|All incoming TBY transfers|Alle eingehenden TBY-Transfers|Tous les transferts TBY entrants|Все входящие переводы TBY|Alle inkomende TBY-transfers|所有转入的 TBY|すべての TBY 入金|Todas las transferencias entrantes de TBY
poolRewards|Pool rewards|Pool-Belohnungen|Récompenses de pool|Награды пулов|Poolopbrengst|矿池奖励|プール報酬|Recompensas del pool
knownRewards|Recognized DeNet pool payments|Erkannte DeNet-Poolzahlungen|Paiements DeNet reconnus|Распознанные выплаты пулов DeNet|Herkende DeNet-poolbetalingen|已识别的 DeNet 矿池付款|確認済みの DeNet プール支払い|Pagos de pools DeNet reconocidos
average|Daily average|Tagesdurchschnitt|Moyenne quotidienne|Среднее за день|Gemiddeld per dag|日均收益|1日平均|Media diaria
averageHint|Full UTC days, including days with no rewards|Volle UTC-Tage, auch ohne Belohnung|Jours UTC complets, même sans récompense|Полные дни UTC, включая дни без наград|Volledige UTC-dagen, ook zonder beloning|仅完整 UTC 日，包括无奖励的日期|報酬のない日も含めた UTC の全日|Días UTC completos, también sin recompensas
daily|Daily rewards|Tägliche Belohnungen|Récompenses quotidiennes|Награды по дням|Opbrengst per dag|每日收益|日別報酬|Recompensas diarias
dailyHint|Pool payments in TBY · UTC. Select a day for details.|Poolzahlungen in TBY · UTC. Wähle einen Tag für Details.|Paiements des pools en TBY · UTC. Sélectionnez un jour pour les détails.|Выплаты пулов в TBY · UTC. Выберите день для подробностей.|Pooluitbetalingen in TBY · UTC. Kies een dag voor details.|矿池付款单位为 TBY，时间为 UTC。选择日期查看详情。|プールの支払いは TBY、日付は UTC です。日を選ぶと詳細を表示します。|Pagos de pools en TBY · UTC. Selecciona un día para ver los detalles.
pools|Pools|Pools|Pools|Пулы|Pools|矿池|プール|Pools
poolHint|Rewards for selected wallets|Belohnungen der ausgewählten Wallets|Récompenses des portefeuilles sélectionnés|Награды выбранных кошельков|Opbrengst voor de geselecteerde wallets|所选钱包的奖励|選択したウォレットの報酬|Recompensas de las carteras seleccionadas
cycleHint|The next-round estimate uses the scanned pool fund ÷ 30 and the wallet’s proven storage share before its latest observed payout. The historical estimate uses the fund before that payment.|Letzte Auszahlung je Pool und Wallet.|Dernier paiement par pool et portefeuille.|Последняя выплата по пулу и кошельку.|Volgende ronde: gescand poolfonds ÷ 30 × het opslagaandeel van de wallet vóór de laatste waargenomen uitbetaling. De historische schatting gebruikt het poolfonds van toen.|使用最近一次付款前的钱包存储份额估算下一轮。|次回予測は前回支払い直前の保存量シェアを使用します。|La previsión utiliza la cuota de almacenamiento anterior al último pago.
ifProved|Expected if proven|Erwartet bei Nachweis|Attendu si prouvé|При успешном доказательстве|Verwacht bij geslaagde proof|证明成功时的预期收益|証明成功時の予想額|Estimado con prueba válida
earnedCycles|Earned in checked cycles|Verdient in geprüften Zyklen|Gagné par cycle vérifié|Заработано|Berekend verdiend|已核实周期的收益|確認済み周期の報酬|Ganado en ciclos verificados
checkedCycles|Checked license cycles|Geprüfte Lizenzzyklen|Cycles de licence vérifiés|Проверено циклов|Gecontroleerde licentiecycli|已检查的许可证周期|確認済みライセンス周期|Ciclos de licencia verificados
cycleCoverage|Period totals cover observed pool payout cycles. Cycles without any pool transfer cannot be verified from these logs.|Periodensummen für beobachtete Auszahlungszyklen.|Totaux des cycles de paiement observés.|Итоги наблюдаемых циклов выплат.|Periodetotalen voor waargenomen uitbetalingscycli. Cycli zonder enige pooltransfer zijn met deze logs niet controleerbaar.|仅统计观测到付款的周期。|支払いを観測できた周期の合計です。|Totales de ciclos con pagos observados.
cycleReplay|Estimate at payout|Schätzung bei Auszahlung|Estimation au paiement|Оценка при выплате|Schatting bij uitbetaling|付款时估算|支払い時の推定額|Estimación al pagar
nextCycle|Expected next payout|Erwartete nächste Auszahlung|Prochain paiement estimé|Ожидаемая выплата|Verwachte opbrengst volgende ronde|预计下次付款|次回予想報酬|Próximo pago estimado
benchmark|Storage benchmark|Speicherreferenz|Référence de stockage|Ориентир хранения|Opslagbenchmark|存储基准|保存量の基準|Referencia de almacenamiento
unavailableValue|Unknown|Unbekannt|Inconnu|Неизвестно|Onbekend|未知|不明|Desconocido
poolFund|Pool fund|Poolfonds|Fonds du pool|Фонд пула|Poolfonds|矿池资金|プール基金|Fondo del pool
customer|Customer · remaining credit · billable storage · daily cost · estimated top-up · measured at|Kundenadresse · Restguthaben · Aufladedatum|Adresse client · crédit restant · recharge estimée|Адрес клиента · остаток · пополнение|Klant · resterend tegoed · factureerbare opslag · dagverbruik · opwaarderen · meettijdstip|客户 · 剩余余额 · 计费容量 · 每日费用 · 充值 · 测量时间|顧客・残高・課金容量・日額・補充・計測日時|Cliente · crédito · almacenamiento facturable · coste diario · recarga · medición
observedUsers|Customer accounts observed through deposits or root updates in the last 2,000 blocks|Kunden mit Root-Updates in den letzten 2.000 Blöcken|Clients observés sur les 2 000 derniers blocs|Клиенты за последние 2000 блоков|Klantaccounts met een storting of root-update in de laatste 2.000 blokken|最近 2000 个区块观测到的客户|直近2000ブロックで確認された顧客|Clientes observados en los últimos 2000 bloques
comparison|Expected and received storage rewards|Erwartete und erhaltene Speicherbelohnungen|Récompenses de stockage attendues et reçues|Ожидаемые и полученные награды за хранение|Verwachte en ontvangen opslagopbrengst|预期与实际存储奖励|ストレージ報酬の予測と実績|Recompensas de almacenamiento previstas y recibidas
model|Ideal with constant proven storage and no failed proofs · 1 TB per year = 1 TBY · 1 TBY = US$ 170|Ideal bei konstant nachgewiesenem Speicher ohne fehlgeschlagene Nachweise · 1 TB pro Jahr = 1 TBY · 1 TBY = 170 US$|Idéal avec un stockage prouvé constant et aucune preuve échouée · 1 To par an = 1 TBY · 1 TBY = 170 USD|При постоянном подтверждённом объёме без сбоев проверок · 1 ТБ в год = 1 TBY · 1 TBY = 170 USD|Ideaal bij constante bewezen opslag zonder mislukte bewijzen · 1 TB per jaar = 1 TBY · 1 TBY = US$ 170|假设已证明的存储量恒定且证明无失败 · 每年每 TB = 1 TBY · 1 TBY = 170 美元|証明済み容量が一定で証明の失敗がない場合 · 1 TB 年 = 1 TBY · 1 TBY = 170 米ドル|Ideal con almacenamiento probado constante y sin pruebas fallidas · 1 TB al año = 1 TBY · 1 TBY = 170 USD
rewardWallet|Reward wallet|Belohnungs-Wallet|Portefeuille de récompenses|Кошелёк для наград|Beloningswallet|奖励钱包|報酬ウォレット|Cartera de recompensas
storage|Proven storage|Nachgewiesener Speicher|Stockage prouvé|Подтверждённое хранение|Bewezen opslag|已证明的存储量|証明済み容量|Almacenamiento probado
expected|Expected|Erwartet|Attendu|Ожидается|Verwacht|预期收益|予測|Previsto
receivedPools|Received from pools|Von Pools erhalten|Reçu des pools|Получено от пулов|Ontvangen uit pools|矿池实际付款|プールからの受取|Recibido de los pools
difference|Difference|Differenz|Écart|Разница|Verschil|差额|差額|Diferencia
ofExpected|Share of expected|Anteil am Soll|Part de l’attendu|Доля от ожидаемого|Van verwacht|预期达成率|予測に対する割合|Porcentaje de lo previsto
licenses|Licenses|Lizenzen|Licences|Лицензии|Licenties|许可证|ライセンス|Licencias
licenseHint|Only unambiguously attributed rewards count per license.|Je Lizenz zählen nur eindeutig zugeordnete Belohnungen.|Seules les récompenses attribuées sans ambiguïté comptent par licence.|Для лицензии учитываются только однозначно отнесённые награды.|Alleen eenduidig gekoppelde bedragen tellen mee per licentie.|仅统计可明确归属到每张许可证的奖励。|ライセンスごとに明確に帰属する報酬のみを集計します。|Solo cuentan las recompensas atribuidas sin ambigüedad a cada licencia.
licenseId|License ID|Lizenz-ID|ID de licence|ID лицензии|Licentie-ID|许可证 ID|ライセンス ID|ID de licencia
license|License|Lizenz|Licence|Лицензия|Licentie|许可证|ライセンス|Licencia
status|Status|Status|Statut|Статус|Status|状态|状態|Estado
currentPool|Current pool|Aktueller Pool|Pool actuel|Текущий пул|Actuele pool|当前矿池|現在のプール|Pool actual
penalty|Penalty|Strafpunkte|Pénalité|Штраф|Penalty|处罚|ペナルティ|Penalización
activation|Activation date|Aktivierungsdatum|Date d’activation|Дата активации|Activatiedatum|激活日期|有効化日|Fecha de activación
owner|Owner|Eigentümer|Propriétaire|Владелец|Eigenaar|所有者|所有者|Propietario
rewardAddress|Reward address|Belohnungsadresse|Adresse de récompenses|Адрес наград|Beloningsadres|奖励地址|報酬アドレス|Dirección de recompensas
payments|Payments|Zahlungen|Paiements|Выплаты|Betalingen|付款|支払い|Pagos
assignedTby|Attributed TBY|Zugeordnete TBY|TBY attribués|Отнесённые TBY|Toegewezen TBY|已归属的 TBY|帰属済み TBY|TBY atribuidos
transactions|Transactions|Transaktionen|Transactions|Транзакции|Transacties|交易|取引|Transacciones
transactionHint|Verified payments to licenses owned by the selected wallets|Verifizierte Zahlungen an Lizenzen der ausgewählten Wallets|Paiements vérifiés des licences des portefeuilles sélectionnés|Подтверждённые выплаты по лицензиям выбранных кошельков|Geverifieerde betalingen voor licenties van de geselecteerde wallets|所选钱包持有的许可证的已核实付款|選択したウォレットが保有するライセンスへの確認済み支払い|Pagos verificados de licencias de las carteras seleccionadas
sortHistory|Sort history|Historie sortieren|Trier l’historique|Сортировка истории|Geschiedenis sorteren|历史排序|履歴の並べ替え|Ordenar historial
snapshotSuccess|Snapshot success %|Snapshot-Erfolg %|Snapshots réussis %|Успешные снимки %|Geslaagde snapshots %|快照成功率 %|スナップショット成功率 %|Instantáneas correctas %
snapshotTx|Snapshot attempts|Snapshot-Versuche|Tentatives de snapshot|Попытки снимка|Snapshotpogingen|快照尝试|スナップショット試行|Intentos de instantánea
failedTx|Failed snapshots|Fehlgeschlagene Snapshots|Snapshots échoués|Сбои снимков|Mislukte snapshots|失败快照|失敗した試行|Instantáneas fallidas
penaltyGains|Penalty increases ≥|Strafanstiege ≥|Hausses de pénalité ≥|Рост штрафов ≥|Penaltystijgingen ≥|罚分增量 ≥|ペナルティ増加 ≥|Aumentos de penalización ≥
proofChanges|Proof updates ≥|Proof-Updates ≥|Preuves actualisées ≥|Обновления доказательств ≥|Bewijsupdates ≥|证明更新 ≥|証明更新 ≥|Pruebas actualizadas ≥
archiveRanking|Reconstructed from chain history|Aus Chain-Daten rekonstruiert|Reconstitué depuis la chaîne|Восстановлено по блокчейну|Gereconstrueerd uit de blockchain|从链上数据重建|チェーン履歴から復元|Reconstruido desde la cadena
lossTby|Estimated missed TBY (priced/missed cycles)|Geschätzter TBY-Ausfall (bewertet/verpasst)|TBY manqués estimés (chiffrés/manqués)|Оценка упущенных TBY (оценено/пропущено)|Geschatte misgelopen TBY (berekend/gemist)|预计错失 TBY（已估算/错过周期）|推定逸失TBY（算定済み／失敗周期）|TBY perdidos estimados (valorados/perdidos)
streak|Consecutive penalties|Strafen in Folge|Pénalités consécutives|Штрафы подряд|Opeenvolgende penalties|连续罚分|連続ペナルティ|Penalizaciones consecutivas
syncAgain|Retry sync|Erneut synchronisieren|Relancer la synchronisation|Повторить синхронизацию|Synchronisatie opnieuw proberen|重试同步|同期を再試行|Reintentar sincronización
indexKey|API key required in Settings|API-Schlüssel in Einstellungen erforderlich|Clé API requise dans les paramètres|Укажите API-ключ в настройках|API-sleutel vereist in Instellingen|请在设置中填写密钥|設定でAPIキーが必要|Se necesita clave API en Ajustes
indexAuth|API key refused|API-Schlüssel abgelehnt|Clé API refusée|Ключ отклонён|API-sleutel geweigerd|密钥被拒绝|APIキーが拒否されました|Clave API rechazada
indexLimit|Rate limit reached|Anfragelimit erreicht|Limite de requêtes atteinte|Лимит запросов исчерпан|Aanvraaglimiet bereikt|已达到请求上限|リクエスト上限|Límite de peticiones
historyProgress|Pool-days checked {done}/{total} · unavailable {missing} · Subscan coverage {indexed}/{total}|Pool-Tage geprüft {done}/{total} · fehlen {missing} · Subscan {indexed}/{total}|Jours-pools vérifiés {done}/{total} · indisponibles {missing} · Subscan {indexed}/{total}|Пуло-дней проверено {done}/{total} · недоступно {missing} · Subscan {indexed}/{total}|Pooldagen gecontroleerd {done}/{total} · ontbrekend {missing} · Subscan-dekking {indexed}/{total}|已查池天数 {done}/{total} · 缺失 {missing} · Subscan {indexed}/{total}|確認済みプール日数 {done}/{total} · 欠損 {missing} · Subscan {indexed}/{total}|Días-pool comprobados {done}/{total} · faltantes {missing} · Subscan {indexed}/{total}
rankingDay|Ranking history (UTC)|Rangverlauf (UTC)|Historique du classement (UTC)|История рейтинга (UTC)|Rankinggeschiedenis (UTC)|排名历史 (UTC)|ランキング履歴 (UTC)|Historial de clasificación (UTC)
joinPool|Join node pool|Node-Pool beitreten|Rejoindre le pool|Вступление в пул|Toetreden tot nodepool|加入节点池|ノードプール参加|Unirse al pool
confirmReach|Confirm node reachability|Erreichbarkeit bestätigen|Confirmer la joignabilité|Подтверждение доступности узла|Bereikbaarheid node bevestigen|确认节点可达性|ノードの疎通確認|Confirmar accesibilidad del nodo
nodeSnapshot|Node snapshot|Node-Snapshot|Instantané du nœud|Снимок узла|Nodesnapshot|节点快照|ノードのスナップショット|Instantánea del nodo
userSnapshot|User snapshot|Benutzer-Snapshot|Instantané utilisateur|Снимок пользователя|Gebruikerssnapshot|用户快照|ユーザーのスナップショット|Instantánea del usuario
networkStorage|Confirm storage (network)|Speicher bestätigen (Netzwerk)|Confirmer le stockage (réseau)|Подтверждение хранения (сеть)|Opslag bevestigen (netwerk)|确认存储（网络）|ストレージ確認（ネットワーク）|Confirmar almacenamiento (red)
userStorage|Confirm storage (user)|Speicher bestätigen (Benutzer)|Confirmer le stockage (utilisateur)|Подтверждение хранения (пользователь)|Opslag bevestigen (gebruiker)|确认存储（用户）|ストレージ確認（ユーザー）|Confirmar almacenamiento (usuario)
batchCall|Batch call|Sammelaufruf|Appel groupé|Пакетный вызов|Batchaanroep|批量调用|一括呼び出し|Llamada por lotes
tokenTransfer|Token transfer|Tokenübertragung|Transfert de jetons|Перевод токенов|Tokenoverdracht|代币转账|トークン送金|Transferencia de tokens
unknownMethod|Unknown method|Unbekannte Methode|Méthode inconnue|Неизвестный метод|Onbekende methode|未知方法|不明なメソッド|Método desconocido
dateTime|Date and time (UTC)|Datum und Uhrzeit (UTC)|Date et heure (UTC)|Дата и время (UTC)|Datum en tijd (UTC)|日期与时间 (UTC)|日時 (UTC)|Fecha y hora (UTC)
poolOrSender|Pool or sender|Pool oder Absender|Pool ou émetteur|Пул или отправитель|Pool of afzender|矿池或发送方|プールまたは送信元|Pool o remitente
logIndex|Log index|Log-Index|Indice du log|Индекс лога|Logindex|日志索引|ログインデックス|Índice del registro
transaction|Transaction|Transaktion|Transaction|Транзакция|Transactie|交易|取引|Transacción
amount|Amount|Betrag|Montant|Сумма|Bedrag|金额|金額|Importe
walletHint|Rewards and averages use the selected period.|Belohnungen und Durchschnitte beziehen sich auf den gewählten Zeitraum.|Les récompenses et moyennes concernent la période sélectionnée.|Награды и средние рассчитаны за выбранный период.|Opbrengst en gemiddelde gelden voor de gekozen periode.|奖励与平均值按所选时段计算。|報酬と平均は選択期間を対象に計算します。|Las recompensas y las medias corresponden al período seleccionado.
balance|Balance|Saldo|Solde|Баланс|Saldo|余额|残高|Saldo
received|Received|Erhalten|Reçu|Получено|Ontvangen|已收款|受取|Recibido
recognized|Recognized reward|Erkannte Belohnung|Récompense reconnue|Распознанная награда|Herkende beloning|已识别奖励|確認済み報酬|Recompensa reconocida
other|Other / unrecognized|Sonstige / nicht erkannt|Autres / non reconnus|Прочие / не распознаны|Overig / niet herkend|其他或未识别|その他・未確認|Otros / no reconocidos
rewardPerDay|Reward per day|Belohnung pro Tag|Récompense par jour|Награда за день|Beloning per dag|每日奖励|1日あたりの報酬|Recompensa por día
manage|Manage|Verwalten|Gérer|Управление|Beheer|管理|管理|Gestionar
tbyContract|TBY contract|TBY-Vertrag|Contrat TBY|Контракт TBY|TBY-contract|TBY 合约|TBY コントラクト|Contrato TBY
demo|Show demo data|Demodaten anzeigen|Afficher les données de démo|Показать пример|Toon demodata|显示演示数据|デモデータを表示|Mostrar datos de ejemplo
share|Share|Anteil|Part|Доля|Aandeel|占比|割合|Proporción
txInput|Transaction input|Transaktionseingabe|Données de transaction|Входные данные транзакции|Transactie-input|交易输入|取引入力|Datos de transacción
input|Input|Eingabe|Entrée|Входные данные|Input|输入|入力|Entrada
remove|Remove {name}|{name} entfernen|Supprimer {name}|Удалить {name}|Verwijder {name}|移除 {name}|{name} を削除|Eliminar {name}
assigned|Unambiguously attributed|Eindeutig zugeordnet|Attribué sans ambiguïté|Однозначно отнесено|Eenduidig gekoppeld|已明确归属|帰属確定|Atribuido sin ambigüedad
shared|Shared, unattributed|Geteilt, nicht zugeordnet|Partagé, non attribué|Общая выплата без распределения|Gedeeld, niet toegewezen|共享，未分配|共有・未帰属|Compartido, sin atribuir
unknownLicense|Unknown license|Unbekannte Lizenz|Licence inconnue|Лицензия неизвестна|Licentie onbekend|许可证未知|ライセンス不明|Licencia desconocida
unknownReward|Unrecognized pool reward|Nicht erkannte Pool-Belohnung|Récompense de pool non reconnue|Награда пула не распознана|Geen herkende poolbeloning|未识别的矿池奖励|未確認のプール報酬|Recompensa de pool no reconocida
awaitDaily|Daily rewards appear after the first scan.|Tägliche Belohnungen erscheinen nach dem ersten Scan.|Les récompenses quotidiennes apparaissent après la première analyse.|Дневные награды появятся после первой проверки.|Dagopbrengsten verschijnen na de eerste scan.|首次扫描后显示每日收益。|初回スキャン後に日別報酬が表示されます。|Las recompensas diarias aparecen tras el primer escaneo.
unscanned|Not yet scanned|Noch nicht gescannt|Analyse en attente|Проверка ещё не выполнена|Nog niet gescand|尚未扫描|未スキャン|Aún sin escanear
partialDay|Partial UTC day|Unvollständiger UTC-Tag|Jour UTC incomplet|Неполный день UTC|Onvolledige UTC-dag|不完整 UTC 日|UTC の途中経過|Día UTC incompleto
walletDetails|Show wallet details|Wallet-Details anzeigen|Afficher le détail des portefeuilles|Показать данные кошельков|Toon walletdetails|查看钱包详情|ウォレットの詳細を表示|Ver detalles de las carteras
total|Total {amount}|Gesamt {amount}|Total {amount}|Всего {amount}|Totaal {amount}|合计 {amount}|合計 {amount}|Total {amount}
awaitComparison|The comparison appears after a TBY scan.|Der Vergleich erscheint nach einem TBY-Scan.|La comparaison apparaît après une analyse TBY.|Сравнение появится после проверки TBY.|De vergelijking verschijnt na een TBY-scan.|扫描 TBY 后显示对比。|TBY のスキャン後に比較を表示します。|La comparación aparece tras un escaneo de TBY.
comparisonPeriod|{start} to {end} UTC. Estimates use the proven storage at scan time for known licenses linked to this reward address.|{start} bis {end} UTC. Die Schätzung nutzt den beim Scan nachgewiesenen Speicher bekannter Lizenzen dieser Belohnungsadresse.|Du {start} au {end} UTC. L’estimation utilise le stockage prouvé lors de l’analyse pour les licences connues liées à cette adresse.|С {start} по {end} UTC. В оценке используется объём хранения на момент проверки для известных лицензий этого адреса наград.|{start} tot {end} UTC. De verwachting gebruikt de bewezen opslag bij de scan voor bekende licenties met dit beloningsadres.|{start} 至 {end} UTC。预期收益按扫描时此奖励地址关联的已知许可证的已证明存储量计算。|{start} から {end} UTC。予測はこの報酬アドレスにひも付く既知ライセンスのスキャン時点の証明済み容量を使用します。|De {start} a {end} UTC. La estimación usa el almacenamiento probado al escanear para las licencias conocidas de esta dirección.
storageIncomplete|Storage data is incomplete.|Speicherdaten sind unvollständig.|Les données de stockage sont incomplètes.|Данные о хранении неполные.|Opslaggegevens zijn onvolledig.|存储数据不完整。|容量データが不完全です。|Faltan datos de almacenamiento.
poolIncomplete|Pool recognition is incomplete.|Pool-Erkennung ist unvollständig.|L’identification des pools est incomplète.|Распознавание пулов неполное.|Poolherkenning is onvolledig.|矿池识别不完整。|プールの識別が不完全です。|La identificación de pools está incompleta.
demoData|Demo data|Demodaten|Données de démo|Демонстрационные данные|Demodata|演示数据|デモデータ|Datos de ejemplo
stale|Last known scan|Letzter bekannter Scan|Dernière analyse connue|Последняя известная проверка|Laatste bekende scan|最近的扫描记录|前回のスキャン|Último escaneo conocido
partialScan|Incomplete scan|Unvollständiger Scan|Analyse incomplète|Неполная проверка|Onvolledige scan|扫描不完整|不完全なスキャン|Escaneo incompleto
live|Live|Live|En direct|Актуально|Live|实时|ライブ|En directo
noPool|No recognized pool payments in this selection.|Keine erkannten Poolzahlungen in dieser Auswahl.|Aucun paiement de pool reconnu dans cette sélection.|В этой выборке нет распознанных выплат пулов.|Geen herkende poolbetalingen in de selectie.|所选范围内无已识别的矿池付款。|選択範囲に確認済みのプール支払いはありません。|No hay pagos de pools reconocidos en esta selección.
awaitPool|Scan your wallets to load pool payments.|Scanne deine Wallets, um Poolzahlungen zu laden.|Analysez vos portefeuilles pour charger les paiements des pools.|Проверьте кошельки, чтобы загрузить выплаты пулов.|Scan je wallets om poolbetalingen te laden.|扫描钱包以加载矿池付款。|プール支払いを読み込むにはウォレットをスキャンしてください。|Escanea tus carteras para cargar los pagos de los pools.
pool|Pool {id}|Pool {id}|Pool {id}|Пул {id}|Pool {id}|矿池 {id}|プール {id}|Pool {id}
poolUnknown|Unknown pool ID|Unbekannte Pool-ID|ID de pool inconnu|ID пула неизвестен|Pool-ID onbekend|矿池 ID 未知|プール ID 不明|ID de pool desconocido
paymentCount|Payments {n}|Zahlungen {n}|Paiements {n}|Выплаты {n}|Betalingen {n}|付款 {n} 笔|支払い {n} 件|Pagos {n}
addressLabel|Address label {address}|Adresslabel {address}|Libellé d’adresse {address}|Метка адреса {address}|Adreslabel {address}|地址标签 {address}|アドレスラベル {address}|Etiqueta de dirección {address}
licenseCount|Licenses {n}|Lizenzen {n}|Licences {n}|Лицензии {n}|Licenties {n}|许可证 {n} 张|ライセンス {n} 件|Licencias {n}
knownLicenseCount|Known licenses {n}|Bekannte Lizenzen {n}|Licences connues {n}|Известные лицензии {n}|Bekende licenties {n}|已知许可证 {n} 张|既知のライセンス {n} 件|Licencias conocidas {n}
activeCount|Active {n}|Aktiv {n}|Actives {n}|Активные {n}|Actief {n}|有效 {n} 张|稼働中 {n} 件|Activas {n}
poolCount|Pools {n}|Pools {n}|Pools {n}|Пулы {n}|Pools {n}|矿池 {n} 个|プール {n} 件|Pools {n}
storageCount|{n} GiB proven|{n} GiB nachgewiesen|{n} Gio prouvés|Подтверждено {n} ГиБ|{n} GiB bewezen|已证明 {n} GiB|証明済み {n} GiB|{n} GiB probados
penaltyCount|Penalty warnings {n}|Strafwarnungen {n}|Alertes de pénalité {n}|Предупреждения о штрафах {n}|Penaltywaarschuwingen {n}|处罚警告 {n} 条|ペナルティ警告 {n} 件|Avisos de penalización {n}
loadingLicenses|Loading licenses…|Lizenzen werden geladen…|Chargement des licences…|Загрузка лицензий…|Licenties ophalen…|正在加载许可证…|ライセンスを読み込み中…|Cargando licencias…
noLicenses|No DeNet licenses in this selection.|Keine DeNet-Lizenzen in dieser Auswahl.|Aucune licence DeNet dans cette sélection.|В этой выборке нет лицензий DeNet.|Geen DeNet-licenties voor deze selectie.|所选范围内无 DeNet 许可证。|選択範囲に DeNet ライセンスはありません。|No hay licencias DeNet en esta selección.
awaitLicenses|Licenses are not available yet.|Lizenzen sind noch nicht verfügbar.|Licences en attente.|Лицензии пока недоступны.|Licenties nog niet beschikbaar.|许可证暂不可用。|ライセンスはまだ利用できません。|Licencias aún no disponibles.
active|Active|Aktiv|Active|Активна|Actief|有效|稼働中|Activa
inactive|Inactive|Inaktiv|Inactive|Неактивна|Inactief|无效|停止中|Inactiva
noReceipts|No verified license payments in this selection.|Keine verifizierten Lizenzzahlungen in dieser Auswahl.|Aucun paiement de licence vérifié pour cette sélection.|Нет подтверждённых выплат по выбранным лицензиям.|Geen betalingen met een bewezen licentiekoppeling in deze selectie.|所选范围内无已核实的许可证付款。|選択範囲に確認済みのライセンス支払いはありません。|No hay pagos de licencia verificados en esta selección.
awaitScan|No scan results yet.|Noch keine Scanergebnisse.|Aucun résultat pour le moment.|Результатов проверки пока нет.|Nog geen scanresultaten.|暂无扫描结果。|スキャン結果はまだありません。|Aún no hay resultados.
txDetails|TBY contract {contract} · raw value {raw} · decimals {decimals} · log index {index}|TBY-Vertrag {contract} · Rohwert {raw} · Dezimalstellen {decimals} · Log-Index {index}|Contrat TBY {contract} · valeur brute {raw} · décimales {decimals} · indice {index}|Контракт TBY {contract} · исходное значение {raw} · знаков {decimals} · индекс лога {index}|TBY-contract {contract} · ruwe waarde {raw} · decimalen {decimals} · logindex {index}|TBY 合约 {contract} · 原始值 {raw} · 小数位 {decimals} · 日志索引 {index}|TBY コントラクト {contract} · 生の値 {raw} · 小数桁 {decimals} · ログインデックス {index}|Contrato TBY {contract} · valor bruto {raw} · decimales {decimals} · índice {index}
loadingInput|Loading transaction input…|Transaktionseingabe wird geladen…|Chargement des données de transaction…|Загрузка данных транзакции…|Input ophalen…|正在加载交易输入…|取引入力を読み込み中…|Cargando datos de transacción…
target|Target contract {address}|Zielvertrag {address}|Contrat cible {address}|Контракт назначения {address}|Doelcontract {address}|目标合约 {address}|対象コントラクト {address}|Contrato de destino {address}
none|None|Keiner|Aucun|Нет|Geen|无|なし|Ninguno
poolCandidates|Possible pool IDs {ids}. The split per payment is unknown.|Mögliche Pool-IDs {ids}. Die Aufteilung pro Zahlung ist unbekannt.|ID possibles des pools {ids}. La répartition par paiement est inconnue.|Возможные ID пулов {ids}. Распределение по выплатам неизвестно.|Mogelijke poolnummers {ids}. De verdeling per uitbetaling is onbekend.|可能的矿池 ID：{ids}。每笔付款的分配情况未知。|プール ID 候補 {ids}。支払いごとの配分は不明です。|Posibles ID de pool {ids}. Se desconoce el reparto por pago.
noInput|No transaction input.|Keine Transaktionseingabe.|Aucune donnée de transaction.|Входных данных нет.|Geen input.|无交易输入。|取引入力はありません。|No hay datos de transacción.
inputFailed|Could not load transaction input.|Transaktionseingabe konnte nicht geladen werden.|Impossible de charger les données de transaction.|Не удалось загрузить данные транзакции.|De transactie-input kon niet worden opgehaald.|无法加载交易输入。|取引入力を読み込めませんでした。|No se pudieron cargar los datos de transacción.
licenseFailed|Could not load licenses.|Lizenzen konnten nicht geladen werden.|Impossible de charger les licences.|Не удалось загрузить лицензии.|Licenties ophalen mislukt.|无法加载许可证。|ライセンスを読み込めませんでした。|No se pudieron cargar las licencias.
snapshotPartial|Showing the incomplete scan from {time}.|Unvollständiger Scan vom {time} wird angezeigt.|Affichage de l’analyse incomplète du {time}.|Показана неполная проверка от {time}.|Zichtbaar: onvolledige scan van {time}.|当前显示 {time} 的不完整扫描结果。|{time} の不完全なスキャンを表示しています。|Se muestra el escaneo incompleto de {time}.
snapshot|Showing the successful scan from {time}.|Erfolgreicher Scan vom {time} wird angezeigt.|Affichage de l’analyse réussie du {time}.|Показана успешная проверка от {time}.|Zichtbaar: geslaagde scan van {time}.|当前显示 {time} 的成功扫描结果。|{time} の成功したスキャンを表示しています。|Se muestra el escaneo correcto de {time}.
demoHint|Example data with fictional amounts and pool names.|Beispieldaten mit fiktiven Beträgen und Poolnamen.|Exemple avec des montants et des noms de pools fictifs.|Пример с вымышленными суммами и названиями пулов.|Voorbeeldgegevens met fictieve bedragen en poolnamen.|金额和矿池名称均为虚构示例。|金額とプール名は架空のサンプルです。|Datos de ejemplo con importes y pools ficticios.
ready|Ready to scan.|Bereit zum Scannen.|Prêt pour l’analyse.|Всё готово к проверке.|Klaar voor een scan.|已准备好扫描。|スキャンできます。|Listo para escanear.
invalidWallet|Enter a name and a valid, unique address. You can add up to ten wallets.|Gib einen Namen und eine gültige, eindeutige Adresse ein. Bis zu zehn Wallets sind möglich.|Saisissez un nom et une adresse valide et unique. Limite de dix portefeuilles.|Введите имя и действительный уникальный адрес. Можно добавить до десяти кошельков.|Kies een naam en een geldig, uniek adres. Je kunt maximaal tien wallets toevoegen.|请输入名称和有效且不重复的地址。最多添加十个钱包。|名前と有効な未登録アドレスを入力してください。最大10件まで追加できます。|Introduce un nombre y una dirección válida y única. Puedes añadir hasta diez carteras.
scanning|Scanning wallets on peaq…|Wallets werden auf peaq gescannt…|Analyse des portefeuilles sur peaq…|Проверка кошельков в peaq…|Wallets scannen op peaq…|正在扫描 peaq 钱包…|peaq のウォレットをスキャン中…|Escaneando carteras en peaq…
rpcBehind|The RPC is behind the previous scan.|Der RPC liegt hinter dem vorherigen Scan.|Le RPC est en retard sur l’analyse précédente.|RPC отстаёт от предыдущей проверки.|RPC loopt achter op de vorige scan.|RPC 落后于上次扫描。|RPC が前回のスキャンより遅れています。|El RPC va por detrás del escaneo anterior.
scanSuccess|Scanned through block {block} via {provider} at {time}.|Bis Block {block} über {provider} gescannt ({time}).|Analyse jusqu’au bloc {block} via {provider} à {time}.|Проверено до блока {block} через {provider} в {time}.|Scan voltooid tot en met blok {block} via {provider} om {time}.|已通过 {provider} 扫描至区块 {block}，时间 {time}。|{time} に {provider} 経由でブロック {block} までスキャンしました。|Escaneo hasta el bloque {block} mediante {provider} a las {time}.
scanFailed|Scan failed.|Scan fehlgeschlagen.|Échec de l’analyse.|Сбой проверки.|Scan mislukt.|扫描失败。|スキャンに失敗しました。|Falló el escaneo.
providerError|The data provider could not complete the request.|Der Datenanbieter konnte die Anfrage nicht abschließen.|Le fournisseur de données n’a pas pu traiter la demande.|Поставщик данных не смог выполнить запрос.|De dataprovider kon het verzoek niet voltooien.|数据提供方未能完成请求。|データ提供元がリクエストを完了できませんでした。|El proveedor de datos no pudo completar la solicitud.
balanceMissing|Wallet balance data is incomplete.|Wallet-Salden sind unvollständig.|Les soldes des portefeuilles sont incomplets.|Данные о балансах кошельков неполные.|De walletsaldi zijn onvolledig.|钱包余额数据不完整。|ウォレットの残高データが不完全です。|Faltan datos de saldo de las carteras.
historicalMissing|Historical pool or license data is incomplete.|Historische Pool- oder Lizenzdaten sind unvollständig.|Les données historiques des pools ou des licences sont incomplètes.|Исторические данные о пулах или лицензиях неполные.|Historische pool- of licentiegegevens zijn onvolledig.|历史矿池或许可证数据不完整。|過去のプールまたはライセンスのデータが不完全です。|Faltan datos históricos de pools o licencias.
activityMissing|Some license activity could not be verified.|Ein Teil der Lizenzaktivität konnte nicht geprüft werden.|L’activité de certaines licences n’a pas pu être vérifiée.|Не удалось проверить активность некоторых лицензий.|Niet alle licentieactiviteit kon worden gecontroleerd.|无法验证部分许可证的活动状态。|一部のライセンスの稼働状況を確認できませんでした。|No se pudo verificar la actividad de algunas licencias.
activationMissing|Activation data is missing for some licenses.|Für einige Lizenzen fehlen Aktivierungsdaten.|Il manque des données d’activation pour certaines licences.|Для некоторых лицензий отсутствуют данные активации.|Activatiegegevens ontbreken voor sommige licenties.|部分许可证缺少激活数据。|一部のライセンスの有効化データがありません。|Faltan datos de activación de algunas licencias.
subscanFallback|Subscan could not be verified. Licenses were checked directly on peaq.|Subscan konnte nicht bestätigt werden. Lizenzen wurden direkt auf peaq geprüft.|Subscan n’a pas pu être vérifié. Les licences ont été vérifiées directement sur peaq.|Данные Subscan не подтверждены. Лицензии проверены напрямую в peaq.|Subscan kon niet worden bevestigd. Licenties zijn rechtstreeks op peaq gecontroleerd.|无法验证 Subscan。已直接在 peaq 上核查许可证。|Subscan を確認できなかったため、peaq でライセンスを直接確認しました。|No se pudo verificar Subscan. Las licencias se comprobaron directamente en peaq.
poolChanged|Pool state changed in the payment block.|Der Pool-Zustand änderte sich im Zahlungsblock.|L’état du pool a changé dans le bloc de paiement.|Состояние пула изменилось в блоке выплаты.|De pooltoestand wijzigde in het uitbetalingsblok.|矿池状态在付款区块中发生变化。|支払いブロックでプール状態が変わりました。|El estado del pool cambió en el bloque del pago.
attributionUnclear|Historical evidence is insufficient to attribute this reward to a license.|Historische Nachweise reichen nicht für die Zuordnung zu einer Lizenz.|Les preuves historiques ne suffisent pas pour attribuer cette récompense à une licence.|Исторических данных недостаточно для привязки награды к лицензии.|Historische gegevens volstaan niet om de beloning aan een licentie toe te wijzen.|历史证据不足，无法将此奖励归属到许可证。|この報酬をライセンスに帰属させる履歴情報が不足しています。|No hay datos históricos suficientes para atribuir esta recompensa a una licencia.
rankings|Rankings|Ranglisten|Classements|Рейтинги|Klassement|排行榜|ランキング|Clasificaciones
rankingMethod|Score out of 100: proof recency (60 points over 24 hours) and penalty (40 points, minus 4 per penalty point).|Bis zu 100 Punkte: Aktualität des Nachweises (60 Punkte über 24 Stunden) und Strafpunkte (40 Punkte, minus 4 je Strafpunkt).|Score sur 100 : fraîcheur de la preuve (60 points sur 24 heures) et pénalité (40 points, moins 4 par point de pénalité).|Оценка из 100: давность доказательства (60 баллов за 24 часа) и штраф (40 баллов, минус 4 за единицу штрафа).|Score op 100: recent bewijs (60 punten over 24 uur) en penalty (40 punten, min 4 per strafpunt).|满分 100：证明时效性（24 小时内最高 60 分）和处罚（40 分，每点处罚扣 4 分）。|100点満点：証明の新しさ（24時間で最大60点）とペナルティ（40点から1ポイントにつき4点減点）。|Puntuación sobre 100: antigüedad de la prueba (60 puntos en 24 horas) y penalización (40 puntos, menos 4 por punto de penalización).
loadRankings|Load rankings|Ranglisten laden|Charger les classements|Загрузить рейтинги|Klassement laden|加载排行榜|ランキングを読み込む|Cargar clasificaciones
refreshRankings|Refresh rankings|Ranglisten aktualisieren|Actualiser les classements|Обновить рейтинги|Klassement vernieuwen|刷新排行榜|ランキングを更新|Actualizar clasificaciones
rankingScope|Ranking scope|Ranglistenbereich|Périmètre du classement|Область рейтинга|Klassement kiezen|排行榜范围|ランキング範囲|Ámbito de la clasificación
myLicenses|My licenses only|Nur meine Lizenzen|Mes licences uniquement|Только мои лицензии|Alleen mijn licenties|仅我的许可证|自分のライセンスのみ|Solo mis licencias
globalRank|Overall rank|Gesamtrang|Rang général|Общее место|Algemene rang|总排名|総合順位|Puesto general
poolRank|Pool rank|Rang im Pool|Rang dans le pool|Место в пуле|Rang in pool|池内排名|プール内順位|Puesto en el pool
quality|Score|Punkte|Score|Оценка|Score|得分|スコア|Puntuación
lastProof|Last proof|Letzter Nachweis|Dernière preuve|Последнее доказательство|Laatste bewijs|最近证明|最終証明|Última prueba
reachable|TCP reachability|TCP-Erreichbarkeit|Accessibilité TCP|Доступность по TCP|TCP-bereikbaarheid|TCP 可达性|TCP 到達性|Accesibilidad TCP
tcpYes|Reachable|Erreichbar|Accessible|Доступно|Bereikbaar|可达|到達可能|Accesible
tcpNo|Unreachable|Nicht erreichbar|Inaccessible|Недоступно|Onbereikbaar|不可达|到達不可|Inaccesible
previousPage|Previous|Zurück|Précédent|Назад|Vorige|上一页|前へ|Anterior
nextPage|Next|Weiter|Suivant|Далее|Volgende|下一页|次へ|Siguiente
rankingLimits|Rankings compare licenses. Penalties reflect failed proofs. TCP checks are separate and only run for configured endpoints.|Ranglisten vergleichen Lizenzen. Strafen spiegeln fehlgeschlagene Nachweise wider. TCP-Tests laufen separat nur für konfigurierte Endpunkte.|Les classements comparent les licences. Les pénalités reflètent les preuves échouées. Les contrôles TCP sont séparés et limités aux adresses configurées.|Рейтинги сравнивают лицензии. Штрафы отражают неудачные доказательства. TCP проверяется отдельно для настроенных адресов.|Het klassement vergelijkt licenties. Penalties weerspiegelen mislukte bewijzen. TCP-controles staan apart en draaien enkel voor ingestelde adressen.|排行榜比较许可证。处罚反映失败的证明。TCP 检查单独执行，仅检查已配置的端点。|ランキングはライセンスを比較します。ペナルティは証明の失敗を反映します。TCP チェックは設定済みの接続先だけを個別に検査します。|La clasificación compara licencias. Las penalizaciones reflejan pruebas fallidas. La comprobación TCP se realiza por separado y solo para los destinos configurados.
allPools|All pools|Alle Pools|Tous les pools|Все пулы|Alle pools|所有池|全プール|Todos los pools
loadingRankings|Loading on-chain rankings…|On-Chain-Ranglisten werden geladen…|Chargement des classements sur la chaîne…|Загружаются рейтинги блокчейна…|On-chain klassement laden…|正在加载链上排行榜…|オンチェーンランキングを読み込み中…|Cargando clasificaciones de la cadena…
rankingSummary|{pools} pools · {licenses} licenses · block time {time}|{pools} Pools · {licenses} Lizenzen · Blockzeit {time}|{pools} pools · {licenses} licences · heure du bloc {time}|Пулов: {pools} · лицензий: {licenses} · время блока {time}|{pools} pools · {licenses} licenties · bloktijd {time}|{pools} 个池 · {licenses} 张许可证 · 区块时间 {time}|{pools} プール · {licenses} ライセンス · ブロック時刻 {time}|{pools} pools · {licenses} licencias · hora del bloque {time}
rankingPartial|Placement is provisional: some pools or proof times could not be verified.|Platzierung vorläufig: Einige Pools oder Nachweiszeiten konnten nicht geprüft werden.|Classement provisoire : certains pools ou horaires de preuve n’ont pas pu être vérifiés.|Места предварительные: часть пулов или времён доказательств не подтверждена.|De rang is voorlopig: sommige pools of bewijstijden konden niet worden bevestigd.|部分池或证明时间无法验证，排名为暂定。|一部のプールまたは証明時刻を確認できなかったため、順位は暫定です。|Puestos provisionales: no se pudieron verificar algunos pools u horas de prueba.
rankingConfigError|The node endpoint configuration could not be read.|Die Node-Endpunktkonfiguration konnte nicht gelesen werden.|La configuration des adresses des nœuds n’a pas pu être lue.|Не удалось прочитать настройки адресов узлов.|De configuratie van nodeadressen kon niet worden gelezen.|无法读取节点端点配置。|ノードの接続先設定を読み込めませんでした。|No se pudo leer la configuración de los nodos.
rankingEmpty|No licenses match this selection.|Keine Lizenzen entsprechen dieser Auswahl.|Aucune licence ne correspond à cette sélection.|Нет лицензий для выбранного фильтра.|Geen licenties in deze selectie.|当前筛选条件下无许可证。|選択条件に一致するライセンスがありません。|Ninguna licencia coincide con la selección.
rankingFailed|Could not refresh rankings.|Ranglisten konnten nicht aktualisiert werden.|Impossible d’actualiser les classements.|Не удалось обновить рейтинги.|Klassement vernieuwen mislukt.|无法刷新排行榜。|ランキングを更新できませんでした。|No se pudieron actualizar las clasificaciones.
poolTxLoading|Loading the Subscan transaction sample…|Subscan-Transaktionsstichprobe wird geladen…|Chargement de l’échantillon Subscan…|Загрузка выборки транзакций Subscan…|Subscan-transactiesteekproef laden…|正在加载 Subscan 交易样本…|Subscan の取引サンプルを読み込み中…|Cargando muestra de transacciones de Subscan…
poolTxKey|Set SUBSCAN_API_KEY to show recent failed transactions for this pool.|SUBSCAN_API_KEY festlegen, um kürzlich fehlgeschlagene Pool-Transaktionen zu sehen.|Définissez SUBSCAN_API_KEY pour afficher les transactions récentes échouées du pool.|Укажите SUBSCAN_API_KEY для просмотра недавних неудачных транзакций пула.|Stel SUBSCAN_API_KEY in voor recente mislukte transacties van deze pool.|设置 SUBSCAN_API_KEY 以显示此池近期失败的交易。|SUBSCAN_API_KEY を設定すると、このプールの最近の失敗取引を表示できます。|Configura SUBSCAN_API_KEY para ver las transacciones fallidas recientes de este pool.
poolTxSample|Subscan sample: {failed} failed out of {total} recent direct pool transactions.|Subscan-Stichprobe: {failed} von {total} jüngsten direkten Pool-Transaktionen fehlgeschlagen.|Échantillon Subscan : {failed} échecs sur {total} transactions directes récentes du pool.|Выборка Subscan: неудачных {failed} из {total} недавних прямых транзакций пула.|Subscan-steekproef: {failed} mislukt van {total} recente directe pooltransacties.|Subscan 样本：近期 {total} 笔直接池交易中有 {failed} 笔失败。|Subscan サンプル：最近のプール直接取引 {total} 件中 {failed} 件が失敗。|Muestra de Subscan: {failed} fallidas de {total} transacciones directas recientes del pool.
poolTxUnavailable|Subscan transaction sample unavailable.|Subscan-Transaktionsstichprobe nicht verfügbar.|Échantillon de transactions Subscan indisponible.|Выборка транзакций Subscan недоступна.|Subscan-transactiesteekproef niet beschikbaar.|Subscan 交易样本不可用。|Subscan の取引サンプルを取得できません。|La muestra de transacciones de Subscan no está disponible.
`.trim().split('\n');

const strings = Object.fromEntries(messages.map(row => {
  const [key, ...values] = row.split('|');
  return [key, values];
}));
const locales = Object.keys(languages);
export function translate(language, key, values = {}) {
  const translations = strings[key];
  const template = translations?.[locales.indexOf(language)] ?? translations?.[0] ?? key;
  return template.replace(/\{(\w+)\}/g, (token, name) => Object.hasOwn(values, name) ? values[name] : token);
}
