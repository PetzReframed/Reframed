// The page session is distinct from the client bearer. A tool gets neither.
export function editorConnection({tools,invoke,disconnected,request=globalThis.fetch}){
 let current=null,opening=false;
 const post=async(command,data)=>{
  const response=await request('/__desktop_editor/'+command,{
   method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',keepalive:command==='stop',
   signal:command==='pending'?AbortSignal.timeout(5000):undefined,
   headers:{'Content-Type':'application/json','X-Reframed-Editor':'1'},body:JSON.stringify(data)
  });
  // A client can cancel a request while its result is being prepared.
  if(response.status===410&&command!=='start'&&command!=='next')return;
  if(!response.ok)throw Error('Desktop connection failed ('+command+', HTTP '+response.status+').');
  return response.json();
 };
 async function run(call,signal){
  try{
   const result=await invoke(call.name,call.arguments??{},signal);
   if(new TextEncoder().encode(JSON.stringify(result)).length>7*1024*1024)throw Error('Result too large. Request a smaller selection.');
   return result;
  }catch(error){
   return {isError:true,content:[{type:'text',text:String(error.message??'Invalid request.').slice(0,512)}]};
  }
 }
 async function dispatch(link,call){
  const key={session:link.session,id:call.id};
  const operation=link.pending=new AbortController();
  let timer,accepted=false;
  try{
   // Only long calls need a poll. A delayed check must never stop a trial
   // whose reply was already accepted, or affect the following call.
   const cancelled=new Promise((resolve,reject)=>{
    timer=setTimeout(async function check(){
     try{
      const status=await post('pending',key);
      if(current!==link||link.pending!==operation)return;
      if(status?.active)timer=setTimeout(check,1000);
      else resolve(null);
     }catch(error){reject(error);}
    },1000);
   });
   const result=await Promise.race([run(call,operation.signal),cancelled]);
   if(current===link&&result)accepted=!!await post('reply',{...key,result});
  }finally{
   clearTimeout(timer);
   link.pending=null;
   if(!accepted)operation.abort();
  }
 }
 async function receive(link){
  const {session}=link;
  try{
   while(current===link){
    const call=await post('next',{session});
    if(current!==link)return;
    if(call.id===undefined)continue;
    await dispatch(link,call);
   }
  }catch(error){
   if(current!==link)return;
   await stop().catch(()=>{});
   disconnected(error);
  }
 }
 async function start(){
  if(current||opening)throw Error('Editor is already connected.');
  opening=true;
  const link=current={pending:null};
  try{
   const {url,token,session}=await post('start',{tools});
   if(current!==link){await post('stop',{session});return null;}
   link.session=session;
   void receive(link);
   return {url,token};
  }catch(error){
   if(current===link)current=null;
   throw error;
  }finally{opening=false;}
 }
 async function stop(){
  const last=current;
  current=null;
  last?.pending?.abort();
  if(last?.session)await post('stop',{session:last.session});
 }
 return {start,stop};
}
