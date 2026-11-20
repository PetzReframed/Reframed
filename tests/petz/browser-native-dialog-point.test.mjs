import test from 'node:test';
import assert from 'node:assert/strict';
import {browserNativeDialogPoint} from '../../web/petz/browser-intro-dialog-platform.js';
const node=(scale=1)=>({offsetWidth:204,offsetHeight:104,getBoundingClientRect:()=>({left:30,top:50,width:204*scale,height:104*scale})});
test('scaled native list coordinates subtract the two-pixel border in logical pixels',()=>{
 for(const scale of [1,.5,.365234375,1.25]){
  const point=browserNativeDialogPoint(node(scale),{clientX:30+52*scale,clientY:50+38*scale},2);
  assert.deepEqual(point,{x:50,y:36,lp:(36<<16)|50});assert.equal(Math.floor(point.y/12),3);
 }
});
test('slider release keeps native local coordinates outside the captured control',()=>{
 for(const scale of [.5,1]){
  assert.deepEqual(browserNativeDialogPoint(node(scale),{clientX:30-10*scale,clientY:50+120*scale}),{x:-10,y:120,lp:(120<<16)|65526});
  const point=browserNativeDialogPoint(node(scale),{clientX:30+100*scale,clientY:50+20*scale});assert.equal(point.x,100);assert.equal(point.y,20);
 }
});
test('unscaled dialog client release and zero-size fallback preserve integer truncation',()=>{
 assert.deepEqual(browserNativeDialogPoint(node(),{clientX:35.9,clientY:55.9}),{x:5,y:5,lp:(5<<16)|5});
 const hidden={offsetWidth:0,offsetHeight:0,getBoundingClientRect:()=>({left:10,top:20,width:0,height:0})};assert.deepEqual(browserNativeDialogPoint(hidden,{clientX:12,clientY:23}),{x:2,y:3,lp:(3<<16)|2});
});
