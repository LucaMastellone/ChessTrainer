chrome.runtime.onMessage.addListener((msg, sender, reply) => {
 if(msg.type !== 'board') return;
 if(location.pathname !== '/play/computer' && location.pathname !== '/play/computer/') return reply({error:'Modalità non riconosciuta.'});
 const boards = [...document.querySelectorAll('wc-chess-board, chess-board')].filter(b => b.querySelector('.piece'));
 if(boards.length !== 1) return reply({error:'Scacchiera non riconosciuta con certezza.'});
 const board=boards[0], pieces=[...board.querySelectorAll('.piece')], cells={};
 for(const el of pieces){const cs=[...el.classList], p=cs.find(c=>/^[wb][prnbqk]$/.test(c)), s=cs.find(c=>/^square-[1-8][1-8]$/.test(c)); if(!p||!s) return reply({error:'Posizione non leggibile.'}); const key=s.slice(-2); if(cells[key]) return reply({error:'Posizione ambigua.'}); cells[key]=p;}
 let rows=[]; for(let r=8;r>=1;r--){let row='',empty=0; for(let f=1;f<=8;f++){const p=cells[''+f+r];if(!p){empty++;continue;}if(empty){row+=empty;empty=0;}row+=p[0]==='w'?p[1].toUpperCase():p[1];}if(empty)row+=empty;rows.push(row);}
 reply({placement:rows.join('/'),color:board.classList.contains('flipped')?'b':'w'});
});
