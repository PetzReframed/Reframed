// Test doubles for the Mods catalog and installer (Node): a static catalog host and a Web Locks manager.
// The host answers only paths below its catalog directory, records every address asked for, and can be told
// to fail, stall, redirect or lie about one path.
export function catalogHost(files,{origin='https://mods.example',directory='/catalog/v1/'}={}){
 const log=[],faults=new Map();let offline=false;
 async function fetch(address,init={}){
  log.push(String(address));const url=new URL(address);
  if(init.credentials!=='omit'||init.referrerPolicy!=='no-referrer'||init.method!=='GET')throw Error('catalog requests carry no credentials or referrer');
  if(offline)throw TypeError('fetch failed');
  const path=url.pathname.startsWith(directory)?url.pathname.slice(directory.length):null,fault=faults.get(path);
  if(fault)return fault(init);
  const bytes=url.origin===origin&&path!==null?files.get(path):undefined;
  if(!bytes)return new Response(null,{status:404});
  return new Response(bytes,{status:200,headers:{'content-length':String(bytes.length)}});
 }
 return{fetch,log,files,index:origin+directory+'index.json',origin,fail:(path,fault)=>fault?faults.set(path,fault):faults.delete(path),offline:value=>{offline=value;}};
}
export function lockManager(){
 const held=new Map();
 async function request(name,options,work){
  if(typeof options==='function'){work=options;options={};}
  const mode=options.mode??'exclusive',current=held.get(name),free=!current||(mode==='shared'&&current.mode==='shared');
  if(!free){if(options.ifAvailable)return work(null);throw Error('test lock would wait: '+name);}
  held.set(name,{mode,count:(current?.count??0)+1});
  try{return await work({name,mode});}finally{const row=held.get(name);if(--row.count===0)held.delete(name);}
 }
 return{request,held};
}
export function memoryCache(){let value=null;return{read:async()=>value,write:async next=>{value=structuredClone(next);},peek:()=>value};}
