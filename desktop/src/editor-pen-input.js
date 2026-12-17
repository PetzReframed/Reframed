// Coalesce pointer motion while the editor prepares a model. A stale render must
// never put a discarded draft back in the pen or interrupt a newer live trial.
export function penInput(canvas,{selected,place,fail}){
 let drag,queued,active,frame;
 function cancel(){
  if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
  drag=queued=null;
  active?.abort();
  if(frame)cancelAnimationFrame(frame);
  frame=0;
 }
 async function draw(){
  frame=0;
  const request=queued;
  queued=null;
  const controller=active=new AbortController();
  try{await place(request,controller.signal);}
  catch(error){if(!controller.signal.aborted)fail(error);}
  finally{
   active=null;
   if(queued)frame=requestAnimationFrame(draw);
  }
 }
 function show(request){
  queued=request;
  if(!frame&&!active)frame=requestAnimationFrame(draw);
 }
 function reset(){
  const pet=selected();
  if(pet?.kind==='pet')show({assetId:pet.assetId,yaw:0,pitch:0,roll:0});
 }
 canvas.onpointerdown=e=>{
  const item=selected();
  if(!item||item.kind==='sound'||!e.isPrimary||drag||![0,2].includes(e.button))return;
  const {assetId,position}=item;
  const {yaw=0,pitch=0,roll=0}=queued??position??{};
  drag={id:e.pointerId,assetId,rotate:item.kind==='pet',x:e.clientX,y:e.clientY,yaw,pitch,roll,spin:e.button===2||e.shiftKey};
  canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!drag?.rotate||drag.id!==e.pointerId)return;
  const {assetId,x,y,yaw,pitch,roll,spin}=drag;
  const dx=e.clientX-x,dy=e.clientY-y;
  if(!drag.moved&&Math.hypot(dx,dy)<3)return;
  drag.moved=true;
  const turn=Math.round(360*dx/canvas.clientWidth),tip=Math.round(360*dy/canvas.clientHeight);
  show({assetId,yaw:spin?yaw:(yaw-turn)%360,pitch:spin?pitch:(pitch-tip)%360,roll:spin?(roll+turn)%360:roll});
 };
 canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const {assetId,moved,spin,rotate}=drag;
  drag=null;
  if(moved||spin||rotate)return;
  const r=canvas.getBoundingClientRect();
  const x=Math.round((e.clientX-r.left)*canvas.width/r.width),y=Math.round((e.clientY-r.top)*canvas.height/r.height);
  if(x>=0&&x<=canvas.width&&y>=0&&y<=canvas.height)show({assetId,x,y});
 };
 canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
 canvas.oncontextmenu=e=>e.preventDefault();
 return {cancel,show,reset};
}
