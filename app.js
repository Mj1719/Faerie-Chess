'use strict';
const $=id=>document.getElementById(id), standard=()=>['rook','knight','bishop','queen','king','bishop','knight','rook'];
let roster,by,armies=[standard(),standard()],salary={},mode='edit',sel={side:0,col:0},flip=false,position=null,moves=[],from=null,engine=false,bentReady=false,busy=false,auto=false,generation=0,last=null,results=[],ini='',drag=null;
let liveTimer=null,liveRunning=false,evalKey=null,liveEpoch=0;
const browserEdition=!!window.faerieWeb;
let gameType='local',humanSide='w',lastPlayMode='computer',initializing=true;
let openingCache=null,openingTimer=null,openingRunning=false;
let hoverSquare=null, inspectedSquare=null;
let pendingPromotion=null;
let foxLeaper=false;
const effectivePiece=p=>p?.id==='fox'&&foxLeaper?{...p,betza:'WN',bent:false}:p;
const foxToggleLocked=()=>mode!=='edit'||busy||auto||counterBusy()||!!pendingPromotion;
function setFoxLeaper(value,side){
  if(foxToggleLocked())return;
  foxLeaper=value===true;
  if(foxLeaper)$('network').value='classical';
  const square=inspectedSquare||hoverSquare;
  resetState();
  if(square&&squareAt(boardData(),square)?.id==='fox')inspectedSquare=square;
  inspect('fox',side);updateBoardHints();
  say(foxLeaper?'Fox: orthogonal steps and Knight leaps. Classical evaluator.':'Fox: original bent movement.');
}

const clearBoardPreview=()=>{hoverSquare=null;inspectedSquare=null};
const MAX_COMPUTER_STRENGTH=2900, DEFAULT_COMPUTER_ELO=1000;
const validComputerStrength=n=>Number.isInteger(n)&&n>=500&&n<=MAX_COMPUTER_STRENGTH&&n%50===0;
let computerStrength=DEFAULT_COMPUTER_ELO;
try{const saved=browserEdition?DEFAULT_COMPUTER_ELO:Number(localStorage.getItem('faerie-computer-strength'));if(validComputerStrength(saved))computerStrength=saved}catch(e){}
function renderComputerStrength(){
  $('computerStrengthControl').hidden=gameType!=='computer';
  $('computerStrength').value=computerStrength;
  const label=computerStrength===MAX_COMPUTER_STRENGTH?'Maximum strength':'~'+computerStrength+' Elo';
  $('computerStrengthValue').textContent=label;$('computerStrength').setAttribute('aria-valuetext',label);
}
function setComputerStrength(value){if(!validComputerStrength(value))return;computerStrength=value;try{localStorage.setItem('faerie-computer-strength',String(value))}catch(e){}renderComputerStrength()}
const computerElo=()=>computerStrength===MAX_COMPUTER_STRENGTH?null:computerStrength;
const boardViews=['icon','emblem','portrait'];
let boardView=window.matchMedia('(max-width: 760px)').matches?'emblem':'portrait';
try{const saved=localStorage.getItem('faerie-board-view');if(boardViews.includes(saved))boardView=saved}catch(e){}
function setBoardView(value){if(!boardViews.includes(value))return;boardView=value;$('boardView').value=value;try{localStorage.setItem('faerie-board-view',value)}catch(e){}renderBoard()}
function boardPiece(p){
  const faction=p.side?'black':'white', cls='board-piece piece-'+boardView+' faction-'+faction;
  const fallback=()=>{const f=document.createElement('span');f.className=cls+' piece-placeholder';f.textContent=by[p.id].name.slice(0,3);return f};
  const path=window.FAERIE_BOARD_ART?.[p.id+'-'+faction]?.[boardView];
  if(!path)return fallback();
  const e=img(path,cls);e.onerror=()=>e.replaceWith(fallback());return e;
}
const counterBusy=()=>typeof counterActive!=='undefined'&&counterActive;
const computerTurn=()=>mode==='play'&&gameType==='computer'&&!gameResult&&!!position?.legal.length&&position.fen.split(' ')[1]!==humanSide;
// Match results are separate from search scores. A mate forecast is not a finished game.
let gameResult=null, repetitionHistory=[], resultDismissed=false;
function repetitionKey(j){
  const [placement,turn,rights,ep]=j.fen.split(' ');
  const board=boardData(j);
  const pieces=board.flat().map(p=>p?[p.side,p.id]:null);
  // An en-passant target only distinguishes positions if a legal capture exists.
  const usableEp=ep!=='-'&&j.legal.some(m=>m.slice(2,4)===ep&&m[0]!==m[2]&&squareAt(board,m.slice(0,2))?.id==='pawn');
  return JSON.stringify([pieces,turn,rights.split('').sort().join(''),usableEp?ep:'-']);
}
function detectGameResult(j,history){
  if(!j)return null;
  const [,turn,,,halfmove]=j.fen.split(' ');
  if(!j.legal.length){
    // Prefer the engine's checkers, with a board-based fallback for older transports.
    const checkers=Array.isArray(j.checkers)?j.checkers:typeof j.checkers==='string'?j.checkers.trim().split(/\s+/).filter(Boolean):null;
    const inCheck=checkers!==null?checkers.length>0:terminalKingInCheck(j,turn);
    if(inCheck===null)return 'Game ended';
    return inCheck?(turn==='w'?'Black':'White')+' wins by Checkmate':'Draw by Stalemate';
  }
  // Only provably dead orthodox material patterns; custom pieces are not guessed.
  const material=boardData(j).flatMap((row,y)=>row.map((p,x)=>p?{...p,squareColor:(x+y)%2}:null)).filter(Boolean).filter(p=>p.id!=='king');
  if(!material.length||(material.length===1&&['bishop','knight'].includes(material[0].id))||
     (material.length>0&&material.every(p=>p.id==='bishop'&&p.squareColor===material[0].squareColor)))return 'Draw by Insufficient Material';
  if(Number(halfmove)>=100)return 'Draw by 50-Move Rule';
  const key=repetitionKey(j);
  if(history.filter(k=>k===key).length>=3)return 'Draw by Threefold Repetition';
  return null;
}
function terminalKingInCheck(j,turn){
  const b=boardData(j), side=turn==='w'?0:1;
  let king=null, occupied=0;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const p=b[y][x];if(p){occupied++;if(p.id==='king'&&p.side===side)king=squareName(x,y);}
  }
  if(!king||occupied!==j.fen.split(' ')[0].replace(/[^a-z]/gi,'').length)return null;
  let unknown=false;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const p=b[y][x];if(!p||p.side===side)continue;
    if(!['pawn','king','knight','bishop','rook','queen','fox','gryphon'].includes(p.id)&&!/^[WF DANCZBRQ]+$/.test(by[p.id]?.betza||'')){unknown=true;continue;}
    if(potentialMoves(b,squareName(x,y),p).get(king)==='capture')return true;
  }
  return unknown?null:false;
}
function updateGameResult(j){
  resultDismissed=false;
  repetitionHistory.length=Math.min(repetitionHistory.length,moves.length+1);
  repetitionHistory[moves.length]=repetitionKey(j);
  gameResult=detectGameResult(j,repetitionHistory);
  if(gameResult)auto=false;
}
function renderGameResult(){
  if(mode!=='play'||!gameResult||resultDismissed)return;
  const banner=document.createElement('div');banner.className='game-result-banner';
  banner.textContent=gameResult;$('board').append(banner);
}
const turnMessage=()=>gameResult||(!position?.legal.length?'No legal moves — game ended.':gameType==='computer'?(computerTurn()?'Computer to move.':'Your move.'):(position.fen.split(' ')[1]==='w'?'White':'Black')+' to move.');

