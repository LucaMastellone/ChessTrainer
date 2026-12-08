import {Chess} from './vendor/chess.js';
import {preparaSpiegazione,contestoPosizione} from './insight.js';
const $=id=>document.getElementById(id), status=$('status'), evaluation=$('evaluation'), suggestion=$('suggestion');
let aiRequest=0, playerMoveNumber=0, aiController=null, warmStarted=false;
let game=new Chess(), active=false, waiting=true, tabId=null, player='w', previous='', stable=0, busy=false, epoch=0, issueSince=0, boardPaused=false;
let worker, pending=null, ready=false;
function avviaMotore(){
 ready=false;const instance=new Worker('vendor/stockfish.js');worker=instance;
 instance.onmessage=e=>{if(instance!==worker)return;const line=String(e.data);if(line==='uciok')ready=true;if(!pending)return;const m=line.match(/score (cp|mate) (-?\d+)/);if(m)pending.score=m[1]==='mate'?Math.sign(+m[2])*10000:+m[2];const pv=line.match(/\bpv (.+)$/);if(pv)pending.pv=pv[1].trim().split(/\s+/);if(line.startsWith('bestmove ')){const p=pending;pending=null;clearTimeout(p.timer);p.resolve({score:p.score,move:line.split(' ')[1],pv:p.pv||[]});}};
 instance.onerror=()=>{if(instance!==worker)return;ready=false;const p=pending;pending=null;instance.terminate();if(p){clearTimeout(p.timer);p.reject(Error('Motore interrotto; riprova.'));avviaMotore();}};
 instance.postMessage('uci');
}
avviaMotore();
let queue=Promise.resolve();
function analyse(fen){const pos=new Chess(fen);if(pos.isCheckmate())return Promise.resolve({score:-10000,move:'(none)',pv:[]});if(pos.isDraw())return Promise.resolve({score:0,move:'(none)',pv:[]});const job=async()=>{if(!ready) await new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(ready){clearInterval(timer);resolve()}else if(++n>100){clearInterval(timer);reject(Error('Motore non disponibile.'))}},100)});return new Promise((resolve,reject)=>{const instance=worker;const timer=setTimeout(()=>{if(pending?.timer!==timer)return;pending=null;instance.terminate();avviaMotore();reject(Error('Analisi scaduta; il motore è stato riavviato.'));},30000);pending={resolve,reject,score:null,timer};instance.postMessage('position fen '+fen);instance.postMessage('go depth 12');});};const result=queue.then(job);queue=result.catch(()=>{});return result;}
function whiteScore(result,fen){if(result.score===null)throw Error('Valutazione non disponibile.');return result.score*(fen.split(' ')[1]==='w'?1:-1);}
function moveLoss(a,b,before,after,m){if(new Chess(after).isCheckmate())return 0;const actual=m.from+m.to+(m.promotion||'');if(a.move===actual)return 0;return Math.max(0,(whiteScore(a,before)-whiteScore(b,after))*(m.color==='w'?1:-1));}
function label(loss){return loss<35?'Buona mossa':loss<100?'Piccola imprecisione':loss<250?'Mossa da rivedere':'Possibile errore importante';}
function moveText(uci,fen){const c=new Chess(fen);try{const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||'q'});const names={p:'pedone',n:'cavallo',b:'alfiere',r:'torre',q:'donna',k:'re'};return `${names[m.piece]} da ${m.from} a ${m.to} (${m.san})${m.captured?' · cattura un pezzo':''}${m.san.includes('+')?' · dà scacco':''}`;}catch{return uci;}}

function facts(move, before, after){
 const c=new Chess(after), pieceNames={p:'pedone',n:'cavallo',b:'alfiere',r:'torre',q:'donna',k:'re'};
 const facts=[];
 if(move.captured)facts.push('Hai catturato un '+pieceNames[move.captured]+'.');
 if(move.san.includes('#'))facts.push('È scacco matto.');else if(move.san.includes('+'))facts.push('Hai dato scacco al re avversario.');
 if(move.flags.includes('k')||move.flags.includes('q'))facts.push('Hai arroccato: il re e la torre hanno cambiato posizione.');
 if(move.promotion)facts.push('Il pedone è stato promosso.');
 const moved=c.get(move.to);if(moved&&moved.type!=='k'&&c.isAttacked(move.to,move.color==='w'?'b':'w')){const defended=c.isAttacked(move.to,move.color);facts.push('Attenzione: il tuo '+pieceNames[moved.type]+' in '+move.to+' è attaccato'+(defended?' ma è anche difeso.': ' e non risulta difeso.'));}
 if(!facts.length)facts.push('Hai spostato il '+pieceNames[move.piece]+' da '+move.from+' a '+move.to+'.');
 return facts.join(' ');
}
function lineText(fen,pv,limit=3){let c=new Chess(fen), text=[];for(const u of pv.slice(0,limit)){try{const m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});if(!m)break;text.push(m.san);}catch{break;}}return text.join(' → ');}


