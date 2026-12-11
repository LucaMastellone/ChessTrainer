# Guida tecnica e passaggio di consegne per ChessTrainer

> Documento informativo per sviluppatori e assistenti IA che lavorano sul progetto. Fotografia del codice locale e delle prove disponibili all’11 dicembre 2026: il codice effettivo e le richieste successive dell'utente hanno sempre precedenza. Non trattare le possibili migliorie elencate qui come funzionalità già implementate. **Attenzione:** la guida aggiornata descrive anche modifiche presenti sul PC originale che al momento dell’aggiornamento non erano ancora state pubblicate nel codice della repository.

## 1. Obiettivo e contesto del prodotto

ChessTrainer è un'estensione sperimentale per browser Chromium, sviluppata con Brave su Windows, per aiutare una persona principiante a studiare gli scacchi giocando contro i **bot** di Chess.com e rivedendo partite concluse. L'idea è combinare:

1. riconoscimento automatico delle mosse della partita contro il computer;
2. valutazione locale di Stockfish dopo le mosse del giocatore;
3. commenti opzionali di Qwen via Ollama, costruiti a partire da fatti concreti;
4. suggerimenti di mossa soltanto su richiesta esplicita;
5. revisione PGN con scacchiera e momenti critici;
6. manuale delle aperture con scacchiera e progressioni;
7. simulazione interna delle aperture con Maia-3 come avversario.

La lingua dell'interfaccia e dei commenti è l'italiano. L'utente apprezza spiegazioni **specifiche per la posizione**, non definizioni elementari o frasi ripetitive. Predilige esecuzione locale e gratuita, riscontro rapido e controllo sulla richiesta di suggerimenti. Il computer dichiarato ha processore Intel Core Ultra 7 e 32 GB di RAM. Queste caratteristiche sono contesto del dispositivo originale, non requisiti minimi universali.

L'utente ha esplicitamente richiesto che l'assistenza durante la partita sia limitata ai bot. Non introdurre aiuto durante partite contro persone o suggerimenti automatici di prossima mossa. Il filtro attuale è basato sull'URL e sull'interfaccia di Chess.com: non prova indipendentemente ogni condizione d'uso.

## 2. Stato, accesso e organizzazione

- Repository: `LucaMastellone/ChessTrainer`, privata nel momento della stesura; ramo di lavoro pubblicato `main`.
- Il progetto dell'estensione è nella sottocartella `allenatore-scacchi/`; caricare in Brave **questa**, non la radice della repository. Le modifiche locali successive all’ultimo commit potrebbero non essere state pubblicate: confrontare sempre lo stato effettivo prima di operare su GitHub.
- `README.md` nella radice e `allenatore-scacchi/README.md` sono due copie della guida utente complete al momento della stesura. Se si cambiano istruzioni o funzionalità, valutarne l'aggiornamento coordinato. `LEGGIMI.md` è una guida più breve; `IA-LOCALE.md` descrive in parte la configurazione originale e non è una guida portabile completa.
- Non sono previste integrazioni Android. Chrome potrebbe funzionare, ma lo sviluppo e le prove principali riguardano Brave/Windows; non dichiarare compatibilità verificata con browser non testati.
- I file nel percorso `work/` dell'ambiente originale erano strumenti temporanei esterni alla repository. Non assumere che esistano in un nuovo checkout. I test portabili si trovano in `allenatore-scacchi/tests/`.
- La configurazione originale di Ollama era in `C:\Users\maste\Desktop\Ollama` con `ollama.exe`, `models/` e `Avvia-Ollama.cmd`. È un dato specifico di quella macchina, non un requisito né una directory contenuta nel repository. Non incorporare nomi utente o ID dell'estensione nel codice distribuito.

Per le istruzioni rivolte all'utente finale e l'installazione, consultare prima il README. Questo documento spiega dettagli interni e vincoli utili a chi modifica il progetto.

## 3. Mappa dei file principali

