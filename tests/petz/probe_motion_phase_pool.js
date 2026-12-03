async frames=>{
 let allocations=0,bytes=0,borrows=0;
 const {createBrowserFrameDisplay}=await import('/web/petz/browser-frame-display.js');
  const {composeBrowserFrameMotion,composeBrowserFramePoses}=await import('/web/petz/browser-frame-motion.js');
  function lane(fps,owned){
   let now=0,next=null,sequence=0;
   const visible=document.createElement('canvas'),source=document.createElement('canvas');
   const view={ImageData,performance:{now:()=>now},requestAnimationFrame:fn=>{next=fn;return 1;},cancelAnimationFrame:()=>{next=null;}};
   const display=createBrowserFrameDisplay(view);display.setFrameRate(fps);
   return{display,visible,run(f,motion,expected,pose){
    const before=display.stats(true).phaseScratch;
    const w=f.viewport[2]-f.viewport[0],h=f.viewport[3]-f.viewport[1];
    if(source.width!==w)source.width=w;if(source.height!==h)source.height=h;
    now+=50;
    const ctx=visible.getContext('2d'),{patch}=motion,times=[];
    // A pending pose header and a pose-free frame both use this motion upload.
    display.submit(visible,source,motion,++sequence,null,Boolean(pose)||sequence%2===0,owned);
    if(pose)display.submitPoses(visible,{...pose,frame:sequence},true);
    for(let k=0;k<expected.length;k++){
     const paint=next;next=null;
     const start=performance.now();paint(now+(fps===60?[0,18,38]:[0,28])[k]);times.push(performance.now()-start);
     const actual=ctx.getImageData(patch.x,patch.y,patch.width,patch.height).data,want=expected[k];
     for(let i=0;i<want.length;i++)if(actual[i]!==want[i])throw Error('CPU RGBA mismatch '+[sequence,fps,owned,k,i]);
     if(pose){
      const actualPose=ctx.getImageData(pose.x,pose.y,1,1).data;
      const t=(fps===60?[1/3,2/3,1]:[1/2,1])[k];
      if(String(actualPose)!==String(composeBrowserFramePoses(pose,t)))throw Error('Joined pose mismatch');
     }
    }
    const counts=display.stats(true).phaseScratch;
    allocations+=counts.allocations-before.allocations;bytes+=counts.allocatedBytes-before.allocatedBytes;
    borrows+=counts.pooled-before.pooled;
    if(counts.cpuIntermediate-before.cpuIntermediate!==expected.length-1||counts.intermediate-before.intermediate!==expected.length-1)
     throw Error('Unexpected CPU intermediate phase count');
    return times;
   }};
  }
  function makeMotion(f,seed){
   const [x,y,right,bottom]=f.patch,width=right-x,height=bottom-y,owner=new Uint16Array(width*height);
   const base=new Uint8ClampedArray(width*height*4);
   for(let i=0;i<base.length;i+=4)if(i%52){base[i]=seed;base[i+2]=178;base[i+3]=255;}
   const layers=f.layers.map(([[a,b,r,d],z,dx,dy],index)=>{
    const left=a-x,top=b-y,w=r-a,h=d-b,n=w*h,mask=new Uint8Array(n),color=new Uint8Array(n*3),under=new Uint8Array(n*3);
    for(let k=0;k<n;k++){
     if(k%7===1)continue;
     mask[k]=1;color[3*k+1]=195;under[3*k]=97;
     const px=left+k%w,py=top+Math.floor(k/w);
     if(px>=0&&py>=0&&px<width&&py<height){const at=py*width+px;owner[at]=z;base[4*at]=0;base[4*at+1]=195;base[4*at+2]=0;base[4*at+3]=255;}
    }
    return{left,top,width:w,height:h,z,dx,dy,moving:true,mask,color,under};
   });
   return{base,patch:{x,y,width,height,owner,layers}};
  }
  const ownership=lane(40,true);
  try{
   function check(w,h,seed,wantAllocations,wantBorrows){
    const f={viewport:[0,0,w,h],patch:[0,0,w,h],layers:[]},m=makeMotion(f,seed);
    const a=allocations,b=borrows;
    ownership.run(f,m,[m.base,m.base]);
    if(allocations-a!==wantAllocations||borrows-b!==wantBorrows)throw Error('Pool lifecycle '+[w,h,seed,allocations-a,borrows-b]);
   }
   check(300,300,1,1,1);check(302,300,2,0,1);check(600,600,3,1,1);check(140,140,4,1,1);
   const ctx=ownership.visible.getContext('2d'),retained=[];
   ctx.putImageData=function(image,...args){retained.push(image);return CanvasRenderingContext2D.prototype.putImageData.call(this,image,...args);};
   check(140,140,5,0,0);delete ctx.putImageData;
   const immutable=retained.map(image=>image.data.slice());
   check(140,140,6,1,1);check(140,140,7,0,1);
   for(const [i,image] of retained.entries())if(image.data.some((b,k)=>b!==immutable[i][k]))throw Error('Retained adapter pixels changed');
   ownership.display.retire(ownership.visible);check(140,140,8,1,1);
   check(800,700,9,0,0);check(140,140,10,1,1);check(50,50,11,0,0);
  }finally{ownership.display.dispose();}
  const joined=lane(60,true);
  try{
   const w=300,h=300,f={viewport:[0,0,w+1,h],patch:[0,0,w,h],layers:[]},m=makeMotion(f,12);
   const pixel={x:w,y:0,width:1,height:1},pose={...pixel,base:Uint8ClampedArray.of(0,0,0,255),pets:[{
    erase:{...pixel,native:Uint8Array.of(0,0,0),under:Uint8Array.of(0,0,0)},
    poses:[1/3,2/3].map(t=>({...pixel,t,pixels:Uint8Array.of(0,0,120),mask:Uint8Array.of(1)}))}]};
   const start=borrows;
   joined.run(f,m,[m.base,m.base,m.base],pose);joined.run(f,m,[m.base,m.base,m.base],pose);
   if(borrows-start!==4)throw Error('Joined poses prevented private CPU phase uploads');
  }finally{joined.display.dispose();}
  const rows=[];
  for(const fps of [40,60]){
   const lanes=[lane(fps,false),lane(fps,true)];
   try{
    for(let i=-2;i<frames.length;i++){
     const f=frames[Math.max(0,i)],motion=makeMotion(f,i+10);
     const phases=fps===60?[1/3,2/3,1]:[1/2,1],expected=phases.map(t=>t===1?motion.base:composeBrowserFrameMotion(motion.patch,motion.base,t));
     for(const k of (i%2===0?[0,1]:[1,0])){
      const b=bytes,a=allocations,v=borrows,times=lanes[k].run(f,motion,expected);
      const eligible=motion.base.length>=64*1024&&motion.base.length<=2*1024*1024;
      if(borrows-v!==(k&&eligible?phases.length-1:0))throw Error('Unexpected native pool eligibility');
      if(i>=0)rows.push({frame:i,fps,mode:k?'pool':'local',poolAllocations:allocations-a,poolBytes:bytes-b,
       phaseMs:times,frameMs:times.reduce((sum,ms)=>sum+ms,0),localFirstIntermediateBytes:k&&eligible?0:motion.base.length});
     }
    }
   }finally{for(const l of lanes)l.display.dispose();}
  }
  const summary={};
  for(const fps of [40,60]){
   const values=mode=>rows.filter(r=>r.fps===fps&&r.mode===mode);
   const a=values('local'),b=values('pool'),stats=ns=>{ns.sort((x,y)=>x-y);return{p50:ns[Math.ceil(ns.length*.5)-1],p95:ns[Math.ceil(ns.length*.95)-1]};};
   summary[fps]={localMs:stats(a.map(r=>r.frameMs)),poolMs:stats(b.map(r=>r.frameMs)),pairedDeltaMs:stats(b.map((r,i)=>r.frameMs-a[i].frameMs)),
    localFirstIntermediateBytes:a.reduce((s,r)=>s+r.localFirstIntermediateBytes,0),pooledFirstIntermediateBytes:b.reduce((s,r)=>s+r.localFirstIntermediateBytes+r.poolBytes,0)};
  }
  return{samples:rows,summary};
}
