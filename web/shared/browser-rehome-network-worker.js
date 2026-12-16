// Only custom web origins use this worker: Rehome's requests, and a report's settings and Send when Online Options names
// another report server (browser-report-server.js). Its CSP allows these requests across origins while the game page
// keeps its own connection policy.
export async function fetchRemoteRehome({origin,path,body},send=fetch){
 const url=new URL(origin);
 if(!['https:','http:'].includes(url.protocol)||url.origin!==origin||
    !/^\/api\/(?:rehoming\/(?:pets|name-rules|pets\/[a-f0-9]{24}\/(?:preview|claim|renew|adopted|release|withdraw))|crash-reports)$/.test(path)){
  throw new Error('Invalid Rehome endpoint.');
 }
 const response=await send(origin+path,{
  method:body===undefined?'GET':'POST',body,
  headers:body===undefined?{}:{'Content-Type':'application/json'},
  credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
  signal:AbortSignal.timeout(path.endsWith('/claim')||path==='/api/rehoming/pets'&&body?.length>1024*1024?75000:20000)
 });
 const limit=(path.endsWith('/claim')?45:8)*1024*1024;
 const reader=response.body?.getReader(),parts=[];let size=0;
 if(reader){
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   size+=value.length;
   if(size>limit){await reader.cancel();throw new Error('Rehome response is too large.');}
   parts.push(value);
  }
 }
 return {status:response.status,text:await new Blob(parts).text()};
}
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope){
 self.onmessage=async event=>{
  try{self.postMessage(await fetchRemoteRehome(event.data));}
  catch{self.postMessage({error:'Rehome server unavailable.'});}
 };
}