| Percorso relativo a `allenatore-scacchi/` | Responsabilità |
| --- | --- |
| `manifest.json` | Manifest V3; permessi, content script, pannello laterale, host Ollama e CSP WebAssembly. |
| `background.js` | Configura l'apertura del side panel al clic sull'icona. |
| `content.js` | Riceve messaggi `board`, legge il DOM della pagina del computer e restituisce disposizione dei pezzi e orientamento. |
| `panel.html`, `style.css` | Interfaccia principale: stato live, IA, suggerimenti, manuale e revisione. |
| `panel.js` | Stato della partita, rilevamento, worker Stockfish e coda, Ollama, suggerimenti e revisione PGN. È il principale punto di concentrazione della logica. |
| `coach-facts.js` | Estrae e ordina fatti scacchistici, chiede a Qwen un ID e filtra l’eventuale chiarimento. È usato nel live e nella simulazione. |
| `insight.js` | Logica precedente di selezione dei temi: non è il percorso corrente dei commenti in `panel.js` e `training.js`; verificarne i riferimenti prima di rimuoverla. |
| `training.js` | Simulazione delle aperture: scacchiera, riproduzione, varianti, chiamate a Maia e selezione dei commenti. |
| `maia-local/server.py`, `Avvia-Maia.cmd` | Servizio locale Python per il motore Maia e launcher Windows. Runtime, dipendenze, codice del motore e pesi sono preparati localmente e non sono una dipendenza automaticamente installata dal repository. |
| `coach.js` | Modulo precedente con `contestoMossa`; non è importato dal flusso attuale di `panel.js`. Verificare i riferimenti prima di considerarlo attivo o rimuoverlo. |
| `openings.html`, `openings.js`, `openings.css` | Manuale autonomo, usato anche in un iframe nel pannello con `?embedded=1`. |
| `openings-data/openings.json`, `*.tsv` | Catalogo locale di aperture; JSON usato in esecuzione, TSV e licenza associati. |
| `vendor/chess.js` | Libreria scacchistica 1.4.0 inclusa. |
| `vendor/stockfish.js`, `vendor/stockfish.wasm` | Stockfish.js 17.1 incluso; eseguito come worker WebAssembly. |
| `tests/*.test.mjs` | Test Node per alcuni casi di affidabilità. |
| `Avvia-IA.cmd`, `avvia-ia.ps1` | Launcher legacy che cercano `runtime/ollama.exe` e `models/` accanto a loro. Tali cartelle non sono incluse nel repository. |

Non modificare alla leggera i file di terze parti in `vendor` né perdere i rispettivi file di licenza. Stockfish è GPL-3.0, chess.js BSD-2-Clause, i dati chess-openings sono CC0. Consultare le licenze effettive e le condizioni dei componenti prima di una redistribuzione.

## 4. Flusso di rilevamento live

### 4.1 Contratto con la pagina

`manifest.json` inietta `content.js` su `https://www.chess.com/play/computer*`; lo script controlla inoltre che il pathname rispetti `/play/computer` seguito da `/` o fine stringa. Il pannello interroga soltanto la scheda attiva nella finestra attiva e vincola l'allenamento a `tabId`. Cambiare scheda può sospendere il rilevamento finché non si ritorna a una posizione verificabile.

Su `chrome.tabs.sendMessage(tabId, {type:'board'})`, il content script cerca esattamente una scacchiera `wc-chess-board` o `chess-board` contenente `.piece`. Legge classi del pezzo (`wp`, `bn`, ecc.) e della casa (`square-XY`, file e traversa 1–8), restituisce `{placement, color}`: `placement` è **solo la prima parte della FEN**, non contiene il turno o i diritti speciali; `color` dipende dalla classe `flipped`. Un DOM ambiguo o illeggibile produce `{error: ...}`.

Questo accoppiamento ai dettagli del DOM può rompersi con aggiornamenti di Chess.com, animazioni o scacchiere duplicate. Non dedurre dal solo placement il turno, l'arrocco o l'en passant a partita già iniziata.

### 4.2 Stato e riconciliazione

`panel.js` mantiene un'istanza `Chess`, `active`, `waiting`, `player`, `previous`, `stable`, `busy`, `epoch`, i candidati di posizione e altre variabili. `tick()` gira ogni 200 ms e ignora chiamate sovrapposte con `busy`.