async function scaldaModello(){
 if(warmStarted||!$('aiEnabled').checked)return;warmStarted=true;
 try{const r=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(90000),body:JSON.stringify({model:'qwen3:4b-instruct',prompt:'',stream:false,keep_alive:'30m'})});if(!r.ok)throw Error('Modello non disponibile');}catch{warmStarted=false;}
}
async function commentoLocale(contenuto, sessione){
 if(!$('aiEnabled').checked)return;
 if(aiController)aiController.abort();const controller=new AbortController();aiController=controller;const id=++aiRequest;$('aiStatus').textContent='Riscontro immediato · IA locale in elaborazione…';
 const timeout=setTimeout(()=>controller.abort(),45000);
 try{
 const response=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({model:'qwen3:4b-instruct',stream:true,keep_alive:'30m',system:'Sei un istruttore di scacchi. Scrivi in italiano UNA frase completa, breve e specifica sulla conseguenza più utile tra i fatti forniti. Cita pezzi e case pertinenti. Una risposta possibile non è forzata; un attacco non garantisce di vincere materiale. Non inventare mosse, minacce o piani. Non suggerire la prossima mossa del giocatore. Non spiegare le regole, non ripetere la mossa giocata, evita consigli generici e introduzioni.',prompt:'Richiesta: '+contenuto.istruzione+'\nFatti verificati: '+contenuto.fatti,options:{temperature:0.3,num_predict:110,num_ctx:2048}})});
 if(!response.ok||!response.body)throw Error('risposta '+response.status);const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',commento='',reason='';
 while(true){const {done,value}=await reader.read();buffer+=decoder.decode(value||new Uint8Array(),{stream:!done});const lines=buffer.split('\n');buffer=lines.pop();if(done&&buffer.trim())lines.push(buffer);for(const line of lines){if(!line.trim())continue;const data=JSON.parse(line);if(data.error)throw Error(data.error);if(data.done_reason)reason=data.done_reason;if(data.response){commento+=data.response;if(id!==aiRequest||sessione!==epoch){controller.abort();return;}$('aiStatus').textContent='Commento IA locale in elaborazione…';}}if(done)break;}
 if(id===aiRequest&&sessione===epoch){const completo=commento.trim().match(/^[\s\S]*[.!?](?=\s|$)/)?.[0]?.trim();if(completo)$('aiComment').textContent=completo;$('aiStatus').textContent=completo?'Commento IA locale (può contenere errori)':reason==='length'?'IA incompleta: resta il riscontro verificato.':'IA senza risposta completa: resta il riscontro verificato.';}
 }catch(e){if(id===aiRequest&&sessione===epoch)$('aiStatus').textContent=controller.signal.aborted?'Commento interrotto o tempo scaduto.':'IA locale non disponibile. Controlla che Ollama e il modello siano avviati.';}finally{clearTimeout(timeout);if(aiController===controller)aiController=null;}
}
$('aiEnabled').onchange=()=>{if(aiController)aiController.abort();aiRequest++;if($('aiEnabled').checked)scaldaModello();$('aiComment').textContent='';$('aiStatus').textContent=$('aiEnabled').checked?'IA locale attiva per la prossima mossa.':'IA locale disattivata.';};
$('aiStatus').textContent='IA locale pronta se Ollama è avviato.';

