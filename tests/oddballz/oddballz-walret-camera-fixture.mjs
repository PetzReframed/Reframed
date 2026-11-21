import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadBrowserPictureJxl,browserPictureJxlPhotoTurns,browserPictureJxlPixels} from '../../web/shared/browser-picture-jxl.js';
import {bindOddballzCameraCommand,bindOddballzCameraKey} from '../../web/oddballz/app.js';
import {bindOddballzPhotoPreview} from '../../web/oddballz/photo-page.js';
import {oddballzColourLookup,readOddballzPalette} from '../../web/oddballz/art.js';
import {readOddballzTexture} from '../../web/oddballz/texture.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';

export async function exerciseStockCamera(hatch,code='WA',input='shelf'){
 const pictures=await openStockOddballzPictures();
 const rgb=readOddballzPalette(readFileSync(new URL('../../resources/oddballz/common/base/text/PAL.out',import.meta.url)));
 const colours=oddballzColourLookup(rgb),textures=new Map();
 const {w,pointer,step}=await hatch(1,false,null,scene=>{
  scene.rgb=rgb;scene.colours=colours;scene.drawing.index=colours.index;
  const entry=scene.creatures.get(code);
  entry.textures=slot=>{
   const path=entry.model.textureList[slot].name.slice(1).replaceAll('\\','/').toLowerCase();
   const original=pictures.texturePaths.find(p=>p.toLowerCase()===path);
   assert.ok(original,'original camera texture '+path);
   if(!textures.has(original))textures.set(original,readOddballzTexture(pictures.bitmap(original),rgb,colours));
   return textures.get(original);
  };
 });
 assert.equal(w.cat.inEgg,0);assert.notEqual(w.cat.sm.state,0x54);
 const nodes=new Map();let image=null,saved=null;
 for(const id of ['dialog','preview','message','reshoot','help']){
  const listeners=new Map();
  nodes.set('odd-photo-'+id,{addEventListener:(type,fn)=>listeners.set(type,fn),click:()=>listeners.get('click')(),
   focus(){},show(){this.open=true;},close(){this.open=false;}});
 }
 const doc=Object.assign(new EventTarget(),{getElementById:id=>nodes.get(id),querySelector:()=>null}),canvas=nodes.get('odd-photo-preview');
 canvas.getContext=()=>({createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
  putImageData:value=>{image=value;}});
 w.scene.showCameraNotice=assert.fail;
 const win={};
 const gallery={async save(png){
  await loadBrowserPictureJxl({encoder:true});
  const result=await browserPictureJxlPhotoTurns(png);
  assert.ok(result.jxl,result.reason);saved=result.jxl;return {name:'oddz0.jxl',file:saved};
 }};
 // Every photo is kept as it is taken: the camera's own promise ends when the album has it.
 let shot=null;
 const text=key=>key,keep=bindOddballzPhotoPreview(doc,win,w,text,()=>{},{gallery}),take=()=>(shot=keep());
 const dispatch=bindOddballzCameraCommand(w,win,text,take);
 if(input==='space'){
  const stage=new EventTarget();doc.body=doc;
  const consume=bindOddballzCameraKey(doc,stage,w,take);
  const space=Object.assign(new Event('keydown',{cancelable:true}),{key:' '});
  doc.dispatchEvent(space);assert.ok(space.defaultPrevented);assert.equal(image,null);
  consume();assert.equal(w.shell.field4,0);
 }else{
  const button=w.shelf.contents.buttons[4];
  pointer.moveTo((button.left+button.right)>>1,(button.top+button.bottom)>>1);step();
  pointer.leftDown();step();assert.equal(w.shelf.pressedButton,4);
  pointer.leftUp();step();assert.equal(w.shell.field4,7);
  dispatch();assert.equal(w.shell.field4,0);
 }
 assert.equal(nodes.get('odd-photo-dialog').open,true);
 assert.ok(image.width>1&&image.height>1);assert.deepEqual([canvas.width,canvas.height],[image.width,image.height]);
 assert.equal(saved,null);await shot;
 assert.ok(saved,'the photo is in the album without a Save button');assert.equal(nodes.get('odd-photo-message').textContent,'photo.kept');
 const decoded=browserPictureJxlPixels(saved);
 assert.deepEqual([decoded.width,decoded.height],[image.width,image.height]);
 const distinct=new Set();
 for(let i=0;i<image.data.length;i+=4){
  const red=image.data[i]-decoded.rgba[i];
  assert.ok(red===0||red===1,'Petz photo decoder red at '+i);
  for(let c=1;c<=3;c++)assert.equal(decoded.rgba[i+c],image.data[i+c]);
  distinct.add((image.data[i]<<16)|(image.data[i+1]<<8)|image.data[i+2]);
 }
 const base=colours.index(245)*3;
 assert.ok(distinct.has((rgb[base]<<16)|(rgb[base+1]<<8)|rgb[base+2])&&distinct.size>2,code+' draws visible ink on the photo background');
 const tick=w.updates,trace=w.cat.being.sprite.trace=[];step();assert.equal(w.updates,tick+1);assert.equal(w.cat.shown,1);
 return {w,step,trace};
}