- In attesa, il riconoscimento parte dalla scacchiera iniziale. Se l'orientamento è Nero, può ricostruire una singola prima mossa del Bianco già effettuata dal bot quando il match è univoco. La stessa disposizione iniziale deve essere osservata più di una volta.
- Nel gioco attivo, una posizione cambiata deve essere osservata stabilmente. Il codice prova prima tutte le mosse legali da `game`; se nessuna corrisponde, prova sequenze di due semimosse. Accetta solo una sequenza univoca.
- A ogni mossa ricostruita, aggiorna `game`. Solo una mossa con colore uguale a `player` avvia valutazione e commento live.
- Errori temporanei di lettura non fermano subito la sessione: dopo circa 1,2 s il pannello sospende il suggerimento in attesa di una posizione verificabile. L'interfaccia si ripristina quando la posizione diventa nuovamente riconoscibile.
- `epoch` e `playerMoveNumber` impediscono ad alcuni risultati asincroni di aggiornare una partita o una mossa ormai superata. `Riavvia rilevamento` invalida la sessione, interrompe la richiesta IA corrente e torna in attesa.

Questi meccanismi sono conservativi, ma non costituiscono un salvataggio persistente della partita e non consentono di ricostruire arbitrariamente un medio gioco o tre o più semimosse perse. Rivedere i casi di reset, nuova partita, animazioni, orientamento, promozione, arrocco ed en passant quando si modifica la sincronizzazione.

## 5. Motore Stockfish e valutazione

Il worker `vendor/stockfish.js` riceve `uci`, poi `position fen ...` e `go depth 12`. `onmessage` interpreta `uciok`, `score cp|mate`, `pv` e `bestmove`. `analyse(fen)` serializza le richieste tramite una promessa `queue` condivisa da live, suggerimenti e revisione. Matto e patta terminali sono gestiti prima dell'invio al worker.

Per una mossa vengono analizzate posizione precedente e successiva; `whiteScore` normalizza il segno e `moveLoss` stima il peggioramento in centipawn, con un caso speciale se la mossa coincide con il `bestmove` o termina in matto. Questa è una **stima**, non una classificazione ufficiale di Chess.com né una prova matematica della qualità della mossa. Il valore per il matto è rappresentato internamente con un punteggio convenzionale, non confrontabile sempre linearmente con un centipawn.

Soglie attuali in `label(loss)`:

- `<35`: buona mossa;
- `<100`: piccola imprecisione;
- `<250`: mossa da rivedere;
- altrimenti: possibile errore importante.

`avviaMotore()` crea il worker e tenta di ricrearlo dopo un errore durante una richiesta; una singola analisi che non restituisce risposta entro 30 secondi viene interrotta e il worker riavviato. L'attesa dell'avvio UCI ha un timeout separato. Gli esiti vengono segnalati al pannello; non assumere che ogni tipo di errore, compreso un errore iniziale prima di una richiesta, sia recuperato automaticamente.

**Rischio progettuale:** la coda è globale e FIFO; analisi obsolete e revisione lunga possono ritardare il feedback live o il suggerimento. L'invalidazione dei risultati tramite `epoch` non equivale alla cancellazione dei job del worker. Se si introduce priorità o cancellazione, testare rigorosamente protocollo UCI, associazione delle risposte, promesse sospese e assenza di risultati su posizioni sbagliate.

## 6. IA locale: modello, prompt e ciclo di vita

### 6.1 Configurazione effettiva

Per i commenti il codice usa **`qwen3:4b-instruct`** tramite Ollama `POST http://127.0.0.1:11434/api/generate`. Il modello è facoltativo e disattivabile nel pannello e nella simulazione. `scegliConQwen` usa uno schema JSON con `id` e `spiegazione`, `stream:false`, `keep_alive:'30m'`, `temperature:0.2`, `num_predict:90`, `num_ctx:2048`, `num_thread:4` e timeout gestito dal chiamante di 30 secondi. Il precaricamento live usa le stesse impostazioni di contesto e thread, un prompt vuoto e un flag che si resetta in caso di errore.

Ollama deve consentire l'origine `chrome-extension://<ID_ESTENSIONE>` tramite `OLLAMA_ORIGINS`; l'ID varia fra installazioni. Il runtime Ollama e il modello non sono parte del repository. Non inviare posizioni a servizi remoti né aggiungere telemetria senza istruzioni dell'utente.