const sides=['White','Black'], files='abcdefgh';
const clone=x=>JSON.parse(JSON.stringify(x));
const networkChoice=()=>$('network').value||'classical';
const autoChoices=()=>({white:$('autoWhite').value||networkChoice(),black:$('autoBlack').value||networkChoice()});
const sideEvaluator=(fen,pair)=>fen.split(' ')[1]==='b'?pair.black:pair.white;
let autoPair=null, lastAutoPair=null;
function refreshAutoChoices(){for(const id of ['autoWhite','autoBlack']){const el=$(id),old=el.value;el.replaceChildren(new Option('Use board evaluator',''),...[...$('network').options].map(o=>new Option(o.textContent,o.value)));if(old&&! [...el.options].some(o=>o.value===old)){el.append(new Option('Unavailable · '+old,old));}el.value=old;}}
let evaluatorNames={};
const evaluatorLabel=n=>evaluatorNames[n]||(n==='classical'?'Classical':n.startsWith('faerie-v1-residual-')?'Hybrid '+(n.includes('@')?n.split('@')[1]:'100')+'% · '+n.split('@')[0]:n);
function rememberEvaluators(s){evaluatorNames=s.networkLabels||{};for(const o of $('network').options)o.textContent=evaluatorLabel(o.value);refreshAutoChoices();window.dispatchEvent(new CustomEvent('faerie-evaluators',{detail:s}));}
const supported=p=>!!p?.symbol&&(!effectivePiece(p).bent||bentReady)&&(networkChoice()==='classical'||(!['hawk','falcon','tiger','ram'].includes(p.id)&&!(p.id==='fox'&&foxLeaper)));
function say(t){$('message').textContent=t}function sum(a){return a.reduce((s,id)=>s+(salary[id]||0),0)}
function art(id,side){const a=by[id]?.art[side===0?'white':'black']||{};return id==='fox'&&foxLeaper?{...a,rules:'Steps orthogonally or leaps (2,1), regardless of intervening pieces.',movements:[]}:a}
function img(path,cls=''){let e=document.createElement('img');e.src=path;e.className=cls;e.alt='';e.draggable=false;return e}
function button(text,fn){let e=document.createElement('button');e.textContent=text;e.onclick=fn;return e}
function budget(){return Number($('budget').value)||31}
function valid(a){return sum(a)<=budget()&&a.every((id,i)=>!id||id==='king'||a.filter(x=>x===id).length<=2)}
function saveLocal(){try{localStorage.setItem('faerie-lab',JSON.stringify({armies,salary,foxLeaper,budget:budget(),enforce:$('enforce').checked,results,liveEval:$('liveEval').checked}))}catch(e){}}
function resetState(){openingCache=null;resultDismissed=false;gameResult=null;repetitionHistory=[];pendingPromotion=null;generation++;auto=false;autoPair=null;lastAutoPair=null;position=null;moves=[];from=null;lastMoveSquares=null;clearBoardPreview();last=null;mode='edit';gameType='local';invalidateEval();render();updateIni();saveLocal();scheduleLive()}
function editArmy(side,arr){if($('enforce').checked&&!valid(arr)){say('Recruitment exceeds budget or duplicate limit.');return}armies[side]=arr;resetState()}
function swap(side,a,b){if(a===4||b===4)return;let v=armies[side].slice();[v[a],v[b]]=[v[b],v[a]];sel={side,col:b};editArmy(side,v)}
function select(id){if(sel.col===4)return;let a=armies[sel.side].slice();a[sel.col]=id;editArmy(sel.side,a);inspect(id,sel.side)}
function boardData(pos=position){let b=Array.from({length:8},()=>Array(8).fill(null));if(pos){let rank=pos.fen.split(' ')[0].split('/');rank.forEach((r,y)=>{let x=0;for(let ch of r){if(/\d/.test(ch))x+=+ch;else{let p=by[pos.symbols?.[ch.toLowerCase()]]||roster.find(p=>!p.bent&&p.symbol===ch.toLowerCase());if(p&&x<8)b[y][x]={id:p.id,side:ch===ch.toUpperCase()?0:1};x++}}});return b}for(let x=0;x<8;x++){if(armies[1][x])b[0][x]={id:armies[1][x],side:1};b[1][x]={id:'pawn',side:1};b[6][x]={id:'pawn',side:0};if(armies[0][x])b[7][x]={id:armies[0][x],side:0}}return b}
function diagram(p,a){let ms=a.movements||[];if(!ms.length&&p.betza){const atoms={W:[1,0],F:[1,1],D:[2,0],A:[2,2],N:[2,1],C:[3,1],Z:[3,2],B:[3,3],R:[3,0],Q:[3,0]};ms=[];for(let atom of p.betza){let pair=atoms[atom];if(!pair)continue;let seen=new Set();for(let [x,y] of [pair,[pair[1],pair[0]]])for(let sx of [-1,1])for(let sy of [-1,1]){let dx=x*sx,dy=y*sy,key=dx+','+dy;if(seen.has(key))continue;seen.add(key);ms.push({dx,dy,travel:'BRQ'.includes(atom)?'slide':'WF'.includes(atom)?'step':'leap',role:'both'})}}}if(!ms.length)return null;const ns='http://www.w3.org/2000/svg',v=document.createElementNS(ns,'svg');v.setAttribute('viewBox','0 0 210 210');v.setAttribute('class','diagram');v.setAttribute('aria-label','Movement diagram');function elem(tag,attrs){let n=document.createElementNS(ns,tag);for(let [k,val] of Object.entries(attrs))n.setAttribute(k,val);v.append(n);return n}for(let y=0;y<7;y++)for(let x=0;x<7;x++)elem('rect',{x:x*30,y:y*30,width:30,height:30,fill:(x+y)%2?'#354b50':'#273a40',stroke:'#53636a','stroke-width':.5});let c=105;for(let m of ms){let x=c+30*m.dx,y=c+30*m.dy,sx=c+30*(m.fromX||0),sy=c+30*(m.fromY||0),color=m.role==='capture'?'#ef9988':m.role==='move'?'#91c4ba':'#e9c17e';let dx=x-sx,dy=y-sy,len=Math.hypot(dx,dy)||1;let endX=x-dx/len*6,endY=y-dy/len*6;elem('line',{x1:sx,y1:sy,x2:endX,y2:endY,stroke:color,'stroke-width':2.5,'stroke-dasharray':m.travel==='leap'?'3 4':'none','stroke-linecap':'round'});if(m.travel==='slide'){let ux=dx/len,uy=dy/len;elem('path',{d:`M${x} ${y} L${x-9*ux+5*uy} ${y-9*uy-5*ux} L${x-9*ux-5*uy} ${y-9*uy+5*ux} Z`,fill:color})}else elem('circle',{cx:x,cy:y,r:4,fill:color})}elem('circle',{cx:c,cy:c,r:8,fill:'#f3e7d2',stroke:'#152228','stroke-width':2});return v}
function inspect(id,side){let el=$('inspect');el.replaceChildren();el.classList.toggle('has-piece',!!id);if(!id){el.textContent='Empty square';return}let p=effectivePiece(by[id]),a=art(id,side);let col=document.createElement('div');col.className='artcol';if(a.card){const card=img(a.card,'inspection-card');card.alt=p.name+' card';col.append(card)}let diagramEl=diagram(p,a);if(diagramEl)col.append(diagramEl);if(col.childNodes.length)el.append(col);let d=document.createElement('div');d.className='detail';let heading=document.createElement('div');heading.className='inspection-heading';let h=document.createElement('h3');h.textContent=p.name+(p.experimental?' *':'');heading.append(h);if(a.icon){let im=img(a.icon);im.style.width='36px';im.style.background='#e3d4b6';heading.append(im)}else if(window.FAERIE_PIECE_GLYPHS?.[a.glyph]){let g=document.createElementNS('http://www.w3.org/2000/svg','svg');g.setAttribute('viewBox','0 0 100 100');g.setAttribute('class','glyph');g.innerHTML=window.FAERIE_PIECE_GLYPHS[a.glyph].svg;heading.append(g)}d.append(heading);let t=document.createElement('p');t.textContent=p.bent?`Experimental bent movement: ${p.betza}. Capture ends movement; no Nab. ${bentReady?'':'Build the modified engine to recruit.'}`:p.betza===null?'Engine support pending.':p.betza?`Movement: ${p.betza}`:'Standard chess movement';t.className='inspection-notation';d.append(t);const rules=a.rules||({viper:'Slides diagonally or leaps two squares horizontally or vertically.',hawk:'Moves like a knight or leaps two squares horizontally or vertically.',falcon:'Moves like a knight or leaps two squares diagonally.'}[id])||'Movement rules are not yet available.';let r=document.createElement('p');r.className='inspection-rules';r.textContent=rules;d.append(r);if(id==='fox'){
  const toggle=document.createElement('label');toggle.className='fox-movement-toggle';toggle.style.display='flex';toggle.style.alignItems='center';toggle.style.gap='0.4rem';toggle.style.margin='0.4rem 0';
  const check=document.createElement('input');check.type='checkbox';check.id='foxLeaper';check.checked=foxLeaper;check.disabled=foxToggleLocked();check.style.width='auto';check.onchange=()=>{if(foxToggleLocked()){check.checked=foxLeaper;return;}setFoxLeaper(check.checked,side)};
  toggle.append(check,document.createTextNode('Leaping Fox'));d.append(toggle);
  const hint=document.createElement('p');hint.className='muted';hint.textContent=(foxLeaper?'Printed card shows original bent rules. Classical only. ':'')+'Applies to both armies. Change in Army editor.';d.append(hint);
}if(p.bent&&!bentReady){let warning=document.createElement('p');warning.className='inspection-support muted';warning.textContent='Build the modified engine to recruit.';d.append(warning)}if(!['king','pawn'].includes(id)){let label=document.createElement('label');label.className='inspection-salary';label.textContent='Salary ';let input=document.createElement('input');input.type='number';input.min=1;input.max=50;input.value=salary[id];input.onchange=()=>{salary[id]=Math.max(1,Math.min(50,Number(input.value)||1));renderBars();renderCatalog();refreshOpeningHints();saveLocal();if(a.printedSalary!==undefined&&a.printedSalary!==salary[id])note.textContent=`Printed card salary: ${a.printedSalary}; laboratory: ${salary[id]}.`};label.append(input);d.append(label)}let note=document.createElement('p');note.className='muted';if(a.printedSalary!==undefined&&a.printedSalary!==salary[id]&&!['king','pawn'].includes(id))note.textContent=`Printed card salary: ${a.printedSalary}; laboratory: ${salary[id]}.`;d.append(note);el.append(d)}
// Uniformly sample affordable recruit compositions, then shuffle their deployment.
function randomArmy(prices,cap){
  if(!Number.isInteger(cap)||cap<7||cap>100)throw Error('Budget must be a whole number from 7 to 100.');
  const ids=Object.keys(prices),memo=new Map(),maxCopies=()=>2;
  if(Object.values(prices).some(v=>!Number.isInteger(v)||v<1||v>50))throw Error('Recruit salaries must be whole numbers from 1 to 50.');
  function ways(i,n,left){
    if(left<0)return 0;
    if(n===0)return left===0?1:0;
    if(i===ids.length||n>2*(ids.length-i))return 0;
    const key=`${i}:${n}:${left}`;if(memo.has(key))return memo.get(key);
    let total=0;for(let q=0;q<=Math.min(n,maxCopies(ids[i]));q++)total+=ways(i+1,n-q,left-q*prices[ids[i]]);
    memo.set(key,total);return total;
  }
  if(!ways(0,7,cap))throw Error('No seven-recruit army spends exactly '+cap+' points with the current salaries and duplicate limits.');
  const pool=[];let n=7,left=cap;
  for(let i=0;n&&i<ids.length;i++){
    const id=ids[i],cost=prices[id];let r=Math.random()*ways(i,n,left);
    for(let q=0;q<=Math.min(n,maxCopies(id));q++){
      const count=ways(i+1,n-q,left-q*cost);if(!count)continue;
      if(r<count){for(let j=0;j<q;j++)pool.push(id);n-=q;left-=q*cost;break}r-=count;
    }
  }
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  pool.splice(4,0,'king');return pool;
}
function randomPrices(){return Object.fromEntries(roster.filter(p=>supported(p)&&!p.experimental&&!['king','pawn'].includes(p.id)).map(p=>[p.id,Number(salary[p.id])]));}
function randomizeSide(side){
  if(busy||auto||counterBusy()||pendingPromotion)return;
  try{
    const prices=randomPrices();
    const a=randomArmy(prices,Number($('budget').value));
    editArmy(side,a);say(sides[side]+' random army · '+sum(a)+' points.');
  }catch(e){say(e.message)}
}
function renderBars(){for(let side of [0,1]){let el=$(side?'blackbar':'whitebar');el.replaceChildren();let name=document.createElement('strong');name.textContent=sides[side];let cost=document.createElement('span');cost.className='salary'+(valid(armies[side])?'':' bad');cost.textContent=`${sum(armies[side])} / ${budget()} pts · ${armies[side].filter(x=>x&&x!=='king').length}/7 recruits`;let actions=document.createElement('div');actions.className='army-actions';let random=button('Random',()=>randomizeSide(side));random.disabled=busy||auto||counterBusy()||!!pendingPromotion;actions.append(random,button('Standard',()=>{armies[side]=standard();resetState()}),button('Clear',()=>{armies[side]=[null,null,null,null,'king',null,null,null];resetState()}));el.append(name,cost,actions)}}
function renderCatalog(){let el=$('catalog');el.replaceChildren();let query=$('filter').value.toLowerCase();let list=roster.filter(p=>!['king','pawn'].includes(p.id)&&p.name.toLowerCase().includes(query)).sort((a,b)=>salary[a.id]-salary[b.id]||a.name.localeCompare(b.name));if(!query)el.append(button('Empty slot',()=>select(null)));for(let p of list){let e=button('',()=>select(p.id));e.className='recruit';e.disabled=mode!=='edit'||!supported(p)||sel.col===4;e.title=p.name+(supported(p)?'':effectivePiece(p).bent&&!bentReady?' — build the bent engine first':' — unsupported with this evaluator');let a=art(p.id,sel.side);if(a.card)e.append(img(a.card));else{let m=document.createElement('span');m.className='mini';m.textContent=p.betza||'—';e.append(m)}let n=document.createElement('span');n.textContent=p.name+(p.id==='fox'&&foxLeaper?' (Leap)':'')+(p.experimental?' *':'');let c=document.createElement('span');c.className='cost';c.textContent=salary[p.id]+' pts';e.append(n,c);e.onpointerenter=ev=>{if(ev.pointerType==='mouse')inspect(p.id,sel.side)};el.append(e)}$('slot').textContent=mode==='edit'?`${sides[sel.side]} · ${files[sel.col]}${sel.side?8:1}`:'Match mode'}
// Inspect the geometry of a piece without changing turn, history or engine state.
const squareAt=(b,sq)=>b[8-Number(sq[1])]?.[files.indexOf(sq[0])];
const squareName=(x,y)=>files[x]+(8-y);
function potentialMoves(b,sq,p){
  const out=new Map(), x=files.indexOf(sq[0]), y=8-Number(sq[1]);
  const inside=(a,c)=>a>=0&&a<8&&c>=0&&c<8;
  function target(a,c){if(!inside(a,c))return false;const q=b[c][a];if(q?.side===p.side)return false;out.set(squareName(a,c),q?'capture':'quiet');return !q;}
  const orth=[[1,0],[-1,0],[0,1],[0,-1]],diag=[[1,1],[1,-1],[-1,1],[-1,-1]];
  if(p.id==='pawn'){
    const dy=p.side?1:-1;
    if(inside(x,y+dy)&&!b[y+dy][x]){target(x,y+dy);if(y===(p.side?1:6)&&!b[y+2*dy][x])target(x,y+2*dy);}
    for(const dx of [-1,1])if(inside(x+dx,y+dy)&&b[y+dy][x+dx]&&b[y+dy][x+dx].side!==p.side)target(x+dx,y+dy);
    return out;
  }
  if((p.id==='fox'&&!foxLeaper)||p.id==='gryphon'){
    for(const [dx,dy] of p.id==='fox'?orth:diag){
      const a=x+dx,c=y+dy;if(!target(a,c))continue;
      if(p.id==='fox'){for(const [ex,ey] of diag)target(a+ex,c+ey);}
      else for(const [ex,ey] of [[dx,0],[0,dy]])for(let n=1;n<8;n++)if(!target(a+n*ex,c+n*ey))break;
    }return out;
  }
  const codes={king:'WF',knight:'N',bishop:'B',rook:'R',queen:'Q'};
  const atoms={W:[1,0],F:[1,1],D:[2,0],A:[2,2],N:[2,1],C:[3,1],Z:[3,2]};
  if(p.id==='ram'){for(const [dx,dy] of orth)for(let n=1;n<=2;n++)if(!target(x+n*dx,y+n*dy))break;return out;}
  for(const atom of codes[p.id]||effectivePiece(by[p.id])?.betza||''){
    if('BRQ'.includes(atom)){for(const [dx,dy] of atom==='B'?diag:atom==='R'?orth:[...orth,...diag])for(let n=1;n<8;n++)if(!target(x+n*dx,y+n*dy))break;continue;}
    const pair=atoms[atom];if(!pair)continue;
    for(const [a,c] of [pair,[pair[1],pair[0]]])for(const sx of [-1,1])for(const sy of [-1,1])target(x+a*sx,y+c*sy);
  }
  return out;
}
// Editor previews use a separate engine-validated starting position. Never
// replace the real match position or feed a preview into move history.
function openingKey(){
  if(initializing||mode!=='edit'||!engine||!armies.every(a=>a.length===8&&a[4]==='king'&&a.filter(id=>id==='king').length===1&&a.every(id=>id&&by[id]&&supported(by[id]))&&(!$('enforce').checked||valid(a))))return null;
  return JSON.stringify([generation,networkChoice(),armies]);
}
function openingPosition(){const key=openingKey();return key&&openingCache?.key===key?openingCache.position:null;}
function scheduleOpening(){
  clearTimeout(openingTimer);
  const key=openingKey();
  if(!key||openingRunning||busy||auto||counterBusy()||openingCache?.key===key)return;
  openingTimer=setTimeout(loadOpening,80);
}
async function loadOpening(){
  const key=openingKey();if(!key||openingRunning||busy||auto||counterBusy()||openingCache?.key===key)return;
  openingRunning=true;
  try{
    const j=await post('/api/engine',{armies:clone(armies),moves:[],action:'position',network:networkChoice()});
    if(key===openingKey())openingCache={key,position:j.fen.split(' ')[1]==='w'&&Array.isArray(j.legal)?j:null};
  }catch(e){if(key===openingKey())openingCache={key,position:null};}
  finally{openingRunning=false;updateBoardHints();scheduleOpening();scheduleLive();}
}
function refreshOpeningHints(){updateBoardHints();scheduleOpening();}
function updateBoardHints(){
  const squares=$('board').querySelectorAll('.sq');
  for(const e of squares)e.classList.remove('legal','potential','capture');
  if(mode==='play'&&(!position||gameResult))return;
  const editing=mode==='edit',b=boardData(),sq=editing?(hoverSquare||from||inspectedSquare):(from||hoverSquare||inspectedSquare);if(!sq)return;
  const p=squareAt(b,sq);if(!p)return;
  const current=editing?openingPosition():position;
  const turn=current?.fen.split(' ')[1]==='b'?1:0, own=!!current&&!busy&&!auto&&!counterBusy()&&p.side===turn&&(editing||!(gameType==='computer'&&p.side!==(humanSide==='w'?0:1)));
  const hints=new Map();
  if(editing||!own)for(const [dest,kind] of potentialMoves(b,sq,p))hints.set(dest,kind==='capture'?'capture':'potential');
  if(own){for(const m of current.legal)if(m.startsWith(sq)){const dest=m.slice(2,4),q=squareAt(b,dest);const ep=p.id==='pawn'&&sq[0]!==dest[0]&&!q;hints.set(dest,q&&q.side!==p.side||ep?'capture':'legal');}}
  for(const e of squares){const kind=hints.get(e.dataset.square);if(kind)e.classList.add(kind);}
}
function animationPlan(m,before,after){
  const origin=m.slice(0,2), rawDest=m.slice(2,4), p=squareAt(before,origin);if(!p)return [];
  let dest=rawDest;const plan=[];
  if(p.id==='king'){
    // UCI may encode castling as king-to-rook rather than king-to-final-square.
    for(let x=0;x<8;x++){const sq=files[x]+origin[1],q=squareAt(after,sq);if(q?.id==='king'&&q.side===p.side){dest=sq;break;}}
    if(Math.abs(files.indexOf(dest[0])-files.indexOf(origin[0]))>1||squareAt(before,rawDest)?.side===p.side){
      for(let x=0;x<8;x++){const sq=files[x]+origin[1],q=squareAt(before,sq),r=squareAt(after,sq);if(q?.id==='rook'&&q.side===p.side&&!(r?.id==='rook'&&r.side===p.side)){
        for(let k=0;k<8;k++){const end=files[k]+origin[1],old=squareAt(before,end),next=squareAt(after,end);if(next?.id==='rook'&&next.side===p.side&&!(old?.id==='rook'&&old.side===p.side)){plan.push([sq,end]);break;}}break;
      }}
    }
  }
  plan.unshift([origin,dest]);return plan.filter(([a,c])=>a!==c);
}
let lastMoveSquares=null;
async function animateBoardMove(plan){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
  const board=$('board'), motions=[];
  for(const [a,c] of plan){
    const src=board.querySelector(`[data-square="${a}"] .board-piece`),dst=board.querySelector(`[data-square="${c}"]`);if(!src||!dst)continue;
    const r=src.getBoundingClientRect(),d=dst.getBoundingClientRect(),ghost=src.cloneNode(true);
    const shell=document.createElement('div');shell.className='sq movement-ghost';Object.assign(shell.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',zIndex:1000,pointerEvents:'none',overflow:'visible',background:'transparent'});
    shell.append(ghost);Object.assign(ghost.style,{width:'100%',height:'100%',inset:'0',margin:'0'});document.body.append(shell);src.style.visibility='hidden';
    const dx=d.left+d.width/2-r.left-r.width/2,dy=d.top+d.height/2-r.top-r.height/2;
    const anim=shell.animate([{transform:'translate(0,0)'},{transform:`translate(${dx}px,${dy}px)`}],{duration:180,easing:'ease-out',fill:'forwards'});motions.push({shell,src,anim});
  }
  try{await Promise.all(motions.map(m=>m.anim.finished.catch(()=>{})));}finally{for(const {shell,src} of motions){shell.remove();src.style.visibility='';}}
}
function renderBoard(){let el=$('board');el.replaceChildren();let b=boardData();for(let iy=0;iy<8;iy++)for(let ix=0;ix<8;ix++){let y=flip?7-iy:iy,x=flip?7-ix:ix,p=b[y][x],sq=files[x]+(8-y),side=y===0?1:0,e=button('',()=>clickSquare(x,y,sq,p));e.draggable=false;e.className='sq '+((x+y)%2?'dark':'light');e.dataset.square=sq;e.setAttribute('aria-label',sq+(p?` ${sides[p.side]} ${by[p.id].name}`:''));if(p){e.classList.add('occupied');e.append(boardPiece(p));e.onpointerenter=ev=>{if(ev.pointerType==='mouse'){inspect(p.id,p.side);hoverSquare=sq;updateBoardHints()}};e.onpointerleave=ev=>{if(ev.pointerType==='mouse'&&hoverSquare===sq){hoverSquare=null;updateBoardHints()}}}if(ix===0||iy===7){let c=document.createElement('span');c.className='coord';c.textContent=sq;e.append(c)}if(mode==='edit'&&(y===0||y===7)&&sel.side===side&&sel.col===x||from===sq)e.classList.add('selected');if(mode==='play'&&(lastMoveSquares||moves.at(-1)?.slice(0,4).match(/[a-h][1-8]/g)||[]).includes(sq))e.classList.add('last-move');if(mode==='edit'&&(y===0||y===7)&&x!==4){e.draggable=!!p&&window.matchMedia('(hover: hover) and (pointer: fine)').matches;e.ondragstart=ev=>{drag={side,col:x};ev.dataTransfer.setData('text/plain',sq)};e.ondragover=ev=>ev.preventDefault();e.ondrop=ev=>{ev.preventDefault();if(drag?.side===side)swap(side,drag.col,x);drag=null}}el.append(e)}updateBoardHints();renderPromotion();renderGameResult()}
function render(){
  const locked=busy||auto||counterBusy();
  if($('foxLeaper'))$('foxLeaper').disabled=foxToggleLocked();
  for(const id of ['autoWhite','autoBlack','network'])$(id).disabled=locked;
  renderComputerStrength();renderBoard();renderBars();renderCatalog();
  $('edit').classList.toggle('active',mode==='edit');
  $('play').classList.toggle('active',mode==='play'&&gameType==='local');
  $('playComputer').classList.toggle('active',mode==='play'&&gameType==='computer');
  for(const id of ['play','playComputer','humanSide'])$(id).disabled=locked;
  $('history').textContent=moves.map((m,i)=>(i%2===0?`${i/2+1}. `:'')+m).join(' ');
  for(const id of ['analyze','step','auto'])$(id).disabled=!engine||locked;
  $('analyze').disabled||=computerTurn()||!!gameResult;
  $('step').disabled||=!!gameResult;
  $('auto').disabled||=!!gameResult;
  $('step').disabled||=mode==='play'&&gameType==='computer';
  $('stop').disabled=!auto;
  $('undo').disabled=locked||!canUndo();
  scheduleOpening();scheduleLive();
}
async function post(path,data){if(path==='/api/config'||path==='/api/engine')data={network:networkChoice(),foxLeaper,...data};if(window.faerieWeb&&(path==='/api/config'||path==='/api/engine'))return window.faerieWeb.post(path,data);let r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});let j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j}
async function updateIni(){let g=generation;try{let j=await post('/api/config',{armies});if(g!==generation)return;ini=j.ini;$('ini').textContent=ini}catch(e){if(g!==generation)return;ini='';$('ini').textContent=e.message}}
async function status(){try{let s=window.faerieWeb?await window.faerieWeb.status():await (await fetch('/api/status')).json();engine=!!s.engine;bentReady=!!s.bent;rememberEvaluators(s);let choice=networkChoice();$('network').replaceChildren(new Option('Classical','classical'));if(s.nnue)for(let n of s.networks||[])$('network').append(new Option(evaluatorLabel(n),n));if([...$('network').options].some(o=>o.value===choice))$('network').value=choice;refreshAutoChoices();$('networkStatus').textContent=s.browser?'Classical · browser':!s.nnue?'NNUE engine not built':!s.networks?.length?'No trained network installed':'Faerie v1 networks available';$('connection').textContent=s.browser?'Browser engine ready · Classical':engine?(bentReady?'Bent engine ready · '+s.bentEngine:s.engine+' · bent engine not built'):'Engine not installed · editor ready'}catch(e){engine=false;bentReady=false;$('connection').textContent=window.faerieWeb?'Browser engine unavailable: '+e.message:'Local server unavailable'}render()}
async function request(action='position',network=networkChoice()){return post('/api/engine',{armies,moves,action,network,ms:Number($('ms').value),...(action==='computer'?{elo:computerElo()}:{})})}
function showEval(j){
  $('retryLive').hidden=true;last=j;evalKey=positionKey();let score=j.score;
  $('eval').textContent=score?score.kind==='mate'?`Mate ${score.value>0?'W':'B'} ${Math.abs(score.value)}`:`${score.value>=0?'+':''}${(score.value/100).toFixed(2)} W`:'—';
  $('pv').textContent=(j.depth?`Depth ${j.depth} · `:'')+(j.pv||[]).join(' ');
  $('liveScore').textContent=$('liveEval').checked?$('eval').textContent:'—';
  $('liveState').textContent='';
}
function positionKey(){return networkChoice()+':'+generation+':'+moves.join(' ')}
function invalidateEval(){
  $('retryLive').hidden=true;evalKey=null;last=null;
  $('pv').textContent='';$('eval').textContent='—';$('liveScore').textContent='—';$('liveState').textContent='';
}
function canLive(){return !initializing&&!openingRunning&&!gameResult&&!counterBusy()&&$('liveEval').checked&&engine&&!busy&&!auto&&!computerTurn()&&!liveRunning&&evalKey!==positionKey()}
function scheduleLive(){clearTimeout(liveTimer);if(canLive())liveTimer=setTimeout(runLive,220)}
async function runLive(){
  if(!canLive())return;
  let key=positionKey(),epoch=liveEpoch;liveRunning=true;
  const current=()=>!gameResult&&key===positionKey()&&epoch===liveEpoch&&$('liveEval').checked&&!busy&&!auto&&!computerTurn()&&evalKey!==key;
  try{let j=await post('/api/engine',{armies:clone(armies),moves:moves.slice(),action:'analyze',ms:Math.min(800,Number($('ms').value)||800)});if(current())showEval(j)}
  catch(e){if(current()){evalKey=key;$('retryLive').hidden=false;$('liveState').textContent='Live evaluation unavailable: '+e.message;$('liveScore').textContent='—';$('eval').textContent='—'}}
  finally{liveRunning=false;scheduleLive()}
}
async function start(){if(busy)return false;pendingPromotion=null;if(!engine){say(window.faerieWeb?'Browser engine unavailable. Reload the page or check the compiled engine files.':'Install Fairy-Stockfish in the engine folder, then refresh.');return false}let g=generation;busy=true;render();try{let j=await request();if(g!==generation)return false;position=j;mode='play';updateGameResult(j);from=null;lastMoveSquares=null;clearBoardPreview();say(turnMessage());return true}catch(e){say(e.message);return false}finally{busy=false;render()}}
async function beginMatch(type='local'){
  if(busy||auto||counterBusy())return false;
  lastPlayMode=type;gameType=type;humanSide=$('humanSide').value;from=null;
  if(!(await start()))return false;
  await maybeComputerReply();return true;
}
async function maybeComputerReply(){
  if(!computerTurn()||busy||auto||counterBusy())return;
  // A single reply, through the same legal-move/search route as Engine move.
  const ok=await analyze('computer');
  if(!ok&&computerTurn())say('Computer move unavailable. Press Play against computer to retry.');
}
function canUndo(){return moves.length>(gameType==='computer'&&humanSide==='b'?1:0)}
async function undoMove(){
  if(busy||auto||counterBusy()||!canUndo())return;
  // Back to the previous human decision; a failed/pending computer reply needs only one ply undone.
  let count=gameType==='computer'&&!computerTurn()&&position?.fen.split(' ')[1]===humanSide?2:1;
  moves.splice(Math.max(0,moves.length-count));invalidateEval();await start();
  await maybeComputerReply();
}
// Promotion choices are the exact legal engine moves, not a fixed orthodox list.
function promotionChoices(candidates){
  return candidates.map(move=>{
    const symbol=move.slice(4).toLowerCase();
    // Custom symbols can differ from the roster's default letters.
    const id=position.symbols?.[symbol]||roster.find(p=>!p.bent&&p.symbol===symbol)?.id;
    return {move,id:by[id]?id:null,symbol};
  });
}
function openPromotion(candidates){
  const pawn=squareAt(boardData(),candidates[0].slice(0,2));
  if(!pawn)return;
  pendingPromotion={choices:promotionChoices(candidates),side:pawn.side,key:positionKey(),origin:candidates[0].slice(0,2)};
  hoverSquare=null;inspectedSquare=null;renderBoard();
  $('board').querySelector('.promotion-option')?.focus({preventScroll:true});
}
function closePromotion(){
  if(!pendingPromotion)return;
  const origin=pendingPromotion.origin;pendingPromotion=null;renderBoard();
  $('board').querySelector(`[data-square="${origin}"]`)?.focus({preventScroll:true});
}
async function choosePromotion(choice,pending){
  if(pendingPromotion!==pending||pending.key!==positionKey()||busy||auto||counterBusy()||computerTurn()||!position?.legal.includes(choice.move)){closePromotion();return;}
  if(choice.id)inspect(choice.id,pending.side);
  pendingPromotion=null;
  if(await playMove(choice.move))await maybeComputerReply();
}
function renderPromotion(){
  if(!pendingPromotion)return;
  if(mode!=='play'||pendingPromotion.key!==positionKey()||busy||auto||counterBusy()||computerTurn()){pendingPromotion=null;return;}
  const pending=pendingPromotion,board=$('board');
  const cover=document.createElement('div');cover.className='promotion-cover';
  const panel=document.createElement('div');panel.className='promotion-panel';panel.setAttribute('role','group');panel.setAttribute('aria-label','Choose a promotion piece');
  const heading=document.createElement('div');heading.className='promotion-heading';
  const title=document.createElement('strong');title.textContent='Promote pawn';
  const cancel=button('Cancel',closePromotion);heading.append(title,cancel);panel.append(heading);
  const choices=document.createElement('div');choices.className='promotion-choices';
  for(const choice of pending.choices){
    const name=choice.id?by[choice.id].name:choice.symbol.toUpperCase();
    const option=button('',()=>choosePromotion(choice,pending));option.className='promotion-option';option.title=name;option.setAttribute('aria-label','Promote to '+name);
    const imageBox=document.createElement('span');imageBox.className='promotion-art';
    if(choice.id)imageBox.append(boardPiece({id:choice.id,side:pending.side}));else imageBox.textContent=name;
    const label=document.createElement('span');label.className='promotion-name';label.textContent=name;
    option.append(imageBox,label);
    const preview=()=>{if(choice.id)inspect(choice.id,pending.side);};
    option.onpointerenter=e=>{if(e.pointerType==='mouse')preview();};option.onfocus=preview;
    choices.append(option);
  }
  panel.append(choices);cover.append(panel);board.append(cover);
  cover.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();closePromotion();}};
  cover.onclick=e=>{if(e.target===cover)closePromotion();};
}

