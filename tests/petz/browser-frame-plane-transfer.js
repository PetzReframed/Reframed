// Run with run_geometry_probe from tests.petz.probe_worker_motion_transfer.
async frames=>{
 async function workerMain(origin){
  const {nativeWasmKernels:wasm,nativeWasmKernelsLoaded}=await import(origin+'/web/petz/native-wasm-kernels.js');
  const {browserFrameTransfers}=await import(origin+'/web/petz/browser-worker-bridge.js');
  if(!await nativeWasmKernelsLoaded)throw Error('Native WASM kernels unavailable.');
  let canvas;
  onmessage=async({data:{f,joined,seed}})=>{
   try{
    const [x,y,r,b]=f.patch,w=r-x,h=b-y,[vx,vy,vr,vb]=f.viewport;
    if(canvas?.width!==vr-vx||canvas?.height!==vb-vy)canvas=new OffscreenCanvas(vr-vx,vb-vy);
    const ctx=canvas.getContext('2d');ctx.fillStyle='#123456';ctx.fillRect(0,0,1,1);
    if(canvas.width>1){ctx.fillStyle='rgb('+seed+',71,109)';ctx.fillRect(canvas.width-1,canvas.height-1,1,1);}
    const bitmap=await createImageBitmap(canvas);
    const layers=[],owner=new Uint16Array(w*h),base=new Uint8ClampedArray(w*h*4);
    for(let i=0;i<owner.length;i++){
     owner[i]=(seed+17*i)&65535;
     for(let c=0;c<4;c++)base[4*i+c]=(seed+13*i+41*c)&255;
    }
    let extract=0;
    for(const [rect,z,dx,dy] of f.layers){
     const [left,top,right,bottom]=rect,width=right-left,height=bottom-top,n=width*height;
     const current=0,previous=joined?4*n+16:3*n+16,mask=joined?3*n:6*n+32;
     const words=(7*n+33)>>1,{u8,u16}=wasm.reserve(2*(words+n));
     const under=new Uint8Array(3*n),salt=seed+31*z+7*layers.length;
     for(let j=0;j<under.length;j++)under[j]=(salt+19*j)&255;
     u8.set(under,previous);u8.set(under,current);
     for(let i=0;i<n;i++)if((i+salt)%3!==0)u8[current+i*3+i%3]^=255;
     u16.fill(0,words,words+n);
     wasm.motionMask(current,previous,mask,2*words,n,z);
     const start=performance.now();
     let maskPlane,color;
     if(joined){
      const slab=u8.slice(0,4*n);color=slab.subarray(0,3*n);maskPlane=slab.subarray(3*n);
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
   const seed=()=>11+Math.max(0,frame);
   const send=()=>worker.postMessage({f:geometry(),joined:joined(),seed:seed()});
   worker.onerror=e=>fail(Error(e.message));
   worker.onmessage=({data})=>{
    try{
     if(data.error)throw Error(data.error);
     if(data.ready){send();return;}
     if(data.bitmap){
      receive=performance.timeOrigin+performance.now()-data.start;
      try{
       ctx.globalCompositeOperation='copy';ctx.drawImage(data.bitmap,0,0,1,1,0,0,1,1);
       if(String(ctx.getImageData(0,0,1,1).data)!=='18,52,86,255')throw Error('Bitmap corruption');
       const expected=geometry(),[x,y,r,b]=expected.patch,[vx,vy,vr,vb]=expected.viewport;
       const {base,patch}=data.motion,{layers,owner}=patch,count=(r-x)*(b-y);
       if(data.bitmap.width!==vr-vx||data.bitmap.height!==vb-vy||patch.x!==x||patch.y!==y||
          patch.width!==r-x||patch.height!==b-y||layers.length!==expected.layers.length)throw Error('Frame geometry');
       if(vr-vx>1){
        ctx.drawImage(data.bitmap,vr-vx-1,vb-vy-1,1,1,0,0,1,1);
        if(String(ctx.getImageData(0,0,1,1).data)!==seed()+',71,109,255')throw Error('Bitmap edge pixel');
       }
       if(!(owner instanceof Uint16Array)||owner.length!==count||!(base instanceof Uint8ClampedArray)||
           base.length!==4*count||owner.buffer===base.buffer||owner.byteOffset||base.byteOffset||
           owner.byteLength!==owner.buffer.byteLength||base.byteLength!==base.buffer.byteLength)throw Error('Owner/base layout');
       const stamp=seed(),buffers=new Set([owner.buffer,base.buffer]);
       for(let p=0;p<count;p++){
        if(owner[p]!==((17*p+stamp)&65535))throw Error('Owner mismatch at '+p);
        for(let c=0;c<4;c++)if(base[4*p+c]!==((13*p+41*c+stamp)&255))throw Error('Base mismatch at '+p);
       }
       for(let k=0;k<expected.layers.length;k++){
        const [[left,top,right,bottom],z,dx,dy]=expected.layers[k],l=layers[k];
        if(l.z!==z||l.dx!==dx||l.dy!==dy||l.left!==left-x||l.top!==top-y||
           l.width!==right-left||l.height!==bottom-top||l.moving!==true)throw Error('Layer geometry/order at '+k);
        const {mask,color,under}=l,n=(right-left)*(bottom-top),salt=stamp+31*z+7*k;
        if(!(mask instanceof Uint8Array)||!(color instanceof Uint8Array)||!(under instanceof Uint8Array)||
           mask.length!==n||under.length!==3*n||color.length!==3*n||(mask.buffer===color.buffer)!==joined()||
           under.byteOffset!==0||under.buffer.byteLength!==3*n||color.byteOffset!==0||
           (joined()?(mask.byteOffset!==3*n||mask.buffer.byteLength!==4*n):
            (mask.byteOffset!==0||mask.buffer.byteLength!==n||color.buffer.byteLength!==3*n)))throw Error('Plane layout at '+k);
        for(const view of joined()?[mask,under]:[mask,color,under]){
         if(buffers.has(view.buffer))throw Error('Unexpected backing alias at '+k);
         buffers.add(view.buffer);
        }
        for(let i=0;i<n;i++){
         const active=Number((i+salt)%3!==0);
         if(mask[i]!==active)throw Error('Mask mismatch at '+k+'/'+i);
         for(let c=0;c<3;c++){
          const j=3*i+c,old=(salt+19*j)&255;
          if(under[j]!==old||color[j]!==((active&&c===i%3)?255-old:old))throw Error('BGR mismatch at '+k+'/'+j);
         }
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
