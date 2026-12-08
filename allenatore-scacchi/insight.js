import {Chess} from './vendor/chess.js';
const nomi={p:'pedone',n:'cavallo',b:'alfiere',r:'torre',q:'donna',k:'re'};
// Fatti osservabili: non confondere pezzi attaccati con materiale perso.
export function contestoPosizione(m,before,after){
 const prior=new Chess(before),board=new Chess(after),enemy=m.color==='w'?'b':'w',values={p:1,n:3,b:3,r:5,q:9,k:0},info=[];
 const catture=board.moves({verbose:true}).filter(x=>x.captured).sort((a,b)=>values[b.captured]-values[a.captured]);
 const bersagli=new Set();
 for(const x of catture){if(bersagli.has(x.to))continue;bersagli.add(x.to);const difeso=board.isAttacked(x.to,m.color);const casaCattura=x.flags.includes('e')?x.to[0]+x.from[1]:x.to;info.push({priority:values[x.captured]+(!difeso?5:0),text:`Il bot può giocare ${x.san} e catturare il tuo ${nomi[x.captured]} in ${casaCattura}; ${difeso?'la casa di arrivo è difesa, senza garanzia che lo scambio sia favorevole':'la casa di arrivo non risulta difesa'}.`});}
 for(const row of board.board())for(const p of row){if(!p||p.color!==enemy||p.type==='k')continue;const now=board.attackers(p.square,m.color).includes(m.to),old=prior.attackers(p.square,m.color).includes(m.from);if(now&&!old)info.push({priority:values[p.type]+1,text:`Il ${nomi[m.piece]} in ${m.to} attacca il ${nomi[p.type]} avversario in ${p.square}; questo attacco non garantisce di vincere il pezzo.`});}
 info.sort((a,b)=>b.priority-a.priority);
 return info.slice(0,2).map(x=>x.text);
}
export function preparaSpiegazione(m,before,after,loss,pv){
 const prior=new Chess(before),board=new Chess(after),enemy=m.color==='w'?'b':'w', played=nomi[m.piece], items=[];
 const base=`Hai mosso ${played} da ${m.from} a ${m.to} (${m.san}).`;
 if(board.isCheckmate())return {tema:'matto',istruzione:'Spiega il significato dello scacco matto.',fatti:base+' La partita è terminata con scacco matto.'};
 let reply=null;if(pv?.[0]){try{let c=new Chess(after),u=pv[0];reply=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});}catch{}}
 if(reply?.captured&&reply.to===m.to&&loss>=70){
  items.push(`Una risposta analizzata da Stockfish è ${reply.san}: il ${nomi[reply.piece]} avversario da ${reply.from} può catturare il ${played} appena mosso in ${m.to}.`);
  items.push('La cattura è una variante possibile, non è un obbligo.');
  return {tema:'pezzo_esposto',istruzione:'Spiega che il pezzo mosso può essere catturato nella risposta indicata e che prima di muovere conviene controllare quali pezzi attaccano la casa di arrivo. Non dire che il pezzo è perso con certezza.',fatti:[base,...items].join(' ')};
 }
 if(reply?.captured&&loss>=70){
  items.push(`Una risposta analizzata da Stockfish è ${reply.san}: il ${nomi[reply.piece]} avversario da ${reply.from} può catturare il tuo ${nomi[reply.captured]} in ${reply.to}.`);
  return {tema:'altra_cattura',istruzione:'Spiega la cattura possibile e il principio di controllare tutte le minacce avversarie dopo una mossa. Non affermare che la cattura sia forzata o che decida la partita.',fatti:[base,...items].join(' ')};
 }
 if(reply?.san?.includes('+')&&loss>=70){return {tema:'scacco',istruzione:'Spiega perché uno scacco avversario può imporre al re di reagire; presenta la risposta come possibilità.',fatti:`${base} Una risposta analizzata da Stockfish è ${reply.san}, uno scacco.`};}
 if(m.captured){
  let value=nomi[m.captured],attacked=board.isAttacked(m.to,enemy),defended=board.isAttacked(m.to,m.color);
  return {tema:'cattura',istruzione:'Concentrati sul pezzo che rimane sulla casa di arrivo e sulla sua sicurezza usando i fatti. Non spiegare le regole della cattura e non affermare che lo scambio sia vantaggioso. Se non emerge altro, indica che la sola cattura non basta a giudicare il piano.',fatti:`${base} Hai catturato un ${value}. ${attacked?`Il ${played} in ${m.to} è attaccato${defended?' e difeso':' e non risulta difeso'}.`:`Il ${played} in ${m.to} non risulta attaccato nella posizione attuale.`}`};
 }
 if(m.flags.includes('k')||m.flags.includes('q'))return {tema:'arrocco',istruzione:'Spiega il principio generale collegato all’arrocco, senza affermare che il re sia certamente al sicuro.',fatti:`${base} Hai arroccato: re e torre hanno cambiato posizione.`};
 if(board.isCheck())return {tema:'scacco_dato',istruzione:'Segnala lo scacco senza spiegare le regole e senza attribuirgli un esito non verificato.',fatti:`${base} La mossa dà scacco al re avversario.`};
 const home=m.color==='w'?'1':'8',central=['d4','e4','d5','e5'].filter(q=>board.attackers(q,m.color).includes(m.to)&&!prior.isAttacked(q,m.color));
 if((m.piece==='n'||m.piece==='b')&&m.from[1]===home){return {tema:'sviluppo',istruzione:'Collega la casa di arrivo e le eventuali case controllate alla posizione concreta. Non spiegare il significato generale di sviluppo e non inventare minacce.',fatti:`${base} Il ${played} esce dalla sua casa iniziale.${central.length?' Con la mossa il giocatore inizia a controllare anche '+central.join(', ')+'.':''}`};}
 if(central.length)return {tema:'centro',istruzione:'Collega le case centrali indicate alla posizione concreta, senza spiegare la definizione di controllo e senza dire che siano occupate.',fatti:`${base} Il giocatore controlla ora le case centrali ${central.join(', ')}, che prima non controllava.`};
 return {tema:'generico',istruzione:'Non inventare piani o minacce. Dì brevemente quale fatto è verificato e che occorre guardare più in profondità per capire il piano.',fatti:base};
}

