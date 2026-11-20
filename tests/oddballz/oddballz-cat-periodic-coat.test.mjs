import test from 'node:test';
import assert from 'node:assert/strict';
import {scanOddballzPeriodicCoat} from '../../web/oddballz/cat-periodic-coat.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';

function fixture(interval=2){
 const cat=createOddballzCat(),model=emptyOddballzLnzModel(),heard=[];
 const w={cat,shell:{field3f4:8,field400:10},retail:true,debugWord:0};
 Object.assign(cat,{being:{model},field9199:interval,field920f:interval*14,field920d:-1,field9225:9});
 cat.gs.state=5;model.colours.fill(12);
 model.irises=[1,2];model.eyes=[3,4];Object.assign(model.keyBalls,{nostril1:5,nostril2:6,nose:7});
 cat.sound={requestDefaults:{field3a:2,field3c:-4,field40:95,field44:77},admit(request,shell){
  assert.equal(shell,w.shell);assert.equal(cat.events[0],-1);heard.push({...request});
 }};
 return {cat,model,w,heard};
}

test('periodic coat scan skips the seven live face features and omitted balls, then plays cue 24 before event 160',()=>{
 const {w,cat,model,heard}=fixture();
 model.omitted[0]=1;model.colours.fill(94,0,8);model.colours[67]=95;
 assert.equal(scanOddballzPeriodicCoat(w),false);assert.equal(cat.field9199,2);
 assert.deepEqual(heard,[]);assert.equal(cat.events[0],-1);
 // +410d is the model omission table. +43c9 is the separate drawing table.
 model.colours[8]=99;model.colours[9]=90;model.drawOmitted[8]=1;
 assert.equal(scanOddballzPeriodicCoat(w),true);
 assert.deepEqual(heard,[{loop:2,pan:-4,pitch:95,volume:77,filenameFlag:0,id:24}]);
 assert.deepEqual([...cat.events.slice(0,2)],[160,-1]);assert.equal(cat.field9199,3);
});

test('periodic coat gates run in order, with the 129 startup interval bypassing even the countdown',()=>{
 const cat={field9199:129,get field920f(){assert.fail('disabled interval read countdown');}};
 assert.equal(scanOddballzPeriodicCoat({cat}),false);
 const {w,cat:active,model}=fixture();
 model.colours[8]=90;
 for(const [key,value] of [['field920f',27],['debugWord',1],['retail',false],['field920d',0],['state',6],['state',4]]){
  const owner=key==='state'?active.gs:key==='debugWord'||key==='retail'?w:active,prior=owner[key];
  owner[key]=value;assert.equal(scanOddballzPeriodicCoat(w),false);owner[key]=prior;
 }
 assert.equal(active.field9199,2);assert.equal(active.events[0],-1);
});

test('periodic coat divides signed colours before checking omission and preserves failure prefixes',()=>{
 const {w,cat,model}=fixture(8);cat.field920f=-112;cat.field9225=-1;
 model.omitted[0]=1;w.shell.field400=0;
 assert.throws(()=>scanOddballzPeriodicCoat(w),/divide/);
 w.shell.field400=10;model.colours[66]=-19;
 cat.sound.admit=()=>{assert.equal(cat.soundRequest.id,24);throw Error('device read failed');};
 assert.throws(()=>scanOddballzPeriodicCoat(w),/device read failed/);
 assert.equal(cat.events[0],-1);assert.equal(cat.field9199,8);
 cat.sound.admit=()=>{cat.field9199=128;};
 assert.equal(scanOddballzPeriodicCoat(w),true);assert.equal(cat.field9199,256);
});
