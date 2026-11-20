// Called only after actual canvas composition, before the presentation task returns.
// Reads pixels and DOM placement; never changes a native owner or presentation record.
globalThis.__caseMotion=[];
globalThis.__caseMotionObserve=(canvas,m,phase)=>{
 globalThis.__caseLastCanvas=canvas;
 const cfg=globalThis.__caseMotionConfig;if(!cfg||__caseMotion.length>=1200)return;
 const o=m.overlays?.filter(x=>x.element?.dataset?.caseSearch==='true').at(-1);
 if(!o||o.hidden)return;
 const root=o.element;
 const result={fps:cfg.fps,leg:cfg.leg,frame:m.frame,phase,x:o.x,y:o.y,dx:o.dx??0,dy:o.dy??0,left:parseFloat(root.style.left),top:parseFloat(root.style.top),};
 const template=globalThis.__casePanelTemplate;
 if(template){
  const x=o.x+Math.round((o.dx??0)*(1-phase))+template.ox,y=o.y+Math.round((o.dy??0)*(1-phase))+template.oy,w=template.width,h=template.height;
  // The native camera cell (+3c94) has a separate interactive DOM zone.
  // Its offset is taken from the settled Case's button rectangle, independently of that zone.
  const camera=root.parentElement.querySelector('[data-camera-options=true]'),zone=camera?.querySelector('[data-camera-zone=true]');
  const [cx,cy,cw,ch]=template.camera;
  result.camera={shown:Boolean(zone&&zone.getClientRects().length&&!camera.hidden),
   expected:[x+cx,y+cy,cw,ch],actual:zone?[parseFloat(camera.style.left),parseFloat(camera.style.top),parseFloat(zone.style.width),parseFloat(zone.style.height)]:null};
  const actual=canvas.getContext('2d').getImageData(x,y,w,h).data;
  let mismatch=0;const first=[];
  for(let i=0;i<actual.length;i+=4){let different=false;for(let c=0;c<4;c++)if(actual[i+c]!==template.pixels[i+c])different=true;
   if(different){mismatch++;if(first.length<12){const mx=(i/4)%w,my=Math.floor(i/4/w);first.push({x:mx,y:my,expected:template.pixels.slice(i,i+4),actual:Array.from(actual.slice(i,i+4)),});}}
  }
  result.panel={x,y,width:w,height:h,compared:actual.length/4,mismatch,first};
  if(mismatch&&!globalThis.__caseFirstMismatch){
   const crop=document.createElement('canvas');crop.width=w;crop.height=h;crop.getContext('2d').drawImage(canvas,x,y,w,h,0,0,w,h);
   globalThis.__caseFirstMismatch={frame:m.frame,phase,fps:cfg.fps,leg:cfg.leg,whole:canvas.toDataURL('image/png'),crop:crop.toDataURL('image/png')};crop.width=crop.height=0;
  }
 }
 __caseMotion.push(result);
};

// At20FPS compare every native source pixel with the actual presented canvas.
// Test-owned scratch is page-only and is released after each sample.
globalThis.__caseNative20=[];
globalThis.__caseNativeFrameObserve=(visible,source)=>{
 globalThis.__caseLastCanvas=visible;
 if(globalThis.__caseMotionConfig?.fps!==20||__caseNative20.length>=240)return;
 const c=document.createElement('canvas');c.width=source.width;c.height=source.height;
 const x=c.getContext('2d');x.drawImage(source,0,0);
 const a=x.getImageData(0,0,c.width,c.height).data,b=visible.getContext('2d').getImageData(0,0,c.width,c.height).data;
 let mismatch=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])mismatch++;
 __caseNative20.push({leg:__caseMotionConfig.leg,width:c.width,height:c.height,bytes:a.length,mismatch});c.width=c.height=0;
};
