import test from 'node:test';
import assert from 'node:assert/strict';
import {createWideFixtureLighting} from '../../web/petz/native-wide-yard-lighting.js';

test('restored yard animation keeps the lit fence, moving leaves, origin and skipped pixels',()=>{
 const dayStride=12,litStride=452*3;
 const day=new Uint8Array(dayStride*768),lit=new Uint8Array(litStride*1080);
 // One leaf and one fence pixel trade places in the animation. The neighbouring
 // fence pixel has different lighting, and a transparent run ends the frame.
 day.set([20,80,10, 150,150,150, 150,150,150],767*dayStride);
 lit.set([10,40,5, 80,70,120, 78,68,118],1079*litStride+448*3);
 const palette=new Uint8Array(1024);
 palette.set([20,80,10],4);palette.set([150,150,150],8);
 const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
 d.setUint16(8,1,true);d.setUint16(10,4,true);d.setUint32(20,1,true);
 const source=Uint8Array.of(9,0,0,0,3,2,1,2,129);
 const sprite={field14:0,field1c:1,field18:descriptor,field8:source};
 const film={fieldc:1,field148:{field84:[sprite],field88:1}};
 const shade=createWideFixtureLighting(day,dayStride,lit,litStride,palette);
 const result=shade(film,0),frame=result.field148.field84[0];
 assert.deepEqual([...frame.field8],[15,0,0,0,3,79,69,119,10,40,5,78,68,118,129]);
 assert.equal(new DataView(frame.field18.buffer).getUint32(20,true),2);
 assert.equal(d.getUint32(20,true),1);
 assert.equal(shade(film,0),result);
 assert.equal(shade(film,1),film);
});

test('complete Adoption Center keeps stationary door surround pixels exact while moving pixels remain visible',()=>{
 const dayStride=6,litStride=450*3,day=new Uint8Array(dayStride*768),lit=new Uint8Array(litStride*1080);
 day.set([22,82,12,150,150,150],767*dayStride);
 lit.set([10,40,5,30,60,15],1079*litStride+448*3);
 const palette=new Uint8Array(1024);
 palette.set([20,80,10],4);palette.set([150,150,150],8);
 const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
 d.setUint16(8,1,true);d.setUint16(10,2,true);d.setUint32(20,1,true);
 const source=Uint8Array.of(7,0,0,0,2,1,1);
 const entry={field14:0,field1c:1,field18:descriptor,field8:source};
 const film={fieldc:1,field148:{field84:[entry],field88:1}};
 const shade=createWideFixtureLighting(day,dayStride,lit,litStride,palette,true);
 const frame=shade(film,0).field148.field84[0].field8;
 assert.deepEqual([...frame.slice(5,8)],[10,40,5]);
 assert.notDeepEqual([...frame.slice(8,11)],[30,60,15]);
 assert.deepEqual([...source.slice(-2)],[1,1]);
 assert.equal(shade(film,0),shade(film,0));
});

test('door and lock use the same wood color even when the lock is over the open doorway',()=>{
 const dayStride=6,litStride=450*3,day=new Uint8Array(dayStride*768),lit=new Uint8Array(litStride*1080);
 day.set([20,80,10,150,150,150],767*dayStride);
 lit.set([10,40,5,80,70,120],1079*litStride+448*3);
 const palette=new Uint8Array(1024);palette.set([20,80,10],4);
 function entry(index,x,width){
  const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
  d.setInt16(0,x,true);d.setUint16(8,1,true);d.setUint16(10,width,true);d.setUint32(20,1,true);
  return {field14:index,field1c:1,field18:descriptor,field8:Uint8Array.of(5+width,0,0,0,width,...Array(width).fill(1))};
 }
 const film={fieldc:1,field148:{field84:[entry(0,0,2),entry(1,1,1)],field88:2}};
 const shade=createWideFixtureLighting(day,dayStride,lit,litStride,palette,true);
 // The result must not depend on drawing the door before requesting the lock.
 const lock=shade(film,1).field148.field84[0].field8;
 const door=shade(film,0).field148.field84[0].field8;
 assert.deepEqual([...lock.slice(5,8)],[10,40,5]);
 assert.deepEqual([...lock.slice(5,8)],[...door.slice(8,11)]);
});

test('the twig layer survives moving sky without restoring old leaves in every lighting state',()=>{
 const dayStride=1024*3,litStride=1920*3,x=1010,y=10;
 const sky=[220,180,80],leaf=[20,90,30],day=new Uint8Array(dayStride*768),palette=new Uint8Array(1024);
 palette.set(sky,4);palette.set(leaf,8);
 day.set([...sky,...leaf,...leaf,...sky,...leaf,...sky],(767-y)*dayStride+x*3);
 for(let row=44;row<49;row++)for(let col=992;col<1024;col++)day.set(sky,(767-row)*dayStride+col*3);
 const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
 d.setInt16(0,x,true);d.setInt16(2,y,true);d.setUint16(8,1,true);d.setUint16(10,6,true);d.setUint32(20,1,true);
 const source=Uint8Array.of(11,0,0,0,6,1,1,2,2,1,1),original=source.slice();
 const film={fieldc:1,field148:{field84:[{field14:0,field1c:1,field18:descriptor,field8:source}],field88:1}};
 for(const [name,litSky,litLeaf,branch]of [
  ['day',sky,leaf,[20,60,100]],
  ['night',[20,10,5],[5,30,10],[10,15,25]],
  ['overcast',[110,100,80],[10,60,20],[20,35,55]],
 ]){
  const lit=new Uint8Array(litStride*1080),rgba=new Uint8Array(32*48*4);
  lit.set([...branch,...branch,...litLeaf,...branch,...litLeaf,...litSky],(1079-y)*litStride+(448+x)*3);
  for(const col of [0,1,3])rgba.set([branch[2],branch[1],branch[0],col===0?128:255],(y*32+x+col-992)*4);
  const shade=createWideFixtureLighting(day,dayStride,lit,litStride,palette,false,{x:1440,y:0,width:32,height:48,rgba});
  const result=shade(film,0).field148.field84[0].field8;
  const soft=litSky.map((value,k)=>Math.round((branch[k]*128+value*127)/255));
  assert.deepEqual([...result.slice(5)],[...soft,...branch,...litLeaf,...litLeaf,...litSky,...litSky],name+' preserves coverage, foreground and cleared sky');
  assert.deepEqual(source,original);assert.equal(d.getUint32(20,true),1);
 }
});
