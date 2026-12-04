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
