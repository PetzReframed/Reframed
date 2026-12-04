// Drive one logical shelf movement per animation callback. Both zoom lanes
// get the same input, update count and indexed stage. The page's real timer
// can deliver multiple updates per callback; this component probe fixes it at one.
export async function movingCrate({api,scene,canvas,width,height,nextFrame,subtle=globalThis.crypto.subtle}){
 const layout=api.oddballzStageLayout(width,height),{stage}=layout;
 const game=api.createOddballzPlaypen(scene,stage,{retainTrace:false,readLocalTime:()=>new Date(2026,10,2,12)});
 const surface=api.createOddballzSurface(stage.width,stage.height);
 canvas.width=stage.width;canvas.height=stage.height;
 canvas.style.width=layout.css.width+'px';canvas.style.height=layout.css.height+'px';
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(stage.width,stage.height);
 const words=new Uint32Array(image.data.buffer,image.data.byteOffset,surface.pixels.length);
 const palette=api.oddballzPackedPalette(scene.shown??scene.rgb);
 game.draw(surface);
 const shown=surface.pixels.slice();
 for(let i=0;i<shown.length;i++)words[i]=palette[shown[i]];
 ctx.putImageData(image,0,0);
 const grip={x:game.shelf.x+3,y:game.shelf.y+2};
 game.pointer.moveTo(grip.x,grip.y);game.update();game.draw(surface);
 game.pointer.leftDown();game.update();game.draw(surface);
 if(game.world.shelf.held!==1)throw Error('The authored shelf grip did not claim the press.');
 const frames=[];
 let previousFrame,previousUploadEnd;
 for(let i=0;i<30;i++){
  await nextFrame();
  const frameStart=performance.now();
  const rAFIntervalMs=frameStart-previousFrame,afterUploadToRAFMs=frameStart-previousUploadEnd;
  previousFrame=frameStart;
  game.pointer.moveTo(grip.x-3*(i+1),grip.y);
  game.update();
  const start=performance.now();game.draw(surface);const drawn=performance.now();
  const box=api.updateOddballzShownPicture(surface.pixels,shown,words,palette,stage.width,stage.height);
  const diffed=performance.now();
  if(!box)throw Error('The moving shelf produced no dirty rectangle.');
  const [left,top,right,bottom]=box;
  ctx.putImageData(image,0,0,left,top,right-left,bottom-top);
  previousUploadEnd=performance.now();
  if(i>=6)frames.push({shelf:[game.shelf.x,game.shelf.y],box,indexedDrawMs:drawn-start,
   diffMs:diffed-drawn,uploadMs:previousUploadEnd-diffed,rAFIntervalMs,afterUploadToRAFMs});
 }
 // Readback and verification happen after the final measured callback and outside every timer.
 await nextFrame();
 const pixels=ctx.getImageData(0,0,stage.width,stage.height).data;
 const visible=new Uint32Array(pixels.buffer,pixels.byteOffset,words.length);
 for(let i=0;i<visible.length;i++)if(visible[i]!==palette[surface.pixels[i]])throw Error('Unexpected canvas pixel '+i);
 const digest=await subtle.digest('SHA-256',pixels);
 return {stage,zoom:layout.zoom,css:layout.css,frames,
  pixelHash:Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')};
}