### 6.2 Scelta dei fatti e filtro dei commenti

`coach-facts.js` espone `fattiDidattici`, `sceltaVerificata`, `filtraSpiegazione` e `scegliConQwen`. Dopo una mossa usa chess.js per ordinare fino a tre fatti con priorità comparabile: risposte avversarie che catturano, attacchi, attacchi doppi, case controllate a difesa di un pezzo minacciato e, se non emerge altro, nuovo controllo di case centrali. Riduce gli avvisi ripetuti su minacce già presenti; gestisce la casa del pedone catturato en passant. Una cattura legale è una possibilità, non una sequenza forzata; il controllo geometrico di una casa non garantisce una ricattura legale o vantaggiosa.

Nel live, `panel.js` mostra subito il fatto con punteggio più alto; se non c'è un tema individuato mostra uno stato prudente. Se è disponibile solo un fatto a priorità bassa non chiama Qwen. Altrimenti Qwen può scegliere un ID presente tra i candidati e proporre un chiarimento. Quando Stockfish rileva `loss >= 70` e la prima mossa della PV è una cattura valorizzata, il pannello può sostituire il riscontro con il fatto più rilevante e avviare una nuova selezione.

Il testo di base è generato dal programma; `sceltaVerificata` accetta solo un ID candidato e `filtraSpiegazione` elimina tra l'altro risposte troppo lunghe o incomplete, ripetizioni, alcune frasi generiche e case o pezzi non presenti nel fatto. Un eventuale chiarimento accettato è esplicitamente attribuito a Qwen. **È un filtro euristico, non una verifica semantica**: può scartare risposte utili oppure lasciare passare una frase sbagliata. In caso di timeout, errore, scelta non valida o chiarimento scartato resta il fatto di base. Non garantire la verità delle spiegazioni o che tutte le possibilità rilevanti siano state rilevate.

`AbortController`, `aiRequest`, `epoch` e `playerMoveNumber` evitano per quanto previsto dal codice che selezioni obsolete aggiornino sessioni o mosse successive. Nella simulazione `training.js` usa gli stessi fatti e lo stesso filtro, ma avvia un eventuale Qwen dopo la risposta di Maia per ridurre la sovrapposizione CPU. I commenti della simulazione non ricevono un confronto Stockfish completo.


### 6.3 Misure precedenti e prossime decisioni

Il 10 dicembre 2026, prima del passaggio allo schema di selezione fatti, sono state effettuate sul PC originale dieci richieste dirette consecutive al server con il modello già caricato: **0,83 s al primo token e 3,96 s alla risposta completa in media**, con tempi completi tra 2,70 e 6,34 s. Le richieste ripetevano due volte cinque brevi scenari sintetici; non erano una misurazione completa del tempo dalla mossa reale alla comparsa nell'estensione. Le risposte contenevano anche affermazioni errate o non supportate. Il modello risultava su CPU, con GPU integrata non abilitata in quell'esecuzione. Carichi diversi e avvio a freddo possono dare risultati diversi.

È stato discusso un eventuale confronto con `qwen3.5:9b`, non una sua installazione o adozione. Non assumere che sia più rapido o più accurato in questo progetto. Un confronto utile usa posizioni e prompt equivalenti, più ripetizioni, modello caricato e a freddo separatamente, tempi completi e primo token, verifica delle affermazioni e disponibilità di memoria. L'utente aveva espresso interesse per feedback quasi immediato: considerare un modello più grande per la revisione solo dopo aver verificato prestazioni e qualità.

## 7. Suggerimenti e revisione PGN

`Mostra suggerimento` esegue `analyse` sulla FEN corrente solo al clic; formatta la mossa UCI e al massimo tre semimosse della PV. Controlla che la sessione e la FEN siano ancora correnti prima di aggiornare il testo. Non rendere automatica la mossa consigliata.