function stop(message){if(aiController)aiController.abort();active=false;waiting=false;epoch++;$('hint').disabled=true;status.textContent=message;}
async function snapshot(){const tabs=await chrome.tabs.query({active:true,lastFocusedWindow:true});const t=tabs[0];if(tabId===null && t)tabId=t.id;if(!t||t.id!==tabId||!/^https:\/\/www\.chess\.com\/play\/computer(?:\/[^?#]*)?(?:[?#]|$)/.test(t.url||''))throw Error('Apri la scheda della partita contro il computer.');try{return await chrome.tabs.sendMessage(t.id,{type:'board'});}catch{return {error:'In attesa della scacchiera.'};}}
$('start').onclick=async()=>{if(aiController)aiController.abort();aiRequest++;const tabs=await chrome.tabs.query({active:true,lastFocusedWindow:true});tabId=tabs[0]?.id;active=false;waiting=true;epoch++;window.initialCandidate=null;window.candidate=null;$('hint').disabled=true;$('aiComment').textContent='';status.textContent='In attesa: avvia una nuova partita contro un bot e lascia aperto questo pannello.';evaluation.textContent='In attesa della partita.';};
function sospendiTemporaneamente(message){
 if(!issueSince)issueSince=Date.now();
 if(Date.now()-issueSince>1200){boardPaused=true;$('hint').disabled=true;status.textContent=message+' Attendo una posizione verificabile…';}
}
function elaboraMossa(m, before){
 game.move(m);const after=game.fen();suggestion.textContent='Posizione cambiata. Chiedi un nuovo suggerimento se desideri.';
 if(m.color!==player)return;
 const currentMove=++playerMoveNumber;if(aiController)aiController.abort();aiRequest++;
 const informazione=facts(m,before,after);evaluation.textContent=m.san+': '+informazione+' Stockfish sta valutando la mossa…';
 const session=epoch;
 if($('aiEnabled').checked){
  const spunto=preparaSpiegazione(m,before,after,0,[]),contesto=contestoPosizione(m,before,after);
  const dettaglio=spunto.fatti.replace(/^Hai mosso .*?\.\s*/, '').trim();
  if(contesto.length){spunto.fatti+=' '+contesto.join(' ');spunto.istruzione='Spiega la conseguenza concreta più rilevante tra le minacce e opportunità segnalate.';}
  $('aiComment').textContent=contesto[0]||dettaglio||'Stockfish sta analizzando le risposte avversarie.';
  if(new Chess(after).isCheckmate())$('aiStatus').textContent='Riscontro sulla posizione';
  else commentoLocale(spunto,session);
 }else $('aiComment').textContent='';
 Promise.all([analyse(before),analyse(after)]).then(([a,z])=>{
  if(session!==epoch||currentMove!==playerMoveNumber)return;
  const loss=moveLoss(a,z,before,after,m),reply=lineText(after,z.pv,1);
  evaluation.textContent=`${m.san}: ${label(loss)}. ${facts(m,before,after)} ${loss<35?'Secondo Stockfish, la valutazione resta vicina alla migliore disponibile.':loss<100?'La valutazione peggiora leggermente: verifica le minacce prima della prossima mossa.':'Secondo Stockfish, la posizione peggiora sensibilmente: controlla i pezzi attaccati e le possibili catture.'} ${reply?'Una possibile risposta del bot è '+reply+'.':''}`;
  if($('aiEnabled').checked&&loss>=70&&z.pv?.length){const approfondimento=preparaSpiegazione(m,before,after,loss,z.pv);if(['pezzo_esposto','altra_cattura','scacco'].includes(approfondimento.tema)){approfondimento.fatti+=' '+contestoPosizione(m,before,after).join(' ');$('aiComment').textContent=approfondimento.fatti.replace(/^Hai mosso .*?\.\s*/, '').trim();commentoLocale(approfondimento,session);}}
 }).catch(e=>{if(session===epoch&&currentMove===playerMoveNumber)evaluation.textContent='Errore del motore: '+e.message;});
}
async function tick(){
 if((!active&&!waiting)||busy)return;busy=true;const session=epoch;
 try{
  let board;try{board=await snapshot();}catch{sospendiTemporaneamente('Apri la scheda della partita contro il computer.');return;}
  if(session!==epoch)return;
  if(board.error){sospendiTemporaneamente(board.error);return;}
  if(waiting){
   const initial=new Chess();let first=null;
   if(board.placement!==initial.fen().split(' ')[0]){
    if(board.color==='b'){const matches=[];for(const m of initial.moves({verbose:true})){const c=new Chess();c.move(m);if(c.fen().split(' ')[0]===board.placement)matches.push(m);}if(matches.length===1)first=matches[0];}
    if(!first){status.textContent='In attesa di una nuova partita: non posso ricostruire la posizione con certezza.';return;}
   }
   if(window.initialCandidate!==board.placement){window.initialCandidate=board.placement;return;}
   if(first)initial.move(first);game=initial;player=board.color;previous=board.placement;stable=0;issueSince=0;boardPaused=false;waiting=false;active=true;scaldaModello();$('hint').disabled=false;
   status.textContent=first?'Allenamento attivo: riconosciuta la prima mossa del bot ('+first.san+').':'Allenamento attivo. Aspetto le mosse.';return;
  }
  if(board.color!==player){if(game.history().length===0){player=board.color;}else{sospendiTemporaneamente('Orientamento della scacchiera cambiato.');return;}}
  if(board.placement===previous){stable=0;issueSince=0;if(boardPaused){boardPaused=false;$('hint').disabled=false;status.textContent='Allenamento attivo.';}return;}
  if(window.candidate!==board.placement){window.candidate=board.placement;stable=1;return;}
  if(++stable<2)return;
  const before=game.fen(), matches=[];
  for(const first of game.moves({verbose:true})){
   const next=new Chess(before);next.move(first);
   if(next.fen().split(' ')[0]===board.placement)matches.push([first]);
  }
  if(!matches.length){
   for(const first of game.moves({verbose:true})){
    const next=new Chess(before);next.move(first);const middle=next.fen();
    for(const second of next.moves({verbose:true})){
     const end=new Chess(middle);end.move(second);
     if(end.fen().split(' ')[0]===board.placement)matches.push([first,second]);
     if(matches.length>1)break;
    }if(matches.length>1)break;
   }
  }
  if(matches.length!==1){sospendiTemporaneamente('Sequenza delle mosse non verificabile.');return;}
  issueSince=0;boardPaused=false;$('hint').disabled=false;status.textContent='Allenamento attivo.';
  for(const move of matches[0]){const fen=game.fen();elaboraMossa(move,fen);}
  previous=board.placement;stable=0;
 }catch(e){sospendiTemporaneamente('Impossibile leggere la posizione.');}finally{busy=false;}
}
setInterval(tick,200);
tick();
$('hint').onclick=async()=>{if(!active)return;const fen=game.fen(),session=epoch;suggestion.textContent='Sto analizzando…';try{const r=await analyse(fen);if(session!==epoch||fen!==game.fen())return;const line=lineText(fen,r.pv);suggestion.textContent='Mossa suggerita: '+moveText(r.move,fen)+'. '+(line?'Possibile seguito: '+line+'. ':'')+'La sequenza è una previsione, non una certezza.';}catch(e){suggestion.textContent=e.message}};
$('openManual').onclick=()=>{const box=$('manualContainer'),frame=$('manualFrame'),opening=box.hidden;box.hidden=!opening;$('openManual').textContent=opening?'Chiudi manuale':'Apri nel pannello';$('openManual').setAttribute('aria-expanded',String(opening));if(opening&&!frame.getAttribute('src'))frame.src=chrome.runtime.getURL('openings.html?embedded=1');};
$('openManualPage').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('openings.html')});
$('file').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{$('pgn').value=await file.text();}catch{$('reviewStatus').textContent='Impossibile leggere il file selezionato.';}};

let reviewMoves=[],reviewIndex=0,reviewFlipped=false,reviewResults=[],reviewAlternative=null;
const pieces={wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
function moveNumber(m,index){const ply=Number(m.before.split(' ')[5]);return ply+(m.color==='w'?'. ':'... ')+m.san;}
function showPosition(){
 if(!reviewMoves.length)return;
 const fen=reviewAlternative?.fen||(reviewIndex===0?reviewMoves[0].before:reviewMoves[reviewIndex-1].after),c=new Chess(fen), board=$('reviewBoard');board.textContent='';
 const files=reviewFlipped?'hgfedcba':'abcdefgh', ranks=reviewFlipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1];
 const highlighted=reviewAlternative?.move||(reviewIndex?reviewMoves[reviewIndex-1]:null);
 for(const rank of ranks)for(const file of files){const sq=file+rank,piece=c.get(sq),el=document.createElement('div');el.className='square '+((('abcdefgh'.indexOf(file)+rank)%2)?'dark':'light')+(highlighted&&(highlighted.from===sq||highlighted.to===sq)?' last':'');el.setAttribute('role','gridcell');el.setAttribute('aria-label',sq+(piece?' '+(piece.color==='w'?'bianco ':'nero ')+piece.type:''));if(piece){const span=document.createElement('span');span.className=piece.color==='w'?'piece-white':'piece-black';span.textContent=pieces[piece.color+piece.type];el.append(span);}if(file===files[0]||rank===ranks[ranks.length-1]){const coord=document.createElement('span');coord.className='coord';coord.textContent=sq;el.append(coord);}board.append(el);}
 const selected=reviewIndex?reviewMoves[reviewIndex-1]:null,entry=reviewResults.find(r=>r.index===reviewIndex-1);
 $('boardCaption').textContent=reviewAlternative?'Alternativa del motore — dalla posizione prima della mossa':reviewIndex===0?'Posizione iniziale':`Dopo ${moveNumber(selected,reviewIndex-1)} · mossa ${reviewIndex} di ${reviewMoves.length}`;
 $('positionDetail').textContent=reviewAlternative?`Alternativa: ${reviewAlternative.move.san}. È una variante possibile, non la mossa giocata.`:entry?`${label(entry.loss)}. ${facts(selected,selected.before,selected.after)}\nAlternativa suggerita: ${moveText(entry.best,selected.before)}.`:'Usa i pulsanti per rivedere tutte le mosse della partita.';
 $('showAlternative').hidden=!entry||!!reviewAlternative||!entry.best||entry.best==='(none)';$('returnGame').hidden=!reviewAlternative;
 $('prevMove').disabled=reviewIndex===0;$('nextMove').disabled=reviewIndex>=reviewMoves.length;
 for(const child of $('results').children)child.classList.toggle('selected',Number(child.dataset.index)===reviewIndex-1&&!reviewAlternative);
}
$('firstMove').onclick=()=>{reviewIndex=0;reviewAlternative=null;showPosition()};
$('prevMove').onclick=()=>{reviewIndex=Math.max(0,reviewIndex-1);reviewAlternative=null;showPosition()};
$('nextMove').onclick=()=>{reviewIndex=Math.min(reviewMoves.length,reviewIndex+1);reviewAlternative=null;showPosition()};
$('flipBoard').onclick=()=>{reviewFlipped=!reviewFlipped;showPosition()};
$('returnGame').onclick=()=>{reviewAlternative=null;showPosition()};
$('showAlternative').onclick=()=>{const item=reviewResults.find(r=>r.index===reviewIndex-1);if(!item)return;try{const c=new Chess(reviewMoves[item.index].before),u=item.best,m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});if(!m)throw Error();reviewAlternative={fen:c.fen(),move:m};showPosition();}catch{$('positionDetail').textContent='Alternativa non disponibile per questa posizione.'}};
$('review').onclick=async()=>{
 const btn=$('review');btn.disabled=true;$('results').textContent='';$('reviewView').hidden=true;
 try{
  const c=new Chess();c.loadPgn($('pgn').value);
  if(!c.isGameOver()&&!/\[Result\s+"(?:1-0|0-1|1\/2-1\/2)"\]/.test($('pgn').value))throw Error('Carica il PGN di una partita conclusa con risultato indicato.');
  const moves=c.history({verbose:true});if(!moves.length)throw Error('Il PGN non contiene mosse.');
  reviewMoves=moves;reviewResults=[];reviewIndex=0;reviewAlternative=null;$('reviewView').hidden=false;showPosition();
  const cache=new Map();async function position(fen){if(!cache.has(fen))cache.set(fen,await analyse(fen));return cache.get(fen);}
  for(let i=0;i<moves.length;i++){
   const m=moves[i];$('reviewStatus').textContent=`Analizzo la mossa ${i+1} di ${moves.length}…`;
   const a=await position(m.before),b=await position(m.after);const loss=moveLoss(a,b,m.before,m.after,m);
   if(loss>=60){const entry={index:i,loss,best:a.move};reviewResults.push(entry);const div=document.createElement('div');div.className='item';div.dataset.index=String(i);const button=document.createElement('button');button.type='button';button.textContent=`${moveNumber(m,i)} · ${m.color==='w'?'Bianco':'Nero'} · ${label(loss)}`;button.onclick=()=>{reviewIndex=i+1;reviewAlternative=null;showPosition()};div.append(button);$('results').append(div);}
  }
  $('reviewStatus').textContent=`Revisione completata: ${reviewResults.length} momenti critici individuati su ${moves.length} mosse.`;
  if(!reviewResults.length)$('results').textContent='Nessun peggioramento rilevante trovato alla profondità usata.';showPosition();
 }catch(e){$('reviewStatus').textContent='Impossibile analizzare: '+e.message}finally{btn.disabled=false;}
};

