import test from 'node:test';
import assert from 'node:assert/strict';
import {pointOddballzFlavorPicker} from '../../web/oddballz/flavor-picker.js';
import {bindOddballzPlaypenPointer} from '../../web/oddballz/app.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';

// The Flavorizer's open colour list (1150:69b1): six rows of a ring of `count` colours, row 0 holding +7f75.
function openPicker(count=16,first=3){
 const rect=(left,top,right,bottom)=>({left,top,right,bottom});
 const picker={field7f7b:1,field7f79:5,field7f77:0,field7f7d:0,field7f7f:0,field7f73:count,field7f75:first,held:0,
  slotBounds:rect(0,200,40,240),popupBounds:rect(50,50,150,250),arrows:[rect(60,60,140,70),rect(60,230,140,240)],
  swatches:Array.from({length:6},(_,i)=>rect(60,80+i*25,140,100+i*25)),selectors:Int16Array.from({length:6},(_,i)=>(first+i)%count)};
 const w={shell:{x:[100,100],y:[150,150],left:[0,0]},grabWait:0,held:1,flavorWheel:0};
 return{picker,w,rows:()=>[...picker.selectors]};
}

test('the wheel turns the open colour list one row a notch, as its arrows move it, and wraps round the ring',()=>{
 const f=openPicker();
 f.w.flavorWheel=1;pointOddballzFlavorPicker(f.picker,f.w);
 assert.deepEqual(f.rows(),[4,5,6,7,8,9]);assert.equal(f.picker.field7f75,4);assert.equal(f.w.flavorWheel,0,'the notches are used once');
 f.w.flavorWheel=-2;pointOddballzFlavorPicker(f.picker,f.w);
 assert.deepEqual(f.rows(),[2,3,4,5,6,7]);
 f.w.flavorWheel=-3;pointOddballzFlavorPicker(f.picker,f.w);
 assert.deepEqual(f.rows(),[15,0,1,2,3,4],'up past the first colour comes round to the last');
 // The held-arrow tick count is the arrows' own: the wheel leaves it alone.
 assert.equal(f.picker.field7f77,0);
});

test('without a wheel notch the list stays, and a wild count of notches turns at most once round',()=>{
 const f=openPicker(16,3),before=f.rows();
 pointOddballzFlavorPicker(f.picker,f.w);assert.deepEqual(f.rows(),before);
 f.w.flavorWheel=1000;pointOddballzFlavorPicker(f.picker,f.w);assert.deepEqual(f.rows(),before,'sixteen rows of sixteen come back to the start');
});

// The page's own listener (app.js): a wheel event over the playpen counts a notch for the next update while the list
// is open, and nothing while it is shut.
test('a wheel turn over the playpen counts notches only while the colour list is open',()=>{
 const f=openPicker(),world=Object.assign(f.w,{flavorPicker:f.picker,stage:{width:640,height:480}});
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:640,height:480})});
 bindOddballzPlaypenPointer({canvas,doc:new EventTarget(),playpen:{pointer:createOddballzPointer(),world}});
 const wheel=deltaY=>canvas.dispatchEvent(Object.assign(new Event('wheel',{cancelable:true}),{deltaY,clientX:100,clientY:150}));
 wheel(120);wheel(3);wheel(-100);assert.equal(world.flavorWheel,1);
 pointOddballzFlavorPicker(f.picker,world);assert.deepEqual(f.rows(),[4,5,6,7,8,9]);
 f.picker.field7f7b=0;wheel(120);assert.equal(world.flavorWheel,0,'a shut list counts nothing');
});

test('the open Flavorizer takes a wheel turn over its scaled palette while the rest of the canvas can scroll',()=>{
 const f=openPicker(),world=Object.assign(f.w,{flavorPicker:f.picker,stage:{width:640,height:480}});
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:20,top:30,width:320,height:240})});
 const pointer=createOddballzPointer();
 bindOddballzPlaypenPointer({canvas,doc:new EventTarget(),playpen:{pointer,world}});
 function wheel(clientX,clientY,ctrlKey=false){
  const e=Object.assign(new Event('wheel',{cancelable:true}),{deltaY:120,clientX,clientY,ctrlKey});
  canvas.dispatchEvent(e);return e.defaultPrevented;
 }
 assert.equal(wheel(220,105),false);assert.equal(world.flavorWheel,0);
 assert.equal(wheel(70,105,true),false);assert.equal(world.flavorWheel,0);
 assert.equal(wheel(70,105),true);assert.deepEqual([pointer.x,pointer.y,world.flavorWheel],[100,150,1]);
 pointOddballzFlavorPicker(f.picker,world);assert.deepEqual(f.rows(),[4,5,6,7,8,9]);
 f.picker.field7f7b=0;assert.equal(wheel(70,105),false);assert.equal(world.flavorWheel,0);
});
