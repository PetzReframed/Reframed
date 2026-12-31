import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {checkBreedAppearance,editBreedAppearance,inspectBreedAppearance} from '../src/editor-breed-appearance.js';

const definition=[
 '[Ballz Info]','23 24 0 1 -1 3 0 -1','53 54 0 1 -1 3 0 -1','',
 '[Texture List]','\\art\\textures\\fur.bmp 0','',
 '[Add Ball]','1 2 3 4 53 -1 0 0 -1 -1 25 0 0 0','',
 '[Paint Ballz]','; randomly chosen marks','#1','1 20 0 0 1 23','#2','0 20 0 0 1 33','##','',
 '[Move]','0 2 1 0 1','#1','0 0 4 0 1','',
 '[Project Ball]','1 0 100',''
].join('\r\n');
const resource='BODY',addBall={parent:2,size:10,color:23};
function edit(options,text=definition){
 const request={resource,...options};
 checkBreedAppearance(request);
 return decodeLnzText(editBreedAppearance(encodeLnzText(text),request,[]));
}

test('common breed rows stay outside both terminated and open variation blocks',()=>{
 assert.deepEqual(inspectBreedAppearance(definition,resource),{
  resource,baseCount:2,total:3,textureCount:1,append:['textures','addBalls','moves','projections','paint']
 });
 const text=edit({addBalls:[addBall],moves:[{ball:0,y:8}],paint:[{ball:3,size:22,color:55,z:-1,texture:0}]});
 const expected=definition.replace('25 0 0 0','25 0 0 0\r\n2 0 0 0 23 -1 0 0 -1 -1 10 0 0 -1 -1')
  .replace('##','##\r\n3 22 0 0 -1 55 -1 0 -1 -1 0 1').replace('0 2 1 0 1','0 2 1 0 1\r\n0 0 8 0 0');
 assert.equal(text,expected);
});

test('alternative attachments never receive assumed IDs and shared moves still work',()=>{
 const text=definition.replace('[Add Ball]','[Add Ball]\r\n#1');
 const report=inspectBreedAppearance(text,resource);
 assert.equal(report.total,null);
 assert.ok(!report.append.includes('addBalls'));
 assert.throws(()=>edit({addBalls:[addBall]},text),/Cannot append/);
 assert.throws(()=>edit({projections:[{anchor:0,target:2,percent:80}]},text),/two distinct balls/);
 assert.ok(edit({moves:[{ball:1,x:2}]},text).includes('1 2 0 0 1'));
 assert.equal(inspectBreedAppearance(text.replace('[Ballz Info]','[Ballz Info]\r\n#1'),resource),null);
});

test('breed additions share parent, pigment, direction and texture validation with saved pets',()=>{
 assert.throws(()=>edit({addBalls:[{...addBall,parent:3}]}),/parent/);
 assert.throws(()=>edit({addBalls:[{...addBall,texture:1}]}),/texture/);
 assert.throws(()=>edit({paint:[{ball:0,size:50,color:23}]}),/nonzero/);
 assert.throws(()=>edit({moves:[{index:0,remove:true}]}),/Invalid/);
 assert.throws(()=>edit({addBalls:[{...addBall,ball:2}]}),/Invalid/);
 assert.throws(()=>edit({addBalls:[{...addBall,x:32767}]}),/offset/);
 assert.throws(()=>edit({projections:[{anchor:0,target:1,percent:80}]},definition+'[Project Ball]\r\n0 1 90\r\n'),/Cannot append/);
});
