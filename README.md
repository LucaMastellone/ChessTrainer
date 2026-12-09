# ChessTrainer

ChessTrainer è un'estensione sperimentale per Brave su Windows che trasforma una partita contro un bot di Chess.com in un'occasione di studio. Unisce la valutazione di Stockfish a spiegazioni in italiano generate da un modello locale, una revisione delle partite e un manuale interattivo delle aperture.

L'idea è aiutare il giocatore a capire **perché una posizione è cambiata e quali conseguenze osservare**, mantenendo il controllo sui suggerimenti: le proprie mosse vengono valutate durante l'allenamento, mentre la mossa consigliata compare solo quando la si richiede.

## Funzionalità

- **Allenamento contro i bot:** rilevamento automatico della posizione iniziale e delle mosse sulla pagina di Chess.com dedicata al computer. L'estensione gestisce anche l'inizio con il Nero, quando il bot può aver già giocato la prima mossa.
- **Valutazione delle proprie mosse:** Stockfish confronta le posizioni prima e dopo la mossa; il pannello mostra una classificazione indicativa, fatti sulla posizione e una possibile risposta del bot.
- **Suggerimento su richiesta:** il pulsante **Mostra suggerimento** presenta la mossa calcolata e, quando disponibile, una possibile continuazione.
- **Commenti IA locali opzionali:** Qwen riceve fatti ricavati dalla posizione, come catture legali e pezzi attaccati; se emerge una conseguenza tattica rilevante può ricevere anche una risposta analizzata da Stockfish. Il testo è in italiano.
- **Riscontro immediato:** un primo commento basato su fatti verificabili appare mentre Stockfish e Qwen lavorano. L'IA può impiegare più tempo; una risposta incompleta non sostituisce il riscontro già mostrato. Le richieste superate da una nuova mossa vengono annullate.
- **Revisione PGN:** incolla un PGN o carica un file `.pgn`/`.txt` di una partita conclusa. L'estensione analizza le mosse di entrambi i giocatori, evidenzia i peggioramenti che superano la soglia adottata e mostra una scacchiera navigabile con eventuali alternative del motore.
- **Manuale delle aperture:** consultabile nel pannello laterale oppure in una scheda dedicata. Offre ricerca per nome o codice ECO, scacchiera con riproduzione delle mosse e continuazioni disponibili. Il catalogo locale contiene 3.865 linee e varianti nominate; non comprende ogni sequenza legale possibile. Alcune famiglie sono ricercabili anche con il nome italiano; molte denominazioni sono in inglese.

## Come funziona

1. Un content script legge la disposizione visibile dei pezzi nella pagina del computer. Il pannello confronta le posizioni con le mosse legali di **chess.js**, ricostruendo la partita quando la sequenza è riconoscibile con certezza.
2. **Stockfish.js 17.1**, incluso nel progetto come WebAssembly, gira in un Web Worker locale. L'analisi usa attualmente profondità 12; i risultati sono stime e le classificazioni non coincidono necessariamente con quelle di Chess.com.
3. Per il commento opzionale, il pannello invia istruzioni e fatti della posizione a **Ollama** sull'indirizzo locale `127.0.0.1:11434`. Il modello richiesto dal codice è **`qwen3:4b-instruct`**, Qwen 3 4B Instruct. Non occorre una chiave API o un servizio IA a pagamento.
4. Il commento generato è un supporto linguistico, non un motore scacchistico: può commettere errori o formulare conclusioni imprecise. Le linee di Stockfish sono possibili continuazioni, non previsioni certe delle mosse del bot.

Stockfish e i dati delle aperture sono inclusi nella cartella dell'estensione. Ollama e i pesi di Qwen **non sono inclusi** e vanno installati a parte. L'estensione invia i dati per il commento all'istanza Ollama locale; Chess.com rimane un servizio online. Il download iniziale del modello richiede Internet.

## Requisiti

