# Allenatore di scacchi

Estensione sperimentale per Brave e Chrome su Windows, pensata per allenarsi contro i bot di Chess.com. Stockfish valuta le mosse localmente; il commento opzionale usa Qwen 3 4B tramite Ollama. Il manuale delle aperture e la revisione PGN funzionano nell'estensione.

## Installazione e utilizzo
1. Apri `brave://extensions`, attiva la modalità sviluppatore e scegli **Carica estensione non pacchettizzata** selezionando questa cartella.
2. Apri `https://www.chess.com/play/computer` e una nuova partita contro un bot. Apri il pannello laterale dell'allenatore: il rilevamento della partita è automatico.
3. Tieni aperto il pannello. Dopo ogni tua mossa compare una valutazione; il suggerimento appare solo premendo **Mostra suggerimento**.
4. Per usare i commenti IA, avvia il server Ollama configurato per l'estensione e installa il modello `qwen3:4b-instruct`. Consulta `IA-LOCALE.md` per la configurazione usata su questo PC. Se Ollama non è disponibile, Stockfish continua a funzionare.
5. Per studiare le aperture usa il manuale nel pannello o aprilo in una scheda. Per la revisione, incolla o carica il PGN di una partita conclusa.

Il rilevamento richiede una nuova partita dalla posizione iniziale; se la posizione non è ricostruibile con certezza, attende. Cambiamenti dell'interfaccia di Chess.com possono richiedere aggiornamenti. Non usare durante partite contro persone. Le valutazioni sono indicative e i commenti IA possono contenere errori; la revisione può richiedere diversi minuti.

## Verifiche per lo sviluppo
Con Node.js installato, dalla cartella dell'estensione esegui:

```powershell
node --test tests/*.test.mjs
```

I test verificano il rilevamento delle pagine, il contesto delle catture e il recupero del motore dopo un errore simulato.

## Componenti di terze parti
Stockfish.js 17.1: GPL v3 (`vendor/STOCKFISH-LICENSE.txt`); sorgente https://github.com/nmrugg/stockfish.js/tree/17.1.0 . chess.js 1.4.0: BSD-2-Clause (`vendor/CHESS-LICENSE.txt`); https://github.com/jhlywa/chess.js . Catalogo aperture: https://github.com/lichess-org/chess-openings , CC0.
