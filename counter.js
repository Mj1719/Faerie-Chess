'use strict';
// Counter search is deliberately separate from match state. Candidates never
// replace the board until the user explicitly applies one.
let counterSession=null, counterActive=false, counterStop=false;
const recruitSlots=[0,1,2,3,5,6,7];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function counterSettings(){
  const side=Number($('counterSide').value), prices=Object.fromEntries(roster.filter(p=>supported(p)&&!['king','pawn'].includes(p.id)&&($('counterExperimental').checked||!p.experimental)).map(p=>[p.id,Number(salary[p.id])]));
  if(Object.values(prices).some(v=>!Number.isInteger(v)||v<1||v>50))throw Error('All recruit salaries must be whole numbers from 1 to 50.');
  const cap=budget();if(!Number.isInteger(cap)||cap<7||cap>100)throw Error('Budget must be a whole number from 7 to 100.');
  const target=clone(armies[1-side]);if(target.some(id=>id&&!supported(by[id])))throw Error('Opponent contains an unsupported piece.');
  if(!target.some(id=>id&&id!=='king'))throw Error('Opponent needs at least one recruit.');
  const strengths=Object.fromEntries(roster.filter(p=>Object.hasOwn(prices,p.id)).map(p=>[p.id,Number(p.salary)||1]));
  return {side,prices,strengths,cap,target,exact:$('counterExact').checked,experimental:$('counterExperimental').checked,ms:Number($('counterMs').value),verifyMs:Math.min(800,Number($('ms').value)||800),bent:bentReady,network:networkChoice(),foxLeaper};
}
function counterCost(a,s){return recruitSlots.reduce((n,i)=>n+s.prices[a[i]],0)}
function counterLegal(a,s){if(!a||a.length!==8||a[4]!=='king')return false;let counts={};for(let i of recruitSlots){let id=a[i];if(!Object.hasOwn(s.prices,id)|| (counts[id]=(counts[id]||0)+1)>2)return false}let cost=counterCost(a,s);return cost<=s.cap&&(!s.exact||cost===s.cap)}
// Use a bounded knapsack over recruit types (7 slots, at most two copies).
// Count legal completions for unbiased random compositions; separately maximize
// a randomized prior based on original roster values, never experimental costs.
// The prior only proposes candidates: the engine alone determines their rank.
function makeSampler(s){
  const ids=Object.keys(s.prices),memo=new Map(),maxCopies=()=>2;
  function ways(i,n,left){
    if(n===0)return (s.exact?left===0:left>=0)?1:0;
    if(left<0||i===ids.length||n>2*(ids.length-i))return 0;
    let k=[i,n,left].join(':'),v=memo.get(k);if(v!==undefined)return v;
    v=0;for(let q=0;q<=Math.min(n,maxCopies(ids[i]));q++)v+=ways(i+1,n-q,left-q*s.prices[ids[i]]);memo.set(k,v);return v;
  }
  if(!ways(0,7,s.cap))throw Error('No legal seven-recruit army fits these salaries and budget. Try allowing unspent points.');
  function deploy(pool){let a=shuffle(pool);a.splice(4,0,'king');return a}
  return (mode='random')=>{
    let pool=[],n=7,left=s.cap;
    if(mode==='random'){
      for(let i=0;n&&i<ids.length;i++){
        const id=ids[i],c=s.prices[id];let r=Math.random()*ways(i,n,left),chosen=0;
        for(let q=0;q<=Math.min(n,maxCopies(id));q++){
          const w=ways(i+1,n-q,left-q*c);if(!w)continue;chosen=q;r-=w;if(r<0)break;
        }
        for(let j=0;j<chosen;j++)pool.push(id);n-=chosen;left-=chosen*c;
      }
    }else{
      // Vary the prior on each attempt so strong seeds are not all one roster.
      // Some seeds favor absolute material, some discounted material, others diversity.
      const noise=mode==='best'?0:1+Math.random()*3;
      const weights=ids.map(id=>{let v=s.strengths?.[id]??s.prices[id];return v+(mode==='best'?0:noise*(Math.random()*2-1)+Math.random()*.5*Math.max(0,v-s.prices[id]))});
      const bestMemo=new Map(),penalty=mode==='best'?0:Math.random()*1.5;
      function best(i,n,left){
        if(!ways(i,n,left))return -Infinity;if(!n)return 0;
        const k=[i,n,left].join(':');if(bestMemo.has(k))return bestMemo.get(k);
        let v=-Infinity;for(let q=0;q<=Math.min(n,maxCopies(ids[i]));q++)v=Math.max(v,q*weights[i]-(q===2?penalty:0)+best(i+1,n-q,left-q*s.prices[ids[i]]));
        bestMemo.set(k,v);return v;
      }
      for(let i=0;n&&i<ids.length;i++){
        const id=ids[i],c=s.prices[id];let chosen=0,v=-Infinity;
        for(let q=0;q<=Math.min(n,maxCopies(id));q++){
          let score=q*weights[i]-(q===2?penalty:0)+best(i+1,n-q,left-q*c);if(score>v){v=score;chosen=q}
        }
        for(let j=0;j<chosen;j++)pool.push(id);n-=chosen;left-=chosen*c;
      }
    }
    return deploy(pool);
  };
}
const composition=a=>recruitSlots.map(i=>a[i]).sort().join(',');
const armyKey=a=>a.join(',');
function prior(a,s){return recruitSlots.reduce((v,i)=>v+(s.strengths?.[a[i]]??s.prices[a[i]]),0)}
function counterFrontier(a,s){
  const swaps=[],replacements=[],pairs=[];const ids=Object.keys(s.prices), seen=new Set([armyKey(a)]);
  function add(b,list){let k=armyKey(b);if(!seen.has(k)&&counterLegal(b,s)){seen.add(k);list.push(b)}}
  for(let i of recruitSlots){
    for(let j of recruitSlots)if(j>i&&a[i]!==a[j]){let b=a.slice();[b[i],b[j]]=[b[j],b[i]];add(b,swaps)}
    for(let id of ids)if(id!==a[i]){let b=a.slice();b[i]=id;add(b,replacements)}
  }
  // Two-slot replacements are important under exact spending: a cheap recruit
  // can finance an upgrade elsewhere, even if neither single change is legal.
  const available=s.cap-counterCost(a,s);
  for(let i of recruitSlots)for(let j of recruitSlots)if(j>i){
    const max=s.prices[a[i]]+s.prices[a[j]]+available;
    for(let x of ids)if(x!==a[i])for(let y of ids)if(y!==a[j]){
      const price=s.prices[x]+s.prices[y];if(price>max||(s.exact&&price!==max))continue;
      let b=a.slice();b[i]=x;b[j]=y;add(b,pairs);
    }
  }
  // Randomize ties before ordering by the independent proposal prior.
  const order=arr=>shuffle(arr).sort((a,b)=>prior(b,s)-prior(a,s));
  return {swaps:shuffle(swaps),replacements:order(replacements),pairs:order(pairs)};
}
function mutateCounter(a,s){
  const ids=Object.keys(s.prices);
  for(let attempt=0;attempt<60;attempt++){
    let b=a.slice(),slots=shuffle(recruitSlots),n=Math.random();
    if(n<.4){[b[slots[0]],b[slots[1]]]=[b[slots[1]],b[slots[0]]]}else{
      let count=n<.65?1:n<.94?2:3;for(let k=0;k<count;k++)b[slots[k]]=ids[Math.floor(Math.random()*ids.length)];
    }
    if(counterLegal(b,s)&&armyKey(b)!==armyKey(a))return b;
  }return null;
}
function nextCounter(c){
  const s=c.settings;let step=c.seen.size;
  // Always begin with the strongest affordable prior and several different
  // compositions before investing in the deployment of one promising army.
  if(!c.seeded){c.seeded=true;let a=c.sample('best');if(!c.seen.has(armyKey(a)))return a}
  for(let n=0;n<100;n++){
    let a=null;
    if(c.pool.length&&step>=16&&step%5!==0&&step%5!==1&&n<12){
      let parents=c.pool.slice(0,6),parent=parents[c.localCursor++%parents.length],key=armyKey(parent.army);
      let f=c.frontiers.get(key);if(!f){f=counterFrontier(parent.army,s);c.frontiers.set(key,f)}
      // Rotate deployment, single substitutions and budget-neutral pairs.
      const kind=['swaps','replacements','pairs'][(step+n)%3];
      for(let q of [kind,'swaps','replacements','pairs']){
        while(f[q].length){let candidate=f[q].shift();if(!c.seen.has(armyKey(candidate))){a=candidate;break}}
        if(a)break;
      }
      if(!a)a=mutateCounter(parent.army,s);
    }else{
      // A uniform stream keeps the search from becoming a material-only optimizer.
      a=c.sample(step%5===1||n%4===3?'random':'strong');
    }
    if(a&&!c.seen.has(armyKey(a)))return a;
  }return null;
}
function keepScreened(c,r){
  c.screenLeaders=(c.screenLeaders||[]).concat(r).sort((a,b)=>b.rank-a.rank).slice(0,10);
  c.pool.push(r);c.pool.sort((a,b)=>b.rank-a.rank);
  const counts=new Map();c.pool=c.pool.filter(r=>{let k=composition(r.army),n=(counts.get(k)||0)+1;counts.set(k,n);return n<=5}).slice(0,60);
  // Discard large neighborhoods for parents that have fallen out of the beam.
  const keys=new Set(c.pool.map(r=>armyKey(r.army)));for(let k of c.frontiers.keys())if(!keys.has(k))c.frontiers.delete(k);
  c.top=(c.screenLeaders||c.pool).slice(0,10);
}
function selectFinalists(c){
  const chosen=[],keys=new Set(),comps=new Set();
  function add(r){let k=armyKey(r.army);if(!keys.has(k)&&!c.verified.has(k)){keys.add(k);chosen.push(r)}}
  // Every top-ten screening result gets priority, even if the composition
  // diversity cap removed it from the evolutionary parent pool.
  for(let r of c.screenLeaders||[])add(r);
  for(let r of c.pool){let k=composition(r.army);if(comps.has(k)||c.verified.has(armyKey(r.army))||keys.has(armyKey(r.army)))continue;comps.add(k);add(r);if(chosen.length>=12)break}
  return chosen.slice(0,12);
}
function counterScore(score,side){let v=score.value*(side===0?1:-1);return score.kind==='mate'?Math.sign(v)*(1000000-Math.abs(v)):v}
function counterLabel(score,side){let v=score.value*(side===0?1:-1);return score.kind==='mate'?`Mate ${v>0?'+':'−'}${Math.abs(v)}`:`${v>=0?'+':''}${(v/100).toFixed(2)}`}
function counterRender(){let c=counterSession,el=$('counterResults');el.replaceChildren();$('counterStart').disabled=counterActive;$('counterContinue').disabled=counterActive||!c||c.exhausted;$('counterStop').disabled=!counterActive;$('counterExport').disabled=!c||!c.top.length;for(let id of ['counterSide','counterMs','counterExact','counterExperimental'])$(id).disabled=counterActive;if(!c)return;let s=c.settings;$('counterSummary').textContent=`${sides[s.side]} counter · ${s.cap} pts ${s.exact?'exact':'maximum'} · ${c.tested} screened · ${c.verified.size} verified · ${c.failed} failed · ${c.top.length?('Best '+(c.top[0].verified?'verified ':'screen ')+counterLabel(c.top[0].score,s.side)): 'No score yet'}`;for(let [heading,rows] of [["Verified finalists",[...c.verified.values()].sort((a,b)=>b.rank-a.rank).slice(0,10)],["Top screening discoveries",c.screenLeaders||[]]]){let title=document.createElement("h3");title.textContent=heading;el.append(title);if(!rows.length){let empty=document.createElement("p");empty.className="muted";empty.textContent="No results yet.";el.append(empty)}for(let [i,r] of rows.entries()){let row=document.createElement('div');row.className='counter-row';let label=document.createElement('div');label.className='counter-rank';label.textContent=`#${i+1} · ${counterLabel(r.score,s.side)} · ${r.cost} pts · ${r.verified?'verified':'screen'} depth ${r.depth??'—'}${r.bound?' (bound)':''}`;if(!r.verified){let v=c.verified.get(armyKey(r.army));label.textContent+=v?` · verified ${counterLabel(v.score,s.side)}`:' · awaiting verification'}let strip=document.createElement('div');strip.className='counter-strip';for(let id of r.army){let a=art(id,s.side),tile=document.createElement('div');tile.title=by[id].name;if(a.card)tile.append(img(a.card));else tile.textContent=by[id].name.slice(0,3);strip.append(tile)}let apply=button('Use army',()=>{if(counterActive)return;try{if(foxLeaper!==s.foxLeaper)throw Error('Fox movement changed. Start a new search.');if(JSON.stringify(armies[1-s.side])!==JSON.stringify(s.target))throw Error('Opponent changed. Restore the original target or start a new search.');if(sum(r.army)>budget())throw Error('Candidate exceeds current budget.');armies[s.side]=r.army.slice();resetState();say('Counter army applied.')}catch(e){$('counterState').textContent=e.message}});apply.disabled=counterActive;row.append(label,strip,apply);el.append(row)}}let counts={};for(let r of c.top)for(let i of recruitSlots){let id=r.army[i];counts[id]=(counts[id]||0)+1}$('counterFrequency').textContent=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([id,n])=>`${by[id].name} ${n}`).join(' · ')}
async function counterRun(resume=false){
  if(!engine){$('counterState').textContent=window.faerieWeb?'Browser engine unavailable. Reload the page.':'Install or start the local engine first.';return}
  if(counterActive||busy||auto){$('counterState').textContent='Stop auto play or wait for the current move to finish first.';return}
  let entered=false;
  try{
    let s=counterSettings(),c=counterSession;
    if(resume){if(!c||JSON.stringify(s)!==JSON.stringify(c.settings))throw Error('Search settings, salary or target changed. Start a new search.')}
    else{
      c={settings:s,sample:makeSampler(s),seen:new Set(),pool:[],screenLeaders:[],top:[],verified:new Map(),frontiers:new Map(),localCursor:0,tested:0,failed:0,exhausted:false};
      counterSession=c;let initial=armies[s.side].slice();if(counterLegal(initial,s))c.initial=initial;
    }
    let limit=Number($('counterCount').value);if(!Number.isInteger(limit)||limit<1||limit>10000)throw Error('Candidates per run must be 1–10000.');
    entered=true;counterActive=true;counterStop=false;clearTimeout(liveTimer);liveEpoch++;
    for(let el of document.querySelectorAll('.workspace, aside, .analysis, .config'))el.inert=true;
    $('counterCount').disabled=true;$('counterState').textContent='Screening candidates…';c.top=(c.screenLeaders||c.pool).slice(0,10);counterRender();
    while(liveRunning)await new Promise(r=>setTimeout(r,50));
    let consecutiveFailures=0,lastRender=0;
    async function evaluate(a,ms,verified=false){
      const pair=[];pair[s.side]=a;pair[1-s.side]=s.target;
      try{
        const j=await post('/api/engine',{armies:pair,moves:[],action:verified?'analyze':'counter',ms,preferBent:s.bent,network:s.network,foxLeaper:s.foxLeaper});
        if(!j.score)throw Error('No evaluation returned.');consecutiveFailures=0;
        return {army:a,score:j.score,rank:counterScore(j.score,s.side),cost:counterCost(a,s),depth:j.depth,engine:j.name,network:j.network,bound:!!j.bound,verified,ms};
      }catch(e){c.failed++;consecutiveFailures++;$('counterState').textContent='Candidate failed: '+e.message;if(consecutiveFailures>=3)throw Error('Three consecutive engine errors: '+e.message);return null}
    }
    for(let k=0;k<limit&&!counterStop;k++){
      let a=c.initial||nextCounter(c);c.initial=null;
      if(!a){c.exhausted=true;break}
      c.seen.add(armyKey(a));let r=await evaluate(a,s.ms);if(r){c.tested++;keepScreened(c,r)}
      if(Date.now()-lastRender>350||k===limit-1){$('counterState').textContent=`Screening ${k+1}/${limit} · provisional rankings`;counterRender();lastRender=Date.now()}
      await new Promise(r=>setTimeout(r,0));
    }
    // Compare finalists with the same fresh analysis as the live board, never mix
    // screening scores into the verified ranking. Stop retains the best available results.
    let finalists=selectFinalists(c),verifyMs=s.verifyMs,done=0;
    for(let r of finalists){
      if(counterStop)break;
      $('counterState').textContent=`Verifying finalists ${done+1}/${finalists.length} · ${(verifyMs/1000).toFixed(1)} s each`;
      let v=await evaluate(r.army,verifyMs,true);if(v)c.verified.set(armyKey(r.army),v);done++;
      c.top=[...c.verified.values()].sort((a,b)=>b.rank-a.rank).slice(0,10);if(!c.top.length)c.top=(c.screenLeaders||c.pool).slice(0,10);counterRender();await new Promise(r=>setTimeout(r,0));
    }
    // If screening is interrupted, keep the new discoveries visible rather
    // than hiding them behind an older verified leaderboard.
    c.top=c.verified.size?[...c.verified.values()].sort((a,b)=>b.rank-a.rank).slice(0,10):(c.screenLeaders||[]).slice(0,10);
    $('counterState').textContent=counterStop?'Stopped. Discoveries retained; Continue to search and verify more.':c.exhausted?'No new candidates found within sampling limit; best results retained.':'Batch complete. Verified and screening rankings shown separately.';
  }catch(e){$('counterState').textContent=e.message}
  finally{
    if(entered){try{await post('/api/engine',{action:'counter-close'})}catch(e){/* next normal request also releases the worker */}}
    counterActive=false;for(let el of document.querySelectorAll('.workspace, aside, .analysis, .config'))el.inert=false;$('counterCount').disabled=false;counterRender();scheduleLive();
  }
}
function setupCounter(){$('counterStart').onclick=()=>counterRun();$('counterContinue').onclick=()=>counterRun(true);$('counterStop').onclick=()=>{counterStop=true;$('counterState').textContent='Stopping after current candidate…'};$('counterExport').onclick=()=>{let c=counterSession;if(c)download('faerie-counter-search.json',JSON.stringify({settings:c.settings,tested:c.tested,failed:c.failed,top:c.top,screened:c.pool,screenLeaders:c.screenLeaders,verified:[...c.verified.values()]},null,2))};counterRender()}
setupCounter();