async function clickSquare(x,y,sq,p){
  if(mode==='edit'){
    const opening=openingPosition(),origin=from||inspectedSquare;
    const candidate=opening&&origin&&opening.legal.find(m=>m.startsWith(origin+sq));
    if(candidate&&!busy&&!auto&&!counterBusy()){
      // A human first move is always White; explicit Play as Black remains available.
      gameType=lastPlayMode;humanSide='w';if(gameType==='computer')$('humanSide').value='w';
      position=opening;mode='play';updateGameResult(position);from=null;clearBoardPreview();
      if(await playMove(candidate))await maybeComputerReply();return;
    }
    hoverSquare=null;from=null;inspectedSquare=p?sq:null;
    if(y===0||y===7){
      sel={side:y===0?1:0,col:x};renderCatalog();
      say(x===4?'King is fixed on the e-file.':'Choose a recruit, drag to swap, or make a legal opening move.');
    }
    if(p)inspect(p.id,p.side);
    if(p?.side===0&&opening?.legal.some(m=>m.startsWith(sq)))from=sq;
    renderBoard();scheduleOpening();return;
  }
  if(!position||pendingPromotion)return;
  if(gameResult){resultDismissed=true;$('board').querySelector('.game-result-banner')?.remove();if(p)inspect(p.id,p.side);return;}
  if(busy||auto||counterBusy()||computerTurn()){if(p)inspect(p.id,p.side);from=null;hoverSquare=null;inspectedSquare=p?sq:null;updateBoardHints();return;}
  let candidates=from?position.legal.filter(m=>m.startsWith(from+sq)):[];
  if(candidates.length){
    if(candidates.some(m=>m.length>4)){openPromotion(candidates);return;}
    let m=candidates[0];
    if(await playMove(m))await maybeComputerReply();return;
  }
  hoverSquare=null;from=from===sq?null:position.legal.some(m=>m.startsWith(sq))?sq:null;inspectedSquare=from?null:p?sq:null;renderBoard();
  if(p)inspect(p.id,p.side);
}
async function playMove(m){
  if(gameResult||!position?.legal.includes(m)||busy)return false;
  pendingPromotion=null;
  let g=generation,before=boardData(),previousHighlight=lastMoveSquares;busy=true;moves.push(m);invalidateEval();from=null;clearBoardPreview();lastMoveSquares=previousHighlight||[];render();
  try{let j=await request();if(g!==generation)return false;const plan=animationPlan(m,before,boardData(j));lastMoveSquares=plan.flat();for(const e of $('board').querySelectorAll('.sq'))e.classList.toggle('last-move',lastMoveSquares.includes(e.dataset.square));await animateBoardMove(plan);if(g!==generation)return false;position=j;clearBoardPreview();updateGameResult(j);if(gameResult){showEval(j);auto=false}say(turnMessage());return true}
  catch(e){if(g===generation){moves.pop();lastMoveSquares=previousHighlight;invalidateEval();say(e.message);auto=false}return false}
  finally{busy=false;render()}
}
async function analyze(step=false){
  if(busy||counterBusy())return false;
  if(pendingPromotion){if(step)closePromotion();else return false;}
  if(mode!=='play'&&!(await start()))return false;
  if(gameResult||!position?.legal.length){auto=false;render();return false}
  if(step==='computer'&&!computerTurn()||step===true&&gameType==='computer')return false;
  let g=generation;busy=true;render();let best=null;
  try{
    let selected=step==='auto'?sideEvaluator(position.fen,autoPair):networkChoice();
    let j=await request(step==='computer'?'computer':'analyze',selected);if(g!==generation)return false;
    position=j;if(step!=='computer')showEval(j);
    if(step==='auto'){$('pv').textContent=evaluatorLabel(selected)+' · '+$('pv').textContent;evalKey=null;}
    best=j.best;
    if(step!=='computer')say(`${evaluatorLabel(selected)} suggests ${best||'no move'}.`);
  }catch(e){say(e.message);auto=false;return false}
  finally{busy=false;render()}
  if(g!==generation)return false;
  if(step&&best&&position?.legal.includes(best)){
    if(step==='auto'&&!auto||step==='computer'&&!computerTurn())return false;
    return await playMove(best);
  }
  return !step&&!!best;
}
function download(name,text,type='application/json'){let u=URL.createObjectURL(new Blob([text],{type}));let a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function renderResults(){let el=$('results');el.replaceChildren();for(let r of results.slice().reverse()){let d=document.createElement('div');d.className='result';d.textContent=`${r.when} · ${r.white} vs ${r.black} · ${r.evaluation} · ${r.moves.length} plies · ${r.note}`;el.append(d)}}
(async()=>{roster=await(await fetch('roster.json')).json();by=Object.fromEntries(roster.map(p=>[p.id,p]));salary=Object.fromEntries(roster.map(p=>[p.id,p.salary]));try{let s=JSON.parse(localStorage.getItem('faerie-lab')||'null');if(s){foxLeaper=s.foxLeaper===true;$('liveEval').checked=s.liveEval!==false;armies=s.armies;Object.assign(salary,s.salary);$('budget').value=s.budget;$('enforce').checked=s.enforce;results=s.results||[]}}catch(e){}$('computerStrength').oninput=()=>setComputerStrength(Number($('computerStrength').value));renderComputerStrength();$('boardView').value=boardView;$('boardView').onchange=()=>setBoardView($('boardView').value);$('network').onchange=()=>{liveEpoch++;invalidateEval();updateIni();render();say('Evaluator: '+networkChoice()+' — new counter searches use this evaluator.');};$('retryLive').onclick=()=>{evalKey=null;$('retryLive').hidden=true;scheduleLive()};$('liveEval').onchange=()=>{$('retryLive').hidden=true;liveEpoch++;clearTimeout(liveTimer);$('liveState').textContent='';if($('liveEval').checked){evalKey=null;scheduleLive()}else{$('liveScore').textContent='—'}saveLocal()};$('filter').oninput=renderCatalog;$('budget').onchange=()=>{renderBars();refreshOpeningHints();saveLocal()};$('enforce').onchange=()=>{refreshOpeningHints();saveLocal()};$('edit').onclick=resetState;$('play').onclick=()=>beginMatch('local');$('playComputer').onclick=()=>beginMatch('computer');$('humanSide').onchange=()=>{if(mode==='play'&&gameType==='computer')beginMatch('computer')};$('reverse').onclick=()=>{armies.reverse();resetState()};$('flip').onclick=()=>{flip=!flip;renderBoard()};$('restart').onclick=async()=>{if(busy||auto||counterBusy())return;const type=mode==='edit'?lastPlayMode:gameType;resetState();if(engine)await beginMatch(type)};$('analyze').onclick=()=>analyze();$('step').onclick=()=>analyze(true);$('auto').onclick=async()=>{const pair=autoChoices();const available=new Set([...$('network').options].map(o=>o.value));if(Object.values(pair).some(n=>!available.has(n))){say('An auto play evaluator is unavailable. Refresh or choose another model.');return;}if(Object.values(pair).some(n=>n!=='classical')&&armies.flat().some(id=>['hawk','falcon','tiger','ram'].includes(id)||(id==='fox'&&foxLeaper))){say('Neural evaluators do not support Hawk, Falcon, Tiger or the leaping Fox. Choose Classical for both sides or change the armies.');return;}if(busy||auto||counterBusy())return;gameType='local';if(mode!=='play'&&!(await start()))return;autoPair=pair;lastAutoPair={...pair};auto=true;render();while(auto&&!gameResult&&position?.legal.length){if(!(await analyze('auto')))break;await new Promise(r=>setTimeout(r,100))}auto=false;autoPair=null;render()};$('stop').onclick=()=>{auto=false;render();say('Auto play stopped after current search.')};$('undo').onclick=undoMove;$('copy').onclick=async()=>{if(!ini)return;try{await navigator.clipboard.writeText(ini);say('INI copied.')}catch(e){say('Clipboard unavailable. Use Download INI.')}};$('download').onclick=()=>ini&&download('variants.ini',ini,'text/plain');$('save').onclick=()=>download('faerie-armies.json',JSON.stringify({armies,salary,foxLeaper,budget:budget()},null,2));$('load').onclick=()=>$('loadFile').click();$('loadFile').onchange=async()=>{try{let f=$('loadFile').files[0];if(!f)return;let j=JSON.parse(await f.text());if(!Array.isArray(j.armies)||j.armies.length!==2||j.armies.some(a=>!Array.isArray(a)||a.length!==8||a[4]!=='king'||a.some((id,i)=>id!==null&&(!by[id]||id==='pawn'||(id==='king'&&i!==4)||!by[id].symbol))))throw Error('Invalid army file');armies=j.armies;foxLeaper=j.foxLeaper===true;if(foxLeaper)$('network').value='classical';for(let id in j.salary)if(by[id]&&!['king','pawn'].includes(id)&&Number.isInteger(j.salary[id])&&j.salary[id]>=1&&j.salary[id]<=50)salary[id]=j.salary[id];if(Number.isInteger(j.budget)&&j.budget>=7&&j.budget<=100)$('budget').value=j.budget;resetState()}catch(e){say(e.message)}finally{$('loadFile').value=''}};$('record').onclick=()=>{let note=prompt('Result or notes (optional):','');if(note===null)return;results.push({when:new Date().toLocaleString(),armies:clone(armies),salary:clone(salary),foxLeaper,white:sum(armies[0]),black:sum(armies[1]),budget:budget(),evaluation:evalKey===positionKey()?$('eval').textContent:'— (not evaluated)',moves:moves.slice(),note,ini,engine:last?.name||null,network:last?.network||networkChoice(),autoEvaluators:lastAutoPair?{...lastAutoPair}:null,depth:last?.depth||null});saveLocal();renderResults()};$('exportResults').onclick=()=>download('faerie-experiments.json',JSON.stringify(results,null,2));render();renderResults();await status();initializing=false;
  if(browserEdition&&engine){
    // Every fresh public page opens a new random match. Laboratory saves remain intact.
    computerStrength=DEFAULT_COMPUTER_ELO;$('humanSide').value='w';lastPlayMode='computer';
    try{const prices=randomPrices(),cap=Number($('budget').value);armies=[randomArmy(prices,cap),randomArmy(prices,cap)];}
    catch(e){resetState();say('Random opening unavailable: '+e.message);return;}
    resetState();await beginMatch('computer');
  }else{render();updateIni();}})().catch(e=>say(e.message));
