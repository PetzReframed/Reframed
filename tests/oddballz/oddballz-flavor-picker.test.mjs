import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {pointOddballzFlavorPicker,drawOddballzFlavorPicker} from '../../web/oddballz/flavor-picker.js';
import {createOddballzSurface} from '../../web/oddballz/playpen.js';

function setup(){
 const stage={width:240,height:240},shelf=createOddballzSprite(1),picker=createOddballzSprite(32),sounds=[];
 const rect=(left,top,right,bottom)=>({left,top,right,bottom});
 function frame(name,r,ink){
  const width=r.right-r.left,height=r.bottom-r.top,stride=(width+3)&~3;
  return{name,...r,width,height,stride,pixels:new Uint8Array(height*stride).fill(ink)};
 }
 const frames=[frame('BaseA',rect(154,68,247,253),3),frame('View_Button0B',rect(154,68,246,90),4),
  frame('View_Button1B',rect(154,230,243,250),5)];
 for(let i=0;i<6;i++)frames.push(frame('View_View'+i+'A',rect(158,92+i*23,242,112+i*23),253));
 picker.player={strip:{named:name=>frames.find(f=>f.name===name)}};
 Object.assign(picker,{field7f7b:0,field7f77:0,holder:shelf,shown:0,sound:{requestDefaults:{},admit:r=>sounds.push(r.id)}});
 setOddballzSpriteRect(picker,rect(25,150,45,170),stage);
 const pixels=new Uint8Array(128*64);
 for(let y=0;y<64;y++)pixels.fill(y,y*128,(y+1)*128);
 const w={stage,shelf,held:0,retail:true,cat:{},shell:createOddballzShell(stage),
  scene:{colours:{index:n=>n,patterns:[{width:128,height:64,stride:128,pixels}]}},
  resolveSprite:id=>id===1?shelf:null};
 function point(x,y,left){
  w.shell.left[1]=w.shell.left[0];w.shell.left[0]=left;w.shell.x[0]=x;w.shell.y[0]=y;
  pointOddballzFlavorPicker(picker,w);
 }
 return {w,picker,sounds,point};
}
test('VIEW opens from the shelf point, retains the stage claim, and commits a swatch only on a mature release',()=>{
 const {w,picker,sounds,point}=setup();point(29,155,1);
 assert.deepEqual(picker.rect,{left:45,top:13,right:138,bottom:198});
 assert.deepEqual([w.held,picker.held,picker.field7f79,picker.z],[1,0,1,10000]);assert.equal(picker.holder,null);
 assert.deepEqual([...picker.selectors],[2,3,4,5,6,7]);
 const r=picker.swatches[1];point(r.right,r.bottom,0);
 assert.equal(picker.field7f7b,1);assert.equal(w.shell.field404,7);
 point(r.right,r.bottom,1);point(r.right,r.bottom,0);
 assert.equal(w.shell.field404,3);assert.equal(w.held,0);assert.equal(picker.holder,w.shelf);assert.equal(picker.shown,0);
 assert.deepEqual(sounds,[97,97]);
});
test('VIEW arrows scroll immediately, repeat after eight held updates and cancel on leaving both bounds',()=>{
 const {w,picker,point,sounds}=setup();point(29,155,1);point(29,155,0);
 const r=picker.arrows[0];point(r.left,r.top,1);assert.deepEqual([...picker.selectors],[1,2,3,4,5,6]);
 for(let i=0;i<7;i++)point(r.left,r.top,1);assert.equal(picker.selectors[0],1);
 point(r.left,r.top,1);assert.deepEqual([...picker.selectors],[0,1,2,3,4,5]);
 point(220,0,1);assert.equal(picker.field7f7b,0);assert.equal(w.shell.field404,7);assert.deepEqual(sounds,[97,97]);
});
test('VIEW draws clipped opaque pattern pixels and ten indexed shades over the base in native order',()=>{
 const {w,picker,point}=setup();w.shell.field404=0;point(29,155,1);
 const surface=createOddballzSurface(108,180);drawOddballzFlavorPicker(picker,w,surface,253);
 const at=(x,y)=>surface.pixels[y*surface.width+x];
 const p=picker.swatches[4],solid=picker.swatches[5];
 assert.equal(picker.selectors[4],16);assert.equal(at(p.left,p.top),63);assert.equal(at(p.left,p.top+1),62);
 assert.equal(at(p.left,p.bottom),3,'unscaled opaque texture copy ends before bottom');
 assert.equal(at(solid.left,solid.top),10);assert.equal(at(solid.left+12,solid.top),10);
 assert.equal(at(solid.left+13,solid.top),11);assert.equal(at(solid.left,solid.bottom),10);
});
