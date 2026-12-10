// Same three gameplay API contracts as the local Python server. No HTTP API.
import {createConfig} from './variant-config.mjs';
export function createAdapter({config,workerFactory,timeout=45000}) {
  let worker=null, serial=0, name=null, queue=Promise.resolve();
  const pending=new Map();
  function reset(error) {
    const old=worker;worker=null;name=null;
    if(old) old.terminate();
    for(const item of pending.values()){clearTimeout(item.timer);item.reject(error);}
    pending.clear();
  }
  function ensureWorker() {
    if(worker)return;
    const w=workerFactory();worker=w;
    w.onmessage=({data})=>{
      if(worker!==w)return;
      const item=pending.get(data?.id);if(!item)return;
      clearTimeout(item.timer);pending.delete(data.id);
      if(data.ok)item.resolve(data.result);else item.reject(Error(data.error||'Engine request failed.'));
    };
    w.onerror=e=>{if(worker===w)reset(Error('Browser engine failed: '+(e.message||'worker error')));};
    w.onmessageerror=()=>{if(worker===w)reset(Error('Browser engine response could not be read.'));};
  }
  function send(action,request) {
    return new Promise((resolve,reject)=>{
      ensureWorker();const id=++serial;
      const timer=setTimeout(()=>reset(Error('Browser engine timed out. Retry the request.')),timeout);
      pending.set(id,{resolve,reject,timer});
      try{worker.postMessage({id,action,request});}catch(e){reset(e);}
    });
  }
  function serialized(fn){const result=queue.then(fn);queue=result.catch(()=>{});return result;}
  async function identify(){if(!name){const r=await send('identify');if(!r?.name||r.network!=='classical')throw Error('Expected the classical browser engine.');name=r.name.split('\n')[0];}return name;}
  function requireClassical(data){if((data.network??'classical')!=='classical')throw Error('Neural evaluators are only available in the installed Laboratory.');}
  return {
    status:()=>serialized(async()=>{const engine=await identify();return {engine,bent:true,bentEngine:engine,nnue:false,networks:[],networkLabels:{},browser:true};}),
    async post(path,data={}){
      requireClassical(data);
      if(path==='/api/config')return config(data.armies,data.foxLeaper??false);
      if(path!=='/api/engine')throw Error('This function is only available in the installed Laboratory.');
      const action=data.action??'position';
      if(action==='counter-close')return serialized(()=>({closed:true})); // bridge clears search per request and replaces old variant
      if(!['position','analyze','counter','computer'].includes(action))throw Error('Unsupported engine action.');
      const c=config(data.armies,data.foxLeaper??false), moves=data.moves??[];
      if(!Array.isArray(moves)||moves.length>1000||moves.some(m=>typeof m!=='string'||!(/^[a-h][1-8][a-h][1-8][a-z]?$/.test(m))))throw Error('Invalid move list.');
      if(action==='counter'&&moves.length)throw Error('Counter search requires a starting position.');
      const ms=Number(data.ms??(action==='counter'?100:800));
      if(action!=='position'&&!Number.isFinite(ms))throw Error('Invalid search time.');
      const elo=action==='computer'?data.elo:null;
      if(action==='computer'&&elo!==null&&(!Number.isInteger(elo)||elo<500||elo>2850||elo%50!==0))throw Error('Invalid computer strength.');
      const request={ini:c.ini,fen:c.fen,moves:moves.slice(),mode:action==='position'?'position':'movetime',limit:action==='position'?0:Math.max(100,Math.min(10000,Math.trunc(ms))),...(action==='computer'?{elo}:{})};
      return serialized(async()=>{
        const engineName=await identify();const r=await send('run',request);
        if(!moves.length&&r.fen.split(' ')[0]!==c.fen.split(' ')[0])throw Error('Engine did not load the expected variant position.');
        const {raw,perft,nodes,...rest}=r;
        if(action==='counter'&&!r.score)throw Error('No counter evaluation returned.');
        return {...rest,...(action==='computer'?{score:null,pv:[],depth:null,bound:false}:{}),symbols:c.symbols,identityVersion:c.identityVersion,name:engineName,network:'classical'};
      });
    }
  };
}
export async function openBrowserAdapter(base) {
  async function json(path){const r=await fetch(new URL(path,base));if(!r.ok)throw Error('Could not load '+path);return r.json();}
  const [roster,registry]=await Promise.all([json('../roster.json'),json('identity-registry.json')]);
  return createAdapter({config:createConfig(roster,registry),workerFactory:()=>new Worker(new URL('../web-phase1/engine-worker.mjs',base),{type:'module'})});
}
