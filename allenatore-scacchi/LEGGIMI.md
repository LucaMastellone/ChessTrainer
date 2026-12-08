# Allenatore di scacchi — prototipo

Estensione sperimentale per Brave su Windows. L’analisi usa Stockfish in locale; le spiegazioni sono semplici e non sono una lezione generata da IA.

## Installazione
1. Apri brave://extensions e attiva Modalità sviluppatore.
2. Scegli Carica estensione non pacchettizzata e seleziona questa cartella.
3. Apri https://www.chess.com/play/computer e una nuova partita contro un bot. Apri l’estensione dalla barra di Brave e scegli Avvia allenamento prima di muovere.
4. Tieni aperto il pannello laterale. Dopo ogni tua mossa compare una valutazione; il suggerimento appare solo premendo il pulsante.
5. Per la revisione incolla o carica il PGN di una partita conclusa.

La diretta è limitata alla pagina /play/computer e richiede di partire dalla posizione iniziale. Se non riesce a ricostruire una mossa legale, si ferma. La pagina e l’interfaccia di Chess.com possono cambiare: questa versione richiede verifica su una partita reale. Non usare durante partite contro persone. La classificazione delle mosse è indicativa, non equivale a quella di Chess.com. La revisione può richiedere diversi minuti.

Stockfish.js 17.1: GPL v3 (vendor/STOCKFISH-LICENSE.txt); sorgente https://github.com/nmrugg/stockfish.js/tree/17.1.0 . chess.js 1.4.0: BSD-2-Clause (vendor/CHESS-LICENSE.txt); https://github.com/jhlywa/chess.js .
