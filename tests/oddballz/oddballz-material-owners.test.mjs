//1030:1dd2/7756 material ownership and actual raster/body consumers.
//Only tiny synthetic decoded128x64 inputs; no original assets or execution.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as ballzModule from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {drawOddballzBallzFrame,createOddballzDrawState} from '../../web/oddballz/draw.js';
import {createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {createUnloadedOddballzMode1Body} from '../../web/oddballz/creature.js';
const text=s=>new TextEncoder().encode(s+'\n\0');
const pixels=(offset=0)=>Uint8Array.from({length:8192},(_,i)=>10+(i+offset)%80);
const realize=(f,scene=f.scene)=>ballzModule.realizeOddballzMaterials(f.ballz,f.model,scene);
function fixture(){
 const model=readOddballzLnzModel(text('[256 Ball Color]\n45\n65\n\n[Add Ball]\n0 , 1 , 0 , 0 , 85 , 244 , -1 , 0 , 0 , -1 , 10 , 0 , 2 , 1\n'));
 model.eyes=[-1,-1];model.irises=[-1,-1];model.textures[0]=model.textures[1]=0;
 model.textureList[0]={name:'first.bmp',flag:1};model.textureList[1]={name:'second.bmp',flag:0};
 model.outlineTypes.fill(-1);model.fuzz.fill(0);
 const header={balls:2,sizes:Int16Array.of(10,10)},ballz=ballzModule.createOddballzBallz(header,model),raw=[pixels(),pixels(37)],seen=[];
 const scene={textures(n){seen.push(n);return raw[n];}};
 return{model,header,ballz,raw,seen,scene};
}

test('Ballz constructor owns empty350 material slots/flags and independent paint history',()=>{
 const a=fixture().ballz,b=fixture().ballz;
 assert.ok(Array.isArray(a.materialTextures),'actual texture slot owner');assert.equal(a.materialTextures.length,350);assert.ok(a.materialTextures.every(v=>v===null));
 assert.ok(a.textureFlags instanceof Int16Array);assert.equal(a.textureFlags.length,350);assert.ok(a.textureFlags.every(v=>v===1));
 assert.ok(a.paintFlags instanceof Int16Array);assert.equal(a.paintFlags.length,350);assert.ok(a.paintFlags.every(v=>v===0));
 assert.equal(a.textureOverride,null);assert.equal(a.field0df8,0);assert.equal(a.materialsReady,false);
 assert.ok(a.materialTextures!==b.materialTextures&&a.textureFlags!==b.textureFlags&&a.paintFlags!==b.paintFlags);
});

test('retail Ballz paint file round-trips the eyelid, base colours, flags and captured material names',()=>{
 const f=fixture(),{model,raw,scene}=f;
 model.added.push({...model.added[0],group:0,colour:115,texture:1});
 const ballz=f.ballz=ballzModule.createOddballzBallz(f.header,model);realize(f);
 model.colours.set([75,85,95,105]);model.eyelidColour=43;
 ballz.paintFlags.set([1,-1,7,8]);ballz.textureFlags[1]=0;
 const saved=ballzModule.saveOddballzPaint(ballz,model);
 assert.equal(saved,'43\r\n\r\n75 1\r\n85 -1\r\n105 8\r\n\r\n0 first.bmp 1\r\n1 first.bmp 0\r\n3 second.bmp 0\r\n\r\n');
 assert.deepEqual([ballz.field0df8,ballz.field0dfa],[1,1]);
 assert.equal(ballzModule.saveOddballzPaint(ballz,model),null);
 ballzModule.resetOddballzPaint(ballz,model,scene);
 const old=ballz.materialTextures[0];model.colours[2]=125;ballz.paintFlags[2]=16;
 ballzModule.restoreOddballzPaint(ballz,saved,model,scene);
 assert.deepEqual([model.eyelidColour,...model.colours.slice(0,4)],[43,75,85,125,105]);
 assert.deepEqual(Array.from(ballz.paintFlags.slice(0,4)),[1,-1,16,8]);assert.equal(old.pixels,null);
 assert.equal(ballz.materialTextures[3].pixels,raw[1]);
 assert.equal(ballz.materialTextures[0].pixels,raw[0]);assert.equal(ballz.textureFlags[1],0);
 assert.deepEqual([ballz.field0df8,ballz.field0dfa],[1,0]);
 ballz.field0dfa=1;ballzModule.restoreOddballzPaint(ballz,null,model,scene);
 assert.deepEqual([ballz.field0df8,ballz.field0dfa],[1,0]);
});

test('realization includes hidden added rows and shares immutable pixels through distinct per-ball owners',()=>{
 const f=fixture();realize(f);
 assert.deepEqual(f.seen,[0,0,1]);assert.equal(f.ballz.shown[0],0);
 assert.ok(f.ballz.materialTextures[0]!==f.ballz.materialTextures[1],'same bitmap, distinct native texture owners');
 assert.ok(f.ballz.materialTextures[0].pixels===f.raw[0]&&f.ballz.materialTextures[1].pixels===f.raw[0]&&f.ballz.materialTextures[2].pixels===f.raw[1]);
 assert.deepEqual(Array.from(f.ballz.textureFlags.slice(0,4)),[1,1,0,1]);assert.equal(f.ballz.materialTextures[3],null);assert.equal(f.ballz.materialsReady,true);
});

test('realization retires old owners before flags/new allocation and clamps only base areas after all loads',()=>{
 const f=fixture();realize(f);const old=f.ballz.materialTextures.slice(0,3),override={pixels:f.raw[1]};f.ballz.textureOverride=override;
 f.model.areas.set([-2,256,300]);f.model.textureList[0].flag=0;const seen=[];
 realize(f,{textures(n){const i=seen.length;seen.push(n);assert.equal(f.ballz.textureOverride,null);assert.equal(old[i].pixels,null);
  assert.ok(f.ballz.materialTextures[i]!==old[i]);assert.equal(f.ballz.materialTextures[i].pixels,null);assert.equal(f.ballz.textureFlags[i],0);
  assert.deepEqual(Array.from(f.model.areas.slice(0,3)),[-2,256,300]);return f.raw[n];}});
 assert.deepEqual(seen,[0,0,1]);assert.deepEqual(Array.from(f.model.areas.slice(0,3)),[0,255,300]);assert.ok(override.pixels===f.raw[1],'borrowed override not destroyed');
});

test('removing texture destroys only its owner and leaves its last flag WORD intact',()=>{
 const f=fixture();realize(f);const old=f.ballz.materialTextures[1];f.model.textures[1]=-1;f.ballz.textureFlags[1]=-32768;f.seen.length=0;
 realize(f);assert.equal(old.pixels,null);assert.equal(f.ballz.materialTextures[1],null);assert.equal(f.ballz.textureFlags[1],-32768);assert.deepEqual(f.seen,[0,1]);
});

test('adapter resolver failure propagates unchanged, cleans current wrapper and retains completed prefix/later owners',()=>{
 //A JS decoded-input failure, not an emulation of the native typedXTexture* catch.
 const f=fixture();realize(f);const old=f.ballz.materialTextures.slice(0,3),error=Error('decoded source failed'),seen=[];let failed;
 f.model.areas.set([-2,256]);
 assert.throws(()=>realize(f,{textures(n){const i=seen.length;seen.push(n);if(i===1){failed=f.ballz.materialTextures[i];throw error;}return f.raw[n];}}),e=>e===error);
 assert.deepEqual(seen,[0,0]);assert.ok(f.ballz.materialTextures[0]!==old[0]);assert.ok(f.ballz.materialTextures[0].pixels===f.raw[0]);
 assert.equal(old[0].pixels,null);assert.equal(old[1].pixels,null);assert.equal(failed.pixels,null);assert.equal(f.ballz.materialTextures[1],null);
 assert.ok(f.ballz.materialTextures[2]===old[2]&&old[2].pixels===f.raw[1]);assert.deepEqual(Array.from(f.model.areas.slice(0,2)),[-2,256]);
});

test('flag-read failure occurs after old-owner retirement and before a replacement or later slot mutation',()=>{
 const f=fixture();realize(f);const old=f.ballz.materialTextures.slice(0,3),error=Error('flag input');f.ballz.textureOverride={};
 Object.defineProperty(f.model.textureList[0],'flag',{get(){throw error;}});
 assert.throws(()=>realize(f),e=>e===error);assert.equal(f.ballz.textureOverride,null);assert.equal(old[0].pixels,null);assert.equal(f.ballz.materialTextures[0],null);
 assert.equal(f.ballz.textureFlags[0],1);assert.ok(f.ballz.materialTextures[1]===old[1]&&f.ballz.materialTextures[2]===old[2]);
});

test('realized balls and inherited lines keep captured source/flag until actual material rebuild',()=>{
 const f=fixture(),{model,ballz}=f;ballz.tilt=0;
 model.linez.push({start:0,end:1,colour:-1,left:-1,right:-1,startThickness:100,endThickness:100});model.lineLists[0]=model.lineLists[4]=1;
 const pose=ballzModule.poseOddballzFrame({positions:Int16Array.of(0,0,0,14,0,0),sizeChanges:[]},ballz,model,{scale:256,ballScale:256});
 const tables=createOddballzSpanTables(),index=v=>v,point={x:20+pose.bounds.left,y:20+pose.bounds.top};
 const render=(b,m,scene)=>{const surface={width:64,height:48,pixels:new Uint8Array(3072).fill(211)};drawOddballzBallzFrame(surface,{tables,index,...scene},{pose,ballz:b,model:m,point,drawState:createOddballzDrawState()});return surface.pixels;};
 const expected=render(ballz,model,f.scene);realize(f);f.seen.length=0;
 model.textureList[0].flag=0;model.textures[0]=model.textures[1]=-1;
 const actual=render(ballz,model,{textures(){assert.fail('realized draw must not re-resolve model materials');}});
 assert.deepEqual(actual,expected);assert.deepEqual(f.seen,[]);
 realize(f);const untextured=render(ballz,model,{textures(){assert.fail('removed owners have no texture');}});assert.notDeepEqual(untextured,expected);
 model.textures[0]=model.textures[1]=0;model.colours[0]=99;realize(f);
 const painted=render(ballz,model,f.scene);ballzModule.resetOddballzPaint(ballz,model,f.scene);
 const restored=render(ballz,model,{textures(){assert.fail('paint reset must install real material owners');}});
 const reference=render({...ballz,materialsReady:false},model,f.scene);
 assert.deepEqual(restored,reference);assert.notDeepEqual(restored,painted,'real indexed output changes after restoring the backed-up colour');
});

test('paint reset restores base/group0 only, all paint flags and eyelid, then rebuilds actual materials',()=>{
 const f=fixture(),{model,ballz}=f;
 model.added.push({...model.added[0],group:0,colour:95,texture:-1});model.groupCount=3;
 //Use actual added setup to seed backup for the new group0 row.
 const current=ballzModule.createOddballzBallz(f.header,model);f.ballz=current;realize(f);
 current.paintFlags.fill(1);current.field0df8=8;current.textureOverride={};model.colours.set([99,109,119,129]);model.eyelidColour=88;
 model.speckles[0]=1;model.speckleMap[3]=6;
 const old=current.materialTextures.slice(0,3),geometry={sizes:current.sizes.slice(),groups:current.groups.slice(),mask:current.groupMask.slice(),offsets:current.offsets.slice(),shown:current.shown.slice(),fresh:current.fresh};
 ballzModule.resetOddballzPaint(current,model,f.scene);
 assert.deepEqual(Array.from(model.colours.slice(0,4)),[45,65,119,95]);assert.equal(model.eyelidColour,4);assert.equal(model.speckles[0],75);
 assert.ok(current.paintFlags.every(v=>v===0));assert.equal(current.field0df8,0);assert.equal(current.textureOverride,null);
 old.forEach(owner=>assert.equal(owner.pixels,null));assert.ok(current.materialTextures[0].pixels===f.raw[0]);
 for(const key of ['sizes','groups','offsets','shown'])assert.deepEqual(current[key],geometry[key]);assert.deepEqual(current.groupMask,geometry.mask);assert.equal(current.fresh,geometry.fresh);
});

test('unknown unparsed eyelid backup fails at its read after native earlier reset writes',()=>{
 const f=fixture();realize(f);const old=f.ballz.materialTextures[0];f.model.eyelidColourBackup=undefined;f.model.colours[0]=99;f.ballz.paintFlags.fill(1);f.ballz.field0df8=9;
 assert.throws(()=>ballzModule.resetOddballzPaint(f.ballz,f.model,f.scene),e=>e instanceof Error&&!(e instanceof TypeError)&&/eyelid.*backup/i.test(e.message));
 assert.equal(f.model.colours[0],45);assert.ok(f.ballz.paintFlags.every(v=>v===0));assert.equal(f.ballz.field0df8,0);assert.ok(f.ballz.materialTextures[0]===old&&old.pixels===f.raw[0]);
});

test('real generic body construction and model reload realize materials without reading a frame or changing RNG',()=>{
 const model=readOddballzLnzModel(text('[256 Ball Color]\n45\n')),header={balls:1,frames:1,sizes:Int16Array.of(10),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 model.textures[0]=0;model.textureList[0]={name:'first.bmp',flag:1};const raw=pixels(),events=[];let draws=0,frames=0;
 const animations=()=>{frames++;throw Error('no frame needed');},scene={textures(n){events.push(['initial',n]);return raw;}},random={next(){draws++;return 1;}};
 const c=createUnloadedOddballzMode1Body({model,header,ballz:ballzModule.createOddballzBallz(header,model),animations,scene,random,stage:{width:100,height:100}});
 assert.deepEqual(events,[['initial',0]]);assert.equal(draws,150);assert.equal(frames,0);assert.equal(c.ballz.materialsReady,true);
 const slots=c.ballz.materialTextures,old=slots[0],body=c.body,state=c.state,next=readOddballzLnzModel(text('[256 Ball Color]\n65\n'));
 next.textures[0]=0;next.textureList[0]={name:'second.bmp',flag:0};const second=pixels(41),replacement={textures(n){events.push(['reload',n]);assert.ok(c.model===next);assert.equal(c.pose,null);return second;}};
 c.reloadModel({model:next,header,animations,scene:replacement});
 assert.deepEqual(events,[['initial',0],['reload',0]]);assert.ok(c.ballz.materialTextures===slots&&c.body===body&&c.state===state);assert.equal(old.pixels,null);
 assert.ok(slots[0].pixels===second);assert.equal(c.ballz.textureFlags[0],0);assert.equal(draws,150);assert.equal(frames,0);
});