La revisione accetta testo incollato o file `.pgn`/`.txt`, caricato con `Chess.loadPgn`. Richiede una partita terminale secondo chess.js o un tag `[Result "1-0"]`, `[Result "0-1"]` o `[Result "1/2-1/2"]`; una resa può quindi essere ammessa attraverso il tag. Analizza posizioni prima e dopo ciascuna semimossa, con cache locale per FEN, ed elenca ogni mossa con perdita stimata `>=60` centipawn. La soglia è diversa dai confini delle etichette di `label`.

`reviewMoves`, `reviewIndex`, `reviewResults` e `reviewAlternative` controllano la scacchiera e la lista. Sono presenti inizio, avanti, indietro, rotazione e visualizzazione dell'alternativa calcolata dalla posizione prima della mossa. Non è un'analisi esaustiva delle intenzioni o garanzia di trovare tutti i momenti importanti. Non promettere che la revisione generi commenti Qwen: l'implementazione attuale usa Stockfish e testo deterministico.

## 8. Manuale delle aperture

`panel.html` include un iframe lazy `manualFrame`; `Apri nel pannello` carica `openings.html?embedded=1`, mentre `Apri in una scheda` apre `openings.html` con `chrome.tabs.create`. Stesso codice e catalogo servono entrambe le presentazioni. Il parametro aggiunge `body.embedded`, le cui regole CSS adattano la visualizzazione. La lista è a sinistra della scacchiera e le varianti sono nel riquadro di studio sotto la scacchiera; dimensioni e navigabilità vanno verificate anche nel side panel stretto.

`openings.js` carica `openings-data/openings.json`; un array di famiglie contiene traduzioni/alias e brevi idee per alcune aperture. La ricerca normalizza maiuscole e accenti e filtra anche ECO e PGN; i risultati sono mostrati in gruppi da 100. Le mosse sono riprodotte con chess.js. Le continuazioni vengono raggruppate per mossa successiva tra le righe con lo stesso prefisso, senza affermare che siano esaustive di tutte le mosse legali.

Il catalogo attuale contiene 3.865 righe nominate. I nomi sono prevalentemente inglesi e le descrizioni specifiche coprono alcune famiglie; non spacciare il catalogo per un manuale completo di ogni sequenza o per commenti approfonditi su ogni variante.

### 8.1 Simulazione e varianti

Il pulsante `Apri allenamento aperture` apre, nella stessa pagina del manuale e anche nella versione incorporata, una vista con catalogo ricercabile a sinistra e scacchiera interattiva a destra. `training.js` consente di scegliere linea, colore e pezzo di promozione. `Inizia partita` riproduce automaticamente l'intera sequenza selezionata, per entrambi i colori; `Riavvia simulazione` la ricomincia e invalida le richieste precedenti. Al termine, il giocatore può muovere liberamente; se è il turno del bot, `Continua contro Maia` lascia tempo per scegliere una variante prima di avviare il motore.

Sotto la scacchiera, `Varianti da questa posizione` filtra le linee del catalogo per **prefisso SAN esatto** della cronologia corrente. Scegliere una linea compatibile prosegue automaticamente dalla posizione attuale, anche interrompendo la riproduzione o una richiesta del motore in corso. Non vengono rilevate trasposizioni ottenute con ordini diversi. La ricerca mappa tra gli altri `aperta`/`chiusa` a `open`/`closed`, e alcune linee siciliane hanno etichette italiane; non tutte le varianti sono tradotte. Selezionare una nuova apertura dal catalogo principale richiede di avviare/riavviare la simulazione.

Dopo la linea/variante, `training.js` invia `{fen, moves}` con cronologia SAN a `POST http://127.0.0.1:18765/move`, applica solo una risposta UCI legale e conserva la possibilità di riprovare in caso di errore. La simulazione è indipendente dalla partita Chess.com. Maia sceglie le mosse; Qwen è facoltativo e non sceglie più le mosse dell'avversario.

### 8.2 Servizio Maia locale

`Avvia-Maia.cmd` avvia `maia-local/server.py`, che espone un server HTTP su `127.0.0.1:18765`, con `GET /health` e `POST /move`. Il server ricostruisce le mosse con python-chess, confronta la FEN, rifiuta input incoerenti e convalida la mossa del motore. Un lock serializza le richieste. Il servizio non registra le posizioni nel log, accetta origini Chromium `chrome-extension://[a-p]{32}` e client locali senza Origin: **non è autenticato**, quindi non esporre la porta in rete e non presumere che ogni altra estensione locale sia attendibile.