- Windows e un browser basato su Chromium con supporto alle estensioni Manifest V3 e al pannello laterale: il progetto è stato sviluppato per **Brave**. Chrome può essere utilizzato, ma l'esperienza su versioni e browser diversi non è garantita.
- Un account Chess.com e accesso alla modalità **gioca contro il computer**.
- Per l'IA: [Ollama per Windows](https://ollama.com/download) e il modello [`qwen3:4b-instruct`](https://ollama.com/library/qwen3:4b-instruct), circa 2,5 GB da scaricare. Occorrono inoltre memoria e spazio libero sufficienti per il modello e il suo funzionamento. La velocità dipende dal PC; una GPU non è obbligatoria se Ollama riesce a eseguire il modello sulla CPU.
- [Node.js](https://nodejs.org/) solo per eseguire i test di sviluppo; non serve per usare l'estensione.

## Installazione dell'estensione

1. Scarica o clona questa repository ed estraila se hai scaricato uno ZIP.
2. In Brave apri `brave://extensions` e attiva **Modalità sviluppatore**.
3. Premi **Carica estensione non pacchettizzata** e seleziona la cartella **`allenatore-scacchi`**, cioè quella che contiene `manifest.json`.
4. Apri **Dettagli** dell'estensione e annota il suo **ID**: servirà per permettere al server Ollama di accettare richieste dall'estensione installata su quel PC.
5. Apri [Chess.com contro il computer](https://www.chess.com/play/computer) e il pannello dell'estensione dalla sua icona. Crea una nuova partita contro un bot e tieni il pannello aperto.

Su Chrome, la pagina di gestione equivalente è `chrome://extensions`. Dopo un aggiornamento dei file, ricarica l'estensione dalla pagina di gestione e ricarica anche la scheda Chess.com.

## Configurazione dell'IA locale su Windows

Questi passaggi usano un'installazione standard di Ollama; il programma e il modello non sono presenti nella repository.

1. Installa Ollama dal [sito ufficiale](https://ollama.com/download) e apri il **Prompt dei comandi**. Se `ollama` non viene riconosciuto, riapri il terminale o usa il percorso completo di `ollama.exe`.
2. Scarica il modello esatto richiesto dall'estensione:

   ```cmd
   ollama pull qwen3:4b-instruct
   ```

3. Per avviare manualmente il server con accesso limitato all'origine della tua estensione, chiudi prima l'eventuale istanza di Ollama già in esecuzione, anche dall'area di notifica di Windows. In un Prompt dei comandi, sostituisci `ID_ESTENSIONE` con l'ID copiato dalle impostazioni di Brave ed esegui:

   ```cmd
   set "OLLAMA_ORIGINS=chrome-extension://ID_ESTENSIONE"
   set "OLLAMA_HOST=127.0.0.1:11434"
   ollama serve
   ```

   Lascia aperta la finestra mentre usi l'IA. Se la porta 11434 è già occupata, arresta l'altra istanza di Ollama prima di riprovare. Le variabili impostate con `set` valgono per quella finestra; servono a configurare il processo server che vi viene avviato. Consulta anche la [documentazione Ollama sulle origini](https://docs.ollama.com/faq#how-can-i-allow-additional-web-origins-to-access-ollama).
4. Nel pannello dell'estensione attiva **Commento con IA locale**. Alla prima richiesta il caricamento del modello può richiedere più tempo. Se l'IA non è disponibile, l'analisi di Stockfish rimane utilizzabile.

Per conversare con il modello per conto proprio, lascia avviato il server e apri un secondo Prompt dei comandi:

```cmd
ollama run qwen3:4b-instruct
```

Digita `/bye` per uscire dalla conversazione. Se il modello è conservato in una cartella personalizzata tramite `OLLAMA_MODELS`, usa la stessa configurazione per il server. Sul PC originale del progetto esiste una configurazione separata in `Desktop\Ollama`; quel percorso non viene creato automaticamente su altre macchine.

**Nota sugli script inclusi:** `Avvia-IA.cmd` e `avvia-ia.ps1` si aspettano `runtime\ollama.exe` e una cartella `models` accanto agli script. Queste cartelle non sono distribuite nella repository; l'installazione standard descritta sopra non le crea.

## Utilizzo

### Partita contro un bot

Apri la pagina del computer, avvia una nuova partita e mantieni aperto il pannello. Il rilevamento parte automaticamente dalla posizione iniziale oppure, se giochi con il Nero, dopo che è stata riconosciuta la prima mossa del bot. Se necessario usa **Riavvia rilevamento** e avvia una nuova partita. Dopo una tua mossa compariranno il riscontro e, quando pronta, la valutazione. Premi **Mostra suggerimento** solo quando desideri una proposta.

Il rilevamento osserva le posizioni sulla scacchiera e ricostruisce una o, in alcuni casi, due mosse legali. Se non riesce a identificare la sequenza con certezza, si mette in attesa; non è pensato per ricostruire arbitrariamente una partita già avanzata. Modifiche all'interfaccia di Chess.com possono interromperlo.

### Revisione di una partita

Nella sezione **Revisione partita**, incolla il PGN oppure scegli un file e premi **Analizza PGN**. Il PGN deve rappresentare una partita conclusa o contenere un tag `Result` conclusivo. Seleziona un momento critico per vedere la relativa posizione, scorri le mosse sulla scacchiera e, quando disponibile, visualizza l'alternativa proposta da Stockfish. La revisione può richiedere diversi minuti e segnala i peggioramenti rilevati alla profondità e alla soglia configurate: non garantisce di individuare ogni errore teorico.

### Manuale delle aperture

In **Studia le aperture**, scegli **Apri nel pannello** o **Apri in una scheda**. Cerca una linea, selezionala e usa i pulsanti della scacchiera per avanzare, tornare indietro o ruotarla. Le continuazioni visualizzate derivano dalle linee presenti nel catalogo che condividono la sequenza corrente.

## Risoluzione dei problemi

- **La scacchiera non viene rilevata:** verifica di essere nella scheda della partita contro il computer, ricarica la scheda dopo aver aggiornato l'estensione e riapri il pannello. Parti da una nuova partita; se il bot inizia, attendi il riconoscimento della sua prima mossa.
- **L'IA non risponde:** controlla che Ollama sia avviato sulla porta locale 11434, che il server sia stato avviato con l'ID corretto e che `ollama list` mostri `qwen3:4b-instruct`. Riavvia il server dopo aver modificato `OLLAMA_ORIGINS`.
- **Commento lento o assente:** il primo caricamento può essere più lento. Se giochi rapidamente, una nuova mossa può annullare il commento precedente; se la risposta non è completa entro il tempo previsto, resta il riscontro iniziale.
- **Errore del motore:** l'estensione tenta di riavviare Stockfish dopo un errore o un'analisi scaduta. Ricarica l'estensione se il problema persiste e controlla che i file nella cartella `vendor` siano presenti.
- **PGN rifiutato:** controlla che sia valido, che contenga mosse e che la partita sia conclusa o riporti un risultato conclusivo nel tag `Result`.

## Limiti e uso responsabile

Questo progetto è destinato all'allenamento contro bot e alla revisione di partite concluse. **Non usarlo durante partite contro altre persone** o in contesti in cui l'assistenza esterna non è consentita. Il controllo si basa sulla pagina del computer e non costituisce una verifica indipendente di ogni condizione d'uso. Non è un prodotto ufficiale di Chess.com.

Le spiegazioni IA possono essere errate; non tutte le minacce o i piani sono riconosciuti. Un pezzo attaccato non è necessariamente perso, e una variante proposta può avere alternative. Prestazioni e tempi dipendono dalla macchina e dallo stato dei servizi locali. L'interfaccia è attualmente in italiano; non è disponibile una versione Android.

## Struttura e test

La cartella `allenatore-scacchi` contiene `manifest.json`, `content.js` per la lettura della scacchiera, `panel.html`/`panel.js` per l'interfaccia e le analisi, `insight.js` per il contesto dei commenti, `openings.*` e `openings-data` per il manuale, e `vendor` per le dipendenze incluse. I test automatizzati sono in `tests`.

Da un terminale nella cartella `allenatore-scacchi`:

```powershell
node --test tests/*.test.mjs
```

I test inclusi coprono il rilevamento delle pagine, il contesto dell'en passant e il recupero del motore dopo un errore simulato. Non sostituiscono una prova completa su Chess.com.

## Componenti e licenze

- [Stockfish.js 17.1](https://github.com/nmrugg/stockfish.js/tree/17.1.0): GPL-3.0; testo in `vendor/STOCKFISH-LICENSE.txt`.
- [chess.js 1.4.0](https://github.com/jhlywa/chess.js): BSD-2-Clause; testo in `vendor/CHESS-LICENSE.txt`.
- [Lichess chess-openings](https://github.com/lichess-org/chess-openings): catalogo CC0; testo in `openings-data/LICENSE.txt`.
- [Qwen 3 4B Instruct](https://ollama.com/library/qwen3:4b-instruct): modello scaricato separatamente; consultare la scheda del modello per licenza e condizioni.
