import {Chess} from './vendor/chess.js';
const nomi={p:'pedone',n:'cavallo',b:'alfiere',r:'torre',q:'donna',k:'re'};
export function contestoMossa(m, before, after, perdita, risposta, primaMossaUci){
 const c=new Chess(after), old=new Chess(before), avversario=m.color==='w'?'b':'w', info=[];
 info.push(`Mossa giocata: ${nomi[m.piece]} da ${m.from} a ${m.to} (${m.san}).`);
 if(m.captured)info.push(`Pezzo catturato: ${nomi[m.captured]}.`);
 if(c.isCheck())info.push('Il re avversario è sotto scacco.');
 const mosso=c.get(m.to);if(mosso&&mosso.type!=='k'&&c.isAttacked(m.to,avversario)) info.push(`Il pezzo mosso in ${m.to} è attaccato${c.isAttacked(m.to,m.color)?' e difeso':' e non difeso'}.`);
 const nuove=[];for(const row of c.board())for(const p of row){if(!p||p.color!==avversario||p.type==='k')continue;const att=c.isAttacked(p.square,m.color), prima=old.get(p.square);if(att&&(!prima||prima.color!==avversario||!old.isAttacked(p.square,m.color)))nuove.push(`${nomi[p.type]} avversario in ${p.square}${c.isAttacked(p.square,avversario)?' (difeso)':' (non difeso)'}`);}
 if(nuove.length)info.push('Pezzi avversari diventati attaccati: '+nuove.slice(0,4).join(', ')+'.');
 const captures=c.moves({verbose:true}).filter(x=>x.captured).slice(0,5).map(x=>`${nomi[x.piece]} da ${x.from} può catturare ${nomi[x.captured]} in ${x.to}`);
 if(captures.length)info.push('Catture legali immediate avversarie, non necessariamente vantaggiose: '+captures.join('; ')+'.');
 const centro=['d4','e4','d5','e5'];const guadagnate=centro.filter(q=>c.isAttacked(q,m.color)&&!old.isAttacked(q,m.color));if(guadagnate.length)info.push('Case centrali che il giocatore ora controlla e prima non controllava: '+guadagnate.join(', ')+'.');
 if(primaMossaUci){try{const linea=new Chess(after);const r=linea.move({from:primaMossaUci.slice(0,2),to:primaMossaUci.slice(2,4),promotion:primaMossaUci[4]||'q'});if(r){let dettaglio='Prima risposta analizzata da Stockfish: '+r.san+'; il bot muove '+nomi[r.piece]+' da '+r.from+' a '+r.to;if(r.captured)dettaglio+=' e cattura il '+nomi[r.captured]+' del giocatore';if(linea.isCheck())dettaglio+=' dando scacco';info.push(dettaglio+'. È una possibilità, non una sequenza forzata.');}}catch{}}
 if(Number.isFinite(perdita))info.push('Variazione stimata rispetto alla mossa migliore: '+(perdita/100).toFixed(2)+' pedoni a sfavore del giocatore (stima approssimativa).');
 if(risposta)info.push('Possibile risposta del bot calcolata da Stockfish: '+risposta+'.');
 return info.join(' ');
}
