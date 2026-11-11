// Rehoming (port addition): the browser's strict pet reader, the pet picture, and the
// Adoption Center button's geometry and press. Pets are built here in the game's layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readRehomingPet,RehomingPetFileError} from '../web/browser-rehoming-pet-file.js';
import {browserRehomingPicture,createBrowserRehomingShareChoice,BROWSER_REHOMING_SHARE_KEY} from '../web/browser-rehoming.js';
import {createNativeAdoptionRehome} from '../web/native-adoption-rehome.js';
import {createUiAvailability} from '../web/ui-availability.js';

const enc=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),STATE=enc('p.f.magicpetzIII\0'),FAMILY=enc('PfMaGiCpEtZIII\0'),PICTURE=enc('PFMAGICPETZIII\0'),LNZ_END=Uint8Array.of(0xaa,0xcc,0xbb,3);
const i32=v=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,v,true);return b;};
const cat=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const zeros=n=>new Uint8Array(n),text=v=>cat(i32(v.length),enc(v));
const ancestry=(name,adopter,parents=[])=>cat(zeros(16),text(name),text('Calico'),text(adopter),zeros(12),zeros(1),...[0,1].map(i=>parents[i]?cat(Uint8Array.of(1),parents[i]):Uint8Array.of(0)));
const aggregate=lnz=>cat(enc(lnz),zeros(1),LNZ_END,enc(lnz),zeros(1),LNZ_END,zeros(4+0xdc8),i32(0));
const genome=()=>{const half=cat(...[41,22,25].map(n=>cat(i32(n),zeros(15*n))));return cat(half,half);};
const sum=b=>{let s=0;for(const v of b)s+=v;return s&0xffff;};
function buildPet({name='Biscuit',breed='Calico',path=null,species=0,owner='Owner Alpha',lnz='[Species]\n1\n',brain=50,dependent=0,offspring=0,history=0,dib=null,tail=zeros(0),family=null}={}){
 const header=new Uint8Array(0x330),view=new DataView(header.buffer);view.setInt16(0,3000,true);header.set(enc(name),2);header.set(enc(breed),0x102);header.set(enc(path??`\\Resource\\Catz\\${breed}.cat`),0x202);
 view.setInt32(0x310,species,true);view.setUint32(0x318,0x0acb0003,true);
 const payload=cat(STATE,zeros(1+32+1+32+0x960),...Array.from({length:9},()=>i32(brain)),zeros(10),i32(512),zeros(512),i32(15),zeros(60),i32(512),zeros(2048),zeros(4),STATE,aggregate(lnz),STATE,Uint8Array.of(0,0,dependent,0),
  i32(history),i32(0),genome(),i32(0),STATE,i32(41),zeros(41*23),i32(22),zeros(22*23),zeros(20),FAMILY,zeros(4),family??ancestry(name,owner,[ancestry('Mother','Owner Beta')]),text(owner),text('Likes yarn'),zeros(4),i32(0),Uint8Array.of(offspring),zeros(77),zeros(12));
 view.setUint16(0x31e,sum(payload),true);view.setUint16(0x31c,sum(header),true);
 const picture=dib??(()=>{const d=new Uint8Array(40+25920+5024),v=new DataView(d.buffer);v.setUint32(0,40,true);v.setInt32(4,108,true);v.setInt32(8,80,true);v.setUint16(12,1,true);v.setUint16(14,24,true);v.setUint32(20,25920,true);d[40]=0x30;d[41]=0x20;d[42]=0x10;return d;})();
 return cat(header,payload,PICTURE,i32(picture.length),picture,tail);
}
const BREEDS=new Set(['Calico']);

test('a pet in the game layout reads exactly to its end',()=>{
 assert.deepEqual({...readRehomingPet(buildPet(),{breeds:BREEDS})},{name:'Biscuit',breed:'Calico',species:'cat'});
});
test('malformed and hostile files are refused before the game sees them',()=>{
 const pet=buildPet(),flip=(at)=>{const b=pet.slice();b[at]^=1;return b;};
 const cases={empty:zeros(0),png:cat(enc('\x89PNG\r\n\x1a\n'),zeros(3000)),garbage:pet.map((_,i)=>(i*7919)&255),headerChecksum:flip(0x31c),payloadChecksum:flip(0x400),
  trailing:cat(pet,zeros(1)),hugeCount:buildPet({history:0x7fffffff}),negativeCount:buildPet({history:-1}),brain:buildPet({brain:101}),longOwner:buildPet({owner:'x'.repeat(300)}),
  lnzBinary:buildPet({lnz:'[Species]\x01\n'}),lnzLong:buildPet({lnz:'A'.repeat(70000)}),dependent:buildPet({dependent:1}),offspring:buildPet({offspring:1}),
  traversal:buildPet({path:'\\Resource\\Catz\\..\\Calico.cat'}),species:buildPet({species:1}),unknownBreed:buildPet({breed:'Unicorn'}),fileName:buildPet({name:'a/b'}),
  picture:buildPet({dib:(()=>{const d=new Uint8Array(25960),v=new DataView(d.buffer);v.setUint32(0,40,true);v.setInt32(4,4096,true);v.setInt32(8,80,true);v.setUint16(12,1,true);v.setUint16(14,24,true);return d;})()})};
 for(const [label,data]of Object.entries(cases))assert.throws(()=>readRehomingPet(data,{breeds:BREEDS}),RehomingPetFileError,label);
 for(let cut=0;cut<pet.length;cut+=1499)assert.throws(()=>readRehomingPet(pet.subarray(0,cut),{breeds:BREEDS}),RehomingPetFileError,`truncated at ${cut}`);
 let deep=ancestry('Root','x');for(let i=0;i<80;i++)deep=ancestry('Kit','x',[deep]);
 assert.throws(()=>readRehomingPet(buildPet({family:deep})),/too deep/);
});
test('the picture is the bottom-up 24-bit DIB after the marker',()=>{
 const rgba=browserRehomingPicture(buildPet());
 assert.equal(rgba.length,108*80*4);
 assert.deepEqual([...rgba.subarray((79*108)*4,(79*108)*4+4)],[0x10,0x20,0x30,255]); //first stored row is the bottom row, BGR
 assert.equal(browserRehomingPicture(enc('no picture here')),null);
});

