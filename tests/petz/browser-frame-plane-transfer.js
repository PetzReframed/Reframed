// Run with run_geometry_probe from tests.petz.probe_worker_motion_transfer.
async frames=>{
 async function workerMain(origin){
  const {nativeWasmKernels:wasm,nativeWasmKernelsLoaded}=await import(origin+'/web/petz/native-wasm-kernels.js');
  const {browserFrameTransfers}=await import(origin+'/web/petz/browser-worker-bridge.js');
  if(!await nativeWasmKernelsLoaded)throw Error('Native WASM kernels unavailable.');
  let canvas;
  onmessage=async({data:{f,joined}})=>{
   try{
    const [x,y,r,b]=f.patch,w=r-x,h=b-y,[vx,vy,vr,vb]=f.viewport;
    if(canvas?.width!==vr-vx||canvas?.height!==vb-vy)canvas=new OffscreenCanvas(vr-vx,vb-vy);
    const ctx=canvas.getContext('2d');ctx.fillStyle='#123456';ctx.fillRect(0,0,1,1);
    const bitmap=await createImageBitmap(canvas);
    const layers=[],owner=new Uint16Array(w*h),base=new Uint8ClampedArray(w*h*4);
    let extract=0;
    for(const [rect,z,dx,dy] of f.layers){
     const [left,top,right,bottom]=rect,width=right-left,height=bottom-top,n=width*height;
     const current=joined?n:0,previous=joined?4*n+16:3*n+16,mask=joined?0:6*n+32;
     const words=(7*n+33)>>1,{u8,u16}=wasm.reserve(2*(words+n));
     const under=new Uint8Array(3*n).fill(z&255);
     u8.set(under,previous);u8.set(under,current);
     for(let i=0;i<n;i+=2)u8[current+i*3]^=255;
     u16.fill(0,words,words+n);
     wasm.motionMask(current,previous,mask,2*words,n,z);
     const start=performance.now();
     let maskPlane,color;
     if(joined){
      const slab=u8.slice(0,4*n);maskPlane=slab.subarray(0,n);color=slab.subarray(n);
     }else{
      maskPlane=u8.slice(mask,mask+n);color=u8.slice(current,current+3*n);
     }
     extract+=performance.now()-start;
     layers.push({width,height,left:left-x,top:top-y,dx,dy,z,moving:true,mask:maskPlane,color,under});
    }
    const motion={base,patch:{x,y,width:w,height:h,owner,layers}};
    const start=performance.now(),transfer=browserFrameTransfers(bitmap,motion);
    postMessage({motion,bitmap,start:performance.timeOrigin+start},transfer);
    const post=performance.now()-start;
    if(bitmap.width||base.byteLength||owner.byteLength||layers.some(l=>l.mask.byteLength||l.color.byteLength||l.under.byteLength))
     throw Error('Live sender plane after transfer');
    postMessage({post,extract,transfers:transfer.length});
   }catch(e){postMessage({error:String(e.stack??e)});}
  };
  postMessage({ready:true});
 }
 const url=URL.createObjectURL(new Blob(['('+workerMain+')('+JSON.stringify(location.origin)+').catch(e=>postMessage({error:String(e)}))'],{type:'text/javascript'}));
 const worker=new Worker(url,{type:'module'}),samples=[];
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 try{
  await new Promise((resolve,reject)=>{
   let frame=-2,lane=0,receive;
   const timeout=setTimeout(()=>reject(Error('Transfer comparison exceeded 60 s')),60000);
   const fail=e=>{clearTimeout(timeout);reject(e);};
   const joined=()=>Boolean((frame+lane)&1),geometry=()=>frames[Math.max(0,frame)];
   const send=()=>worker.postMessage({f:geometry(),joined:joined()});
   worker.onerror=e=>fail(Error(e.message));
   worker.onmessage=({data})=>{
    try{
     if(data.error)throw Error(data.error);
     if(data.ready){send();return;}
     if(data.bitmap){
      receive=performance.timeOrigin+performance.now()-data.start;
      try{
       ctx.drawImage(data.bitmap,0,0,1,1,0,0,1,1);
       if(String(ctx.getImageData(0,0,1,1).data)!=='18,52,86,255')throw Error('Bitmap corruption');
       const layers=data.motion.patch.layers;
       if(layers.length!==geometry().layers.length)throw Error('Layer count');
       for(const {width,height,z,mask,color,under} of layers){
        const n=width*height,v=z&255;
        if(mask.length!==n||under.length!==3*n||color.length!==3*n||(mask.buffer===color.buffer)!==joined()||
           (joined()&&mask.byteOffset+mask.byteLength!==color.byteOffset))throw Error('Plane layout');
        for(let i=0;i<n;i++){
         const active=1-(i&1),j=3*i;
         if(mask[i]!==active||color[j]!== (active?(v^255):v)||color[j+1]!==v||color[j+2]!==v||
            under[j]!==v||under[j+1]!==v||under[j+2]!==v)throw Error('Plane corruption');
        }
       }
      }finally{data.bitmap.close();}
      return;
     }
     if(data.transfers!==3+geometry().layers.length*(joined()?2:3))throw Error('Transfer count');
     if(frame>=0)samples.push({frame,joined:joined(),receive,total:data.extract+receive,...data});
     if(++lane===2){lane=0;frame++;}
     if(frame===frames.length){clearTimeout(timeout);resolve();}else send();
    }catch(e){fail(e);}
   };
  });
 }finally{worker.terminate();URL.revokeObjectURL(url);}
 const summary={};
 const rank=(values,p)=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*p)-1];
 for(const metric of ['extract','post','receive','total','transfers']){
  const baseline=samples.filter(s=>!s.joined).map(s=>s[metric]),candidate=samples.filter(s=>s.joined).map(s=>s[metric]);
  const paired=candidate.map((v,i)=>v-baseline[i]);
  summary[metric]={baselineMedian:rank(baseline,.5),candidateMedian:rank(candidate,.5),
   pairedMedianDelta:rank(paired,.5),pairedP95Delta:rank(paired,.95)};
 }
 return{summary,samples};
}
