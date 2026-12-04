async frames=>{
 async function startWorker(origin){
  try{
   const {packBrowserWorkerMotionLayers,browserFrameTransfers}=await import(origin+'/web/petz/browser-worker-bridge.js');
   let canvas;
   onmessage=async({data:{f,mode,seed}})=>{
    try{
     const [x,y,r,b]=f.patch,width=r-x,height=b-y;
     const [vx,vy,vr,vb]=f.viewport;
     if(canvas?.width!==vr-vx||canvas?.height!==vb-vy)canvas=new OffscreenCanvas(vr-vx,vb-vy);
     const ctx=canvas.getContext('2d');
     ctx.fillStyle='rgb('+seed+',17,29)';ctx.fillRect(0,0,1,1);
     const bitmap=await createImageBitmap(canvas),owner=new Uint16Array(width*height),base=new Uint8ClampedArray(width*height*4);
     owner[0]=seed;base[3]=255;
     const layers=f.layers.map(([[left,top,right,bottom],z,dx,dy],i)=>{
      const w=right-left,h=bottom-top,n=w*h;
      return{left:left-x,top:top-y,width:w,height:h,z,dx,dy,moving:true,
       mask:new Uint8Array(n).fill((i+seed)&255),color:new Uint8Array(n*3).fill((i+seed+1)&255),
       under:new Uint8Array(n*3).fill((i+seed+2)&255)};
     });
     const motion={base,patch:{x,y,width,height,owner,layers}};
     const start=performance.now();
     if(mode==='packed')packBrowserWorkerMotionLayers(layers,owner);
     const transfer=browserFrameTransfers(bitmap,motion),startedAt=performance.timeOrigin+start;
     postMessage({bitmap,motion,startedAt},transfer);
     const postMs=performance.now()-start;
     if(bitmap.width||base.byteLength||owner.byteLength||layers.some(l=>l.mask.byteLength||l.color.byteLength||l.under.byteLength))
      throw Error('Sender retained transferred data');
     postMessage({postMs,transfers:transfer.length});
    }catch(e){postMessage({error:String(e.stack??e)});}
   };
   postMessage({ready:true});
  }catch(e){postMessage({error:String(e.stack??e)});}
 }
 const url=URL.createObjectURL(new Blob(['('+startWorker+')('+JSON.stringify(location.origin)+')'],{type:'text/javascript'}));
 const worker=new Worker(url,{type:'module'}),samples=[];
 const check=(v,msg)=>{if(!v)throw Error(msg);};
 const canvas=document.createElement('canvas');canvas.width=2;canvas.height=1;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 function verify({bitmap,motion},f,seed){
  try{
   check(bitmap instanceof ImageBitmap&&bitmap.width===f.viewport[2]-f.viewport[0]&&bitmap.height===f.viewport[3]-f.viewport[1],'Bitmap dimensions');
   ctx.globalCompositeOperation='copy';ctx.drawImage(bitmap,0,0);
   const rgba=ctx.getImageData(0,0,2,1).data;
   check(String(rgba)===String([seed,17,29,255,0,0,0,0]),'Bitmap RGBA');
  }finally{bitmap.close();}
  const {patch,base}=motion,[x,y,r,b]=f.patch;
  check(patch.x===x&&patch.y===y&&patch.width===r-x&&patch.height===b-y&&patch.owner instanceof Uint16Array&&
   patch.owner.length===(r-x)*(b-y)&&patch.owner[0]===seed&&base instanceof Uint8ClampedArray&&base.length===4*patch.owner.length&&base[3]===255,'Base or depth');
  check(patch.layers.length===f.layers.length,'Layer count');
  for(const [i,l] of patch.layers.entries()){
   const [[left,top,right,bottom],z,dx,dy]=f.layers[i];
   check(l.left===left-x&&l.top===top-y&&l.width===right-left&&l.height===bottom-top&&l.z===z&&l.dx===dx&&l.dy===dy,'Layer geometry');
   for(const [k,v] of [l.mask,l.color,l.under].entries()){
    const value=(i+seed+k)&255;
    check(v instanceof Uint8Array&&v.length===l.width*l.height*(k===0?1:3),'Plane dimensions');
    for(let at=0;at<v.length;at++)if(v[at]!==value)throw Error('Plane byte mismatch '+[i,k,at]);
   }
  }
 }
 try{
  await new Promise((resolve,reject)=>{
   let frame=-2,lane=0,receiveMs;
   const fail=e=>{clearTimeout(timer);reject(Error(e));};
   const timer=setTimeout(()=>fail('Worker transport exceeded 90 seconds'),90000);
   worker.onerror=e=>fail(e.message);
   const mode=()=>((frame+lane)%2===0?'individual':'packed');
   const send=()=>worker.postMessage({f:frames[Math.max(0,frame)],mode:mode(),seed:frame+5});
   worker.onmessage=({data})=>{
    try{
     if(data.error)return fail(data.error);
     if(data.ready)return send();
     if(data.bitmap){
      receiveMs=performance.timeOrigin+performance.now()-data.startedAt;
      verify(data,frames[Math.max(0,frame)],frame+5);
      return;
     }
     const f=frames[Math.max(0,frame)],tiny=f.layers.filter(([[x,y,r,b]])=>(r-x)*(b-y)<=8);
     const bytes=tiny.reduce((n,[[x,y,r,b]])=>n+7*(r-x)*(b-y),0);
     const saved=mode()==='packed'&&tiny.length>=32&&bytes<=65536?3*tiny.length-1:0;
     check(data.transfers===3+3*f.layers.length-saved,'Transfer count');
     if(frame>=0)samples.push({frame,mode:mode(),transfers:data.transfers,postMs:data.postMs,receiveMs});
     if(++lane===2){lane=0;frame++;}
     if(frame===frames.length){clearTimeout(timer);resolve();}else send();
    }catch(e){fail(e.stack??e);}
   };
  });
 }finally{worker.terminate();URL.revokeObjectURL(url);}
 const summary={};
 for(const metric of ['transfers','postMs','receiveMs']){
  const summarize=values=>{
   values.sort((a,b)=>a-b);
   return{p50:values[Math.ceil(values.length*.50)-1],p95:values[Math.ceil(values.length*.95)-1]};
  };
  const values=mode=>samples.filter(s=>s.mode===mode).map(s=>s[metric]);
  const individual=values('individual'),packed=values('packed');
  const deltas=packed.map((v,i)=>v-individual[i]);
  summary[metric]={individual:summarize(individual),packed:summarize(packed),pairedPackedMinusIndividual:summarize(deltas)};
 }
 return{samples,summary,frames:frames.length,clockResolutionIsolated:crossOriginIsolated};
}
