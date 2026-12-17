// The page session is distinct from the client bearer. A tool gets neither.
export function editorConnection({tools,invoke,disconnected,request=globalThis.fetch}){
 let current=null,opening=false;
 const post=async(command,data)=>{
  const response=await request('/__desktop_editor/'+command,{
   method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',keepalive:command==='stop',
   headers:{'Content-Type':'application/json','X-Reframed-Editor':'1'},body:JSON.stringify(data)
  });
  // A client can cancel a request while its result is being prepared.
  if(response.status===410&&command!=='start'&&command!=='next')return;
  if(!response.ok)throw Error('Desktop connection failed ('+command+', HTTP '+response.status+').');
  return response.json();
 };
 async function receive(link){
  const {session}=link;
  try{
   while(current===link){
    const call=await post('next',{session});
    if(current!==link)return;
    if(call.id===undefined)continue;
    let result;
    try{
     result=await invoke(call.name,call.arguments??{},link.abort.signal);
     if(new TextEncoder().encode(JSON.stringify(result)).length>7*1024*1024)throw Error('Result too large. Request a smaller selection.');
    }catch(error){
     result={isError:true,content:[{type:'text',text:String(error.message??'Invalid request.').slice(0,512)}]};
    }
    if(current===link)await post('reply',{session,id:call.id,result});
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
  const link=current={abort:new AbortController()};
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
  last?.abort.abort();
  if(last?.session)await post('stop',{session:last.session});
 }
 return {start,stop};
}
