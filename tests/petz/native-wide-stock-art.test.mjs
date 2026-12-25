import test from 'node:test';
import assert from 'node:assert/strict';
import {fillWideRoomPixels} from '../../web/petz/native-wide-room.js';
import {wideRoomOffered} from '../../web/petz/wide-room-art.js';

test('every stock room lighting state displays the whole painting across former center boundaries',()=>{
 const keys=[
  ...['adoptioncenter','asiantemple','backyard','beach','familyroom','salon','southseas'].flatMap(base=>['','n','r'].map(suffix=>base+suffix)),
  ...['arabia','circus','kitchen','snowscene','wildwest'].flatMap(base=>[base,base+'n']),
  'hauntedmansion','fantasycastle',
 ];
 assert.equal(keys.length,33);
 const width=1920,height=1080,stride=width*3,centerStride=1024*3;
 const center=new Uint8Array(centerStride*768).fill(71),before=center.slice();
 const art=new Uint8Array(width*height*4).fill(173),out=new Uint8Array(stride*height);
 const points=[[0,0],[447,300],[448,300],[1471,300],[1472,300],[447,767],[448,767],
  [1471,767],[1472,767],[448,768],[1471,768],[960,500],[0,1079],[1919,1079]];
 points.forEach(([x,y],i)=>art.set([i+1,i+31,i+61,255],(y*width+x)*4));
 for(const key of keys){
  assert.equal(wideRoomOffered(key),true,key);
  fillWideRoomPixels(out,stride,center,centerStride,art,key);
  for(const [i,[x,y]]of points.entries())assert.deepEqual([...out.subarray((height-1-y)*stride+x*3,(height-1-y)*stride+x*3+3)],[i+61,i+31,i+1],key+' at '+x+','+y);
 }
 assert.deepEqual(center,before,'Classic keeps the original bitmap');
 for(const key of ['unknown','kitchenr','hauntedmansionn','fantasycastler'])assert.equal(wideRoomOffered(key),false,key);
});
