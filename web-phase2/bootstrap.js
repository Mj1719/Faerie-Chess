// Loaded only by the web distribution, before the unchanged shared app starts.
(() => {
  const base=new URL('./',document.currentScript.src);
  let opening;
  function adapter(){return opening ||= import(new URL('adapter.mjs',base)).then(m=>m.openBrowserAdapter(base)).catch(e=>{opening=null;throw e;});}
  window.faerieWeb={status:async()=> (await adapter()).status(),post:async(path,data)=>(await adapter()).post(path,data)};
})();
