import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzShelfPopup,requestOddballzShelfPopup,tickOddballzShelfPopup} from '../../web/oddballz/shelf-popup.js';
import {drawOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzSurface} from '../../web/oddballz/playpen.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';

const box=(x,y)=>({left:x,top:y,right:x+14,bottom:y+14});
function fixture(){
 const stage={width:200,height:120},shell=createOddballzShell(stage);
 const shelf={type:1,rect:{left:0,top:0,right:200,bottom:20},field7f73:1,field7f77:1,field8259:0,contents:{
  slots:Array.from({length:25},(_,i)=>box(200+i*20,30)),
  buttons:Array.from({length:13},(_,i)=>box(i*20,10)),funnel:box(160,50)}};
 const limbo={type:4},resolveSprite=id=>id===1?shelf:limbo;
 const strings=new Map([[9300,'Transformer'],[9311,'Collect This Egg'],[9406,'Take Picture'],[9409,'Maximize Toy Module']]);
 const textPlatform={measurePopupText:text=>({width:text.length*5,height:10}),systemColorIndex:n=>n,
  drawText(surface,text,r,{foreground}){surface.pixels[r.top*surface.width+r.left]=foreground;}};
 const scene={textPlatform,colours:{index:()=>0},shelf:{named:()=>({height:20})}};
 const soundContext={shared:createOddballzSoundSharedState(),readTicks:()=>0,play:()=>1,onOverflow:()=>{}};
 const popup=createOddballzShelfPopup(strings,{defaultSounds:null},{resolveSprite,soundContext}),w={shelfPopup:popup,list:[popup],resolveSprite,
  stage,scene,shell,shelf,retail:true,place:{x:0,y:0},crate:{tray:1,eggs:[{tray:1,slot:1,name:'Honker'}]}};
 const move=(x,y)=>{shell.x[0]=x;shell.y[0]=y;};
 return {w,popup,shell,shelf,move,request:()=>requestOddballzShelfPopup(w)};
}

test('Shelf Popup Help waits fourteen equal samples, respects a held owner and names the selected tray',()=>{
 const {popup,shell,shelf,w,move,request}=fixture();
 move(86,16);shell.x[1]=86;shell.y[1]=16;
 for(let i=0;i<13;i++)request();
 assert.equal(popup.pending,0);request();assert.equal(popup.text,'Take Picture');
 popup.pending=0;shell.left[0]=1;request();assert.deepEqual([shelf.field8259,popup.pending],[0,0]);
 shell.field440=0;shell.right[0]=1;
 const toy={type:16,field5b:1,held:1};w.list.push(toy);
 request();assert.equal(popup.pending,0);
 toy.held=0;
 move(202,32);request();assert.equal(popup.text,'Transformer');
 move(200+13*20,30);request();assert.equal(popup.text,'Honker');
 w.crate.tray=2;request();assert.equal(popup.text,'Collect This Egg');
 shelf.field7f73=0;move(125,15);request();assert.equal(popup.text,'Maximize Toy Module');
});

test('Shelf Popup Help redraw restores pixels after a new label and after leaving the Shelf',()=>{
 const {w,popup,shell,move,request}=fixture(),{width,height}=w.stage;
 const background=createOddballzSurface(width,height),surface=createOddballzSurface(width,height);
 background.pixels.fill(21);
 const frame=()=>{request();tickOddballzShelfPopup(w);drawOddballzWorld(w,background,surface);};
 const at=(x,y)=>surface.pixels[y*width+x];
 shell.right[0]=1;move(86,16);frame();
 const {left,top}=popup.rect;
 assert.deepEqual([at(left,top),at(left+1,top+1),at(left+3,top+3)],[19,15,16]);
 w.shelf.field7f73=0;move(130,15);frame();
 assert.deepEqual([popup.text,at(left,top),at(popup.rect.left,popup.rect.top)],['Maximize Toy Module',21,19]);
 shell.right[0]=0;move(10,80);frame();
 assert.equal(popup.shown,0);assert.deepEqual(surface.pixels,background.pixels);
});