function sprite(){
 const s={field3c90:452,field3c94:286,field3c98:560,field3c9c:317,field0:{address:1}};return{execution:s};
}
test('the button takes the left end of the Go To row and opens the dialog on a full press',()=>{
 const opened=[],shell={field514:0},world={getShlGlobals:()=>shell};
 const rehome=createNativeAdoptionRehome(world,{policy:createUiAvailability({}),shared:true,open:kind=>opened.push(kind)}),actor=sprite(),s=actor.execution,dirty=[];
 rehome.layout(s);
 assert.equal(s.field3c90,482);assert.deepEqual(rehome.bounds(s),{field0:452,field4:286,field8:482,fieldc:317});
 assert.equal(rehome.input(actor,460,300,true,false,false,r=>dirty.push(r)),false);assert.equal(rehome.pressed(s),true);assert.equal(shell.field514,10);
 assert.equal(rehome.input(actor,470,300,false,true,false,r=>dirty.push(r)),true);assert.deepEqual(opened,['rehome']);assert.equal(dirty.length,2);
 rehome.input(actor,460,300,true,false,false,()=>{});rehome.input(actor,600,300,false,true,false,()=>{});assert.deepEqual(opened,['rehome'],'released outside');
 rehome.input(actor,460,300,true,false,false,()=>{});rehome.input(actor,0,0,false,false,true,()=>{});assert.equal(rehome.pressed(s),false,'a held toy or another sprite cancels the press');
 assert.equal(rehome.input(actor,490,300,true,false,false,()=>{}),false);assert.equal(rehome.pressed(s),false,'Go To keeps its own part');
 assert.equal(rehome.looking().state,0);rehome.choose();assert.deepEqual(opened,['rehome','adopt']);
});
test('without the button, Petz Looking for a Home still works and Go To keeps its width; a slot pet that is not a visitor is adopted as before',()=>{
 const world={getShlGlobals:()=>({field550:0})},rehome=createNativeAdoptionRehome(world,{policy:createUiAvailability({hidden:['adoption.rehome']}),shared:true}),actor=sprite();
 rehome.layout(actor.execution);assert.equal(actor.execution.field3c90,452);assert.equal(rehome.bounds(actor.execution),null);assert.equal(rehome.looking().state,0);
 const task=rehome.adoptTask({execution:{}}),step=task.next();assert.deepEqual(step,{value:true,done:true},'no question for an ordinary adoption pet');
 assert.equal(rehome.status(),null);assert.equal(rehome.isVisitor({}),false);
});
test('deployment keys hide or disable the button and the Petz Looking for a Home row',()=>{
 const world={getShlGlobals:()=>({})};
 assert.equal(createNativeAdoptionRehome(world,{policy:createUiAvailability({hidden:['adoption.rehome']})}),null);
 assert.equal(createNativeAdoptionRehome(world,{policy:createUiAvailability({hidden:['adoption']})}),null);
 const opened=[],disabled=createNativeAdoptionRehome(world,{policy:createUiAvailability({disabled:['adoption.rehome']}),shared:true,open:k=>opened.push(k)}),actor=sprite();
 disabled.layout(actor.execution);disabled.input(actor,460,300,true,false,false,()=>{});disabled.input(actor,460,300,false,true,false,()=>{});assert.deepEqual(opened,[]);
 assert.equal(createNativeAdoptionRehome(world,{policy:createUiAvailability({}),shared:false}).looking(),null,'no server sharing, no row');
 assert.equal(createNativeAdoptionRehome(world,{policy:createUiAvailability({hidden:['adoption.looking_for_home']}),shared:true}).looking(),null);
 assert.equal(createNativeAdoptionRehome(world,{policy:createUiAvailability({disabled:['adoption.looking_for_home']}),shared:true}).looking().state,3);
});
test('the "Let another player adopt this pet" box remembers the last confirmed choice',()=>{
 const values=new Map(),storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,v)},choice=createBrowserRehomingShareChoice(storage);
 assert.equal(BROWSER_REHOMING_SHARE_KEY,'petz-port.rehome-share');
 assert.equal(choice.initial(true),false,'unticked with nothing stored');
 choice.save(true);assert.equal(values.get(BROWSER_REHOMING_SHARE_KEY),'true');assert.equal(choice.initial(true),true);
 assert.equal(choice.initial(false),false,'a hidden or disabled box opens unticked whatever is stored');assert.equal(values.get(BROWSER_REHOMING_SHARE_KEY),'true','and the stored choice is kept');
 choice.save(false);assert.equal(choice.initial(true),false);
 const broken=createBrowserRehomingShareChoice({getItem(){throw Error('denied');},setItem(){throw Error('denied');}});
 assert.equal(broken.initial(true),false);assert.doesNotThrow(()=>broken.save(true));
 assert.equal(createBrowserRehomingShareChoice(null).initial(true),false);
});