Il processo figlio esegue Maia-3 5M con Python/torch CPU, checkpoint locale, `--elo 1200`, `--temperature 0`, cronologia UCI e due thread OpenMP/MKL. Il valore Elo è una configurazione del modello, non una garanzia del livello reale. Il servizio precalcola una richiesta iniziale prima di dichiararsi pronto. L'utente deve lasciare aperto il launcher; per i commenti Qwen deve avviare Ollama separatamente. La configurazione originale si trova nella cartella locale dell'estensione; `AVVIO-MAIA.md` riassume i percorsi.

La cartella `maia-local/python/`, il codice locale `maia-local/maia3/` e il checkpoint `maia-local/maia3-5m.pt` sono esclusi dal Git tramite `maia-local/.gitignore`: il solo clone non installa il motore. L'installazione locale del runtime e del modello occupava circa 660 MiB complessivi, con checkpoint di circa 21 MB. Il codice Maia usa AGPL-3.0; verificare separatamente diritti e licenze dei pesi e delle altre dipendenze prima di redistribuire. Il progetto non ha ancora un installer generalizzato per riprodurre questo ambiente su un altro computer.

### 8.3 Confronto empirico precedente

Sul PC originale, Maia-3 5M su CPU, preimpostazione 1200 e scelta deterministica, è stato confrontato con Qwen 3 4B come avversario su 12 posizioni (otto con Nero e quattro con Bianco), una risposta per posizione. Maia ha restituito 12 mosse legali con tempo medio a caldo circa 0,08 s; Qwen, vincolato all'elenco di mosse legali, 12 su 12 con media circa 1,89 s. Otto posizioni Qwen erano già state provate e potevano beneficiare della cache; l'avvio di Maia ha richiesto circa 5,2 s. Stockfish a profondità 12 ha dato, su quel campione, un peggioramento medio indicativo di circa 0,10 pedoni per Maia e 1,30 per Qwen: risultati non generalizzabili a forza Elo o partite intere. Maia non genera spiegazioni in linguaggio naturale.

## 9. Installazione, sicurezza e privacy

- Il browser carica la cartella contenente `manifest.json` come estensione non pacchettizzata. Il pannello deve restare aperto per l'osservazione live.
- `manifest.json` richiede `sidePanel`, `tabs` e accesso host a Chess.com, `http://127.0.0.1:11434/*` per Ollama e `http://127.0.0.1:18765/*` per Maia. La CSP permette `wasm-unsafe-eval` per Stockfish. Eventuali nuovi permessi vanno minimizzati e spiegati.
- Il modello opera tramite loopback; non c'è una API IA esterna nel flusso corrente. Il caricamento del sito e il download del modello usano Internet. L'utente può disabilitare l'IA e continuare a usare Stockfish.
- `OLLAMA_ORIGINS` deve contenere l'origine dell'estensione che effettua la richiesta; la variabile deve essere impostata nel processo che avvia il server. Controllare eventuali processi già in ascolto e le istruzioni aggiornate di Ollama.
- Non inserire API key, contenuti privati della partita, dati personali, modelli scaricati o percorsi assoluti personali nella repository. Non confondere la configurazione particolare del PC originale con un installer generale.
- Non garantire che un modello locale sia privo di errori o che un controllo basato sul solo URL sia una barriera completa contro usi impropri.

## 10. Test e procedura di verifica

Dalla cartella `allenatore-scacchi`, con Node.js installato:

```powershell
node --test tests/*.test.mjs
```

Sono inclusi test per riconoscimento delle pagine, en passant, recupero del worker Stockfish, selezione e filtro dei fatti, simulazione live con mock, gioco contro Maia, riavvio e scelta delle varianti. Non esiste una copertura completa per tutta la UI o un test end-to-end live automatico. I file in `tests` usano `node:test` o un processo Node autonomo; non richiedono un package manager per le dipendenze incluse nel repository.

Dopo modifiche rilevanti verificare anche manualmente, con una partita contro un bot:

1. Nuova partita con Bianco e con Nero, compreso bot che muove prima.
2. Riconoscimento con animazioni/letture temporaneamente ambigue, recupero dopo cambio scheda e reset.
3. Riscontro della propria mossa, nessun suggerimento automatico e richiesta esplicita del suggerimento.
4. Ollama spento, acceso e lento; cancellazione di risposte relative a una mossa precedente; nessuna frase troncata visualizzata come completa.
5. Revisione PGN terminato: avanzamento, ritorno, rotazione, singolo momento critico e alternativa.
6. Manuale nel pannello e in scheda: ricerca italiana/ECO, navigazione della linea, varianti e leggibilità alle dimensioni reali.
7. Riavvio dopo errore del worker e comportamento della coda con revisione o analisi concorrenti.

Se non è stato fatto un test dal vivo, dichiararlo invece di inferirne il successo dai mock. Per i benchmark annotare modello, backend CPU/GPU, prompt, stato del modello, numero di richieste, latenza di riconoscimento, tempo al primo token e tempo di visualizzazione effettiva.

## 11. Priorità tecniche e cautele per future modifiche

Queste sono opportunità e rischi, non un backlog approvato né correzioni già effettuate:

- **Accuratezza delle spiegazioni:** distinguere fatti rilevati, ipotesi e sequenze del motore; considerare controlli automatici su nomi pezzi/case, raccolta di esempi e verifica scacchistica indipendente. Una frase grammaticalmente completa può comunque essere falsa.
- **Responsività:** misurare end-to-end e valutare cancellazione/priorità nella coda Stockfish, senza mescolare risultati tra posizioni. Confrontare modelli maggiori solo con benchmark ripetibili; evitare di sacrificare la rapidità live senza esplicita scelta di prodotto.
- **Affidabilità dello stato:** separare progressivamente logica di ricostruzione, worker UCI, client Ollama, revisione e UI da `panel.js`; mantenere i casi speciali degli scacchi e i vincoli di privacy e turnazione.
- **Test:** coprire animazioni e riconciliazione da più mosse, dati di scacco/matto, gestione timeout/risposte obsolete, parsing JSON e controlli semantici, revisioni PGN e manuale integrato con casi comportamentali significativi.
- **Distribuzione:** aggiornare README e launcher se cambia il percorso previsto di Ollama; verificare il corretto funzionamento su installazione pulita prima di promettere un setup universale. Il file `IA-LOCALE.md` contiene dettagli del PC originale.
- **UI:** preservare lista aperture a sinistra e varianti sotto la scacchiera, sia nella scheda sia nel pannello, tenendo conto dello spazio limitato e delle preferenze dell'utente.

Prima di pubblicare: controllare lo stato corrente della repository, preservare eventuali modifiche indipendenti, eseguire le verifiche proporzionate e comunicare esattamente cosa è stato testato. Questa guida va aggiornata quando architettura, modello, istruzioni o limiti effettivi cambiano.

## 12. Risorse e verifiche termiche

Le richieste Qwen dell'estensione specificano quattro thread e il processo Maia due thread; nella simulazione Maia termina la scelta prima che venga chiesto il chiarimento a Qwen. I limiti riguardano i processi/richieste indicati, non tutto il computer; cambiare opzioni fra client Ollama può richiedere un ricaricamento del modello. Il modello Qwen è mantenuto caricato per 30 minuti. Il riscontro deterministico appare prima dell'eventuale chiarimento.

Su brevi prove sul PC originale, due richieste Qwen hanno osservato circa il 57–59% di CPU totale con thread automatici e circa 24–26% con quattro thread, con 0,4–0,5 s in più; la CPU totale includeva altri processi. Il processo Maia misurato usava circa 257 MiB di working set; Ollama riportava circa 2,7 GiB per Qwen caricato. Sono campioni singoli o molto piccoli, non garanzie di prestazioni o utilizzo massimo.

Non è stato possibile leggere i sensori termici dall'ambiente di lavoro; non è stata dimostrata una temperatura sicura né misurato l'effetto sul calore. I limiti di thread non fissano una temperatura. Testare temperature, throttling e latenza end-to-end con l'utente prima di fare affermazioni sul comportamento termico.

