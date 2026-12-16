// Pin each operation to its selected origin, including release and rollback. Rehome's requests (Petz 5's) take the
// defaults; a report sent to another server (browser-report-server.js, both games) takes its own desktop selection and
// header (desktop/src/reports.rs), so the two services keep separate servers.
export function createRehomeTransport({fetch,origin,desktop,select='/__desktop/rehoming/origin',header='X-Reframed-Rehome-Origin',worker=()=>new Worker(new URL('./browser-rehome-network-worker.js',import.meta.url),{type:'module'})}){
 let selected=null,desktopRequests=Promise.resolve();
 async function desktopRequest(server,path,options){
  if(selected!==server){
   const result=await fetch(select,{method:'POST',credentials:'same-origin',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({origin:server})});
   if(!result.ok)throw Error('Could not select the Rehome server.');
   selected=server;
  }
  return fetch(path,{...options,headers:{...options.headers,[header]:server}});
 }
 return async function request(server,path,options={}){
  if(!desktop&&(!server||server===origin))return fetch(path,options);
  if(desktop){
   const response=desktopRequests.then(()=>desktopRequest(server,path,options));
   desktopRequests=response.then(()=>{},()=>{selected=null;});
   return response;
  }
  const remote=worker();
  return new Promise((resolve,reject)=>{
   const finish=()=>{clearTimeout(timer);remote.terminate();};
   const fail=()=>{finish();reject(Error('Rehome server unavailable.'));};
   const timer=setTimeout(fail,path.endsWith('/claim')||path==='/api/rehoming/pets'&&options.body?.length>1024*1024?77000:22000);
   remote.onerror=fail;
   remote.onmessage=({data})=>{
    if(!data||data.error){fail();return;}
    finish();
    resolve({ok:data.status>=200&&data.status<300,status:data.status,json:async()=>JSON.parse(data.text)});
   };
   try{remote.postMessage({origin:server,path,body:options.body});}catch{fail();}
  });
 };
}
