// Rehoming (port addition): the browser's strict pet reader, the pet picture, and the
// Adoption Center button's geometry and press and the page's adoption list. Pets are built here in the game's layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readRehomingPet,readSavedPetBreedPaths,RehomingPetFileError} from '../../web/petz/browser-rehoming-pet-file.js';
import {browserRehomingPicture,createBrowserRehoming,createBrowserRehomingShareChoice,BROWSER_REHOMING_SHARE_KEY} from '../../web/petz/browser-rehoming.js';
import {createNativeAdoptionRehome,createNativeRehomingOperations} from '../../web/petz/native-adoption-rehome.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {ADOPTION_NAMES} from './test-pets.js';
// The pets are named by the adoption names (tests/petz/test-pets.js); the names in a family tree (Grandma, Kitten, Root,
// Kit) are the words of the ancestors' places.
const {adopted:FIRST,secondAdopted:SECOND,thirdAdopted:THIRD}=ADOPTION_NAMES;

const enc=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),STATE=enc('p.f.magicpetzIII\0'),FAMILY=enc('PfMaGiCpEtZIII\0'),PICTURE=enc('PFMAGICPETZIII\0'),LNZ_END=Uint8Array.of(0xaa,0xcc,0xbb,3);
const i32=v=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,v,true);return b;};
const cat=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const zeros=n=>new Uint8Array(n),text=v=>cat(i32(v.length),enc(v));
const ancestry=(name,adopter,parents=[],breed='Calico')=>cat(zeros(16),text(name),text(breed),text(adopter),zeros(12),zeros(1),...[0,1].map(i=>parents[i]?cat(Uint8Array.of(1),parents[i]):Uint8Array.of(0)));
const aggregate=lnz=>cat(enc(lnz),zeros(1),LNZ_END,enc(lnz),zeros(1),LNZ_END,zeros(4+0xdc8),i32(0));
const genome=()=>{const half=cat(...[41,22,25].map(n=>cat(i32(n),zeros(15*n))));return cat(half,half);};
const sum=b=>{let s=0;for(const v of b)s+=v;return s&0xffff;};
function buildPet({name=FIRST,breed='Calico',path=null,species=0,owner='Owner Alpha',lnz='[Species]\n1\n',brain=50,dependent=0,offspring=0,history=0,dib=null,tail=zeros(0),family=null,children=[],sire=null,payloadOnly=false}={}){
 const header=new Uint8Array(0x330),view=new DataView(header.buffer);view.setInt16(0,3000,true);header.set(enc(name),2);header.set(enc(breed),0x102);header.set(enc(path??`\\Resource\\Catz\\${breed}.cat`),0x202);
 view.setInt32(0x310,species,true);view.setUint32(0x318,0x0acb0003,true);
 const payload=cat(STATE,zeros(1+32+1+32+0x960),...Array.from({length:9},()=>i32(brain)),zeros(10),i32(512),zeros(512),i32(15),zeros(60),i32(512),zeros(2048),zeros(4),STATE,aggregate(lnz),STATE,Uint8Array.of(0,0,dependent,Number(Boolean(sire))),
  i32(history),i32(0),genome(),i32(sire?1:children.length),...(sire?[genome(),aggregate(lnz),sire,zeros(5)]:[]),STATE,i32(41),zeros(41*23),i32(22),zeros(22*23),zeros(20),FAMILY,zeros(4),family??ancestry(name,owner,[ancestry('Mother','Owner Beta')]),text(owner),text('Likes yarn'),zeros(4),i32(0),Uint8Array.of(children.length?1:offspring),...children.map(child=>buildPet({...child,payloadOnly:true})),zeros(77),zeros(12));
 if(payloadOnly)return payload;
 view.setUint16(0x31e,sum(payload),true);view.setUint16(0x31c,sum(header),true);
 const picture=dib??(()=>{const d=new Uint8Array(40+25920+5024),v=new DataView(d.buffer);v.setUint32(0,40,true);v.setInt32(4,108,true);v.setInt32(8,80,true);v.setUint16(12,1,true);v.setUint16(14,24,true);v.setUint32(20,25920,true);d[40]=0x30;d[41]=0x20;d[42]=0x10;return d;})();
 return cat(header,payload,PICTURE,i32(picture.length),picture,tail);
}
const BREEDS=new Set(['Calico']);
test('saved breed paths protect the file, unborn sire and dependent breed without treating family history as installed assets',()=>{
 const historical=ancestry('Grandma','Owner',[],'Past Breed');
 const sire=ancestry('Father','Owner',[historical],'Stud');
 const extraSirePayload=cat(genome(),ancestry('Kitten','Owner',[ancestry('Dam','Owner',[],'Dam'),ancestry('SecondFather','Owner',[historical],'Extra Stud')],'Extra Stud'));
 const extraSireB64=Buffer.from(extraSirePayload).toString('base64');
 const extraSireLnz=`[Species]\n1\n; reframed-sire-begin\n; reframed-sire ${extraSireB64}\n; reframed-sire-end\n`;
 const kitten={dependent:1,family:ancestry('Kitten','Owner',[historical],'Patchwork')};
 const file=buildPet({breed:'Dam',path:'\\Resource\\Catz\\Dam file.cat',lnz:extraSireLnz,children:[kitten],sire});
 assert.deepEqual([...readSavedPetBreedPaths(file)].sort(),['dam file','extra stud','patchwork','stud'].map(name=>'c:\\petz\\resource\\catz\\'+name+'.cat'));
 const brokenSireLnz=`[Species]\n1\n; reframed-sire-begin\n; reframed-sire ${Buffer.from(cat(extraSirePayload,Uint8Array.of(0))).toString('base64')}\n; reframed-sire-end\n`;
 assert.throws(()=>readRehomingPet(buildPet({lnz:brokenSireLnz,sire}),{breeds:BREEDS}),/unborn sire/i);
 assert.throws(()=>readRehomingPet(buildPet({children:[kitten]})),/dependent newborns/);
 const scrambled=file.slice();scrambled[0x330+18]^=1;
 assert.throws(()=>readSavedPetBreedPaths(scrambled),/checksum/);
 assert.throws(()=>readSavedPetBreedPaths(file.subarray(0,3300)),RehomingPetFileError);
});

test('File Restore checks family breed references from the incoming pet before closing the game',async()=>{
 const {exportBrowserPlayerBackup,restoreBrowserPlayerBackup}=await import('../../web/petz/browser-player-backup.js');
 const bytes=buildPet({path:'\\Resource\\Catz\\Hexcat.cat',children:[{dependent:1,family:ancestry('Kitten','Owner',[],'Patchwork')}]});
 const id=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
 const pets={loadFiles:async()=>[{directory:'Adopted Petz',name:FIRST+'.pet',stat:{mtime:2,ctime:1},id,bytes}]};
 const empty={loadFiles:async()=>[]},lock={lockVersion:1,assetApi:1,engineVersion:'git-'+'a'.repeat(40),order:[],overrides:[],packs:[]};
 const backup=await exportBrowserPlayerBackup({pets,playscenes:empty,photos:empty,loadModLock:async()=>lock});
 let checked=false;
 const result=await restoreBrowserPlayerBackup({file:backup.file,pets,playscenes:empty,photos:empty,
  beforeRestore:()=>assert.fail('closing would interrupt the running game'),
  prepareMods:async(proposed,readIncoming)=>{
   assert.deepEqual(proposed,lock);
   assert.deepEqual([...(await readIncoming())].sort(),['c:\\petz\\resource\\catz\\hexcat.cat','c:\\petz\\resource\\catz\\patchwork.cat']);
   checked=true;return null;
  }});
 assert.equal(result,null);assert(checked);
});

test('a pet in the game layout reads exactly to its end',()=>{
 assert.deepEqual({...readRehomingPet(buildPet(),{breeds:BREEDS})},{name:FIRST,breed:'Calico',species:'cat'});
});
test('Rehome checks Windows breed path spelling and the identity used for shared settings',()=>{
 const pet=buildPet({path:'\\resource\\CATZ\\cALICO.CAT'});
 assert.equal(readRehomingPet(pet,{breeds:new Set(['calico'])}).breed,'Calico');
 pet[0x320]=1;
 const header=pet.subarray(0,0x330),view=new DataView(pet.buffer,pet.byteOffset);
 view.setUint16(0x31c,0,true);view.setUint16(0x31c,sum(header),true);
 assert.throws(()=>readRehomingPet(pet,{requireIdentity:true}),/identity mismatch/);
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
test('rehoming clears the saved blue backdrop including enclosed navy',()=>{
 const dib=new Uint8Array(40+108*80*3),view=new DataView(dib.buffer);
 view.setUint32(0,40,true);view.setInt32(4,108,true);view.setInt32(8,80,true);
 view.setUint16(12,1,true);view.setUint16(14,24,true);
 for(let p=40;p<dib.length;p+=3)dib[p]=128;
 for(let y=39;y<=41;y++)for(let x=53;x<=55;x++){
  if(x!==54||y!==40)dib.set([60,90,120],40+((79-y)*108+x)*3);
 }
 const saved=buildPet({dib}),before=saved.slice(),rgba=browserRehomingPicture(saved);
 const pixel=(x,y)=>Array.from(rgba.subarray((y*108+x)*4,(y*108+x+1)*4));
 assert.equal(pixel(0,0)[3],0);assert.equal(pixel(107,79)[3],0);
 assert.deepEqual(pixel(53,40),[120,90,60,255]);assert.deepEqual(pixel(54,40),[0,0,128,0]);
 assert.deepEqual(saved,before);
});

test('rehoming uses top-down saved coverage even for identical portrait colours',()=>{
 const saved=buildPet(),mask=new Uint8Array(1080);mask[13]=0x10;
 const rgba=browserRehomingPicture(saved,mask);
 assert.equal(rgba[107*4+3],0);assert.equal(rgba[108*4+3],255);
 assert.equal(rgba[109*4+3],0);assert.equal(rgba[(79*108)*4+3],0);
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
test('the split Rehome row divides ButtD into Adopt and Rehome halves with independent press and release',()=>{
 const opened=[],shell={field514:0},world={getShlGlobals:()=>shell};
 const rehome=createNativeAdoptionRehome(world,{policy:createUiAvailability({}),shared:true,open:kind=>opened.push(kind)}),actor=sprite(),s=actor.execution,dirty=[];
 rehome.layout(s);
 assert.equal(s.field3c90,452);
 assert.deepEqual(rehome.bounds(s),{field0:452,field4:286,field8:560,fieldc:317});
 assert.deepEqual(rehome.bounds(s,'adopt'),{field0:452,field4:286,field8:501,fieldc:317});
 assert.deepEqual(rehome.bounds(s,'rehome'),{field0:502,field4:286,field8:560,fieldc:317});
 assert.equal(rehome.input(actor,460,300,true,false,false,r=>dirty.push(r)),false);
 assert.equal(rehome.pressed(s,'adopt'),true);assert.equal(rehome.pressed(s,'rehome'),false);assert.equal(shell.field514,10);
 // Dragging outside un-depresses; dragging back inside re-depresses.
 assert.equal(rehome.input(actor,530,300,false,false,false,r=>dirty.push(r)),false);assert.equal(rehome.pressed(s,'adopt'),false);
 assert.equal(rehome.input(actor,470,300,false,false,false,r=>dirty.push(r)),false);assert.equal(rehome.pressed(s,'adopt'),true);
 assert.equal(rehome.input(actor,470,300,false,true,false,r=>dirty.push(r)),true);assert.deepEqual(opened,['adopt']);
 // Right half opens Return a Pet to the Adoption Center directly.
 assert.equal(rehome.input(actor,530,300,true,false,false,()=>{}),false);
 assert.equal(rehome.pressed(s,'rehome'),true);assert.equal(rehome.pressed(s,'adopt'),false);
 assert.equal(rehome.input(actor,530,300,false,true,false,()=>{}),true);assert.deepEqual(opened,['adopt','rehome']);
 // Releasing outside or blocking input cancels without opening.
 rehome.input(actor,460,300,true,false,false,()=>{});rehome.input(actor,530,300,false,true,false,()=>{});assert.deepEqual(opened,['adopt','rehome']);
 rehome.input(actor,530,300,true,false,false,()=>{});rehome.input(actor,0,0,false,false,true,()=>{});assert.equal(rehome.pressed(s),false);
 assert.equal(rehome.looking,undefined);assert.equal(rehome.choose,undefined);
 const slots=[{fieldc:null},{fieldc:{}}];world.global66aacc={execution:{field3ce4:slots[0],field3cf4:slots[1]}};assert.equal(rehome.room(),true);slots[0].fieldc={};assert.equal(rehome.room(),false);world.global66aacc=null;assert.equal(rehome.room(),false);
});
test('with one side hidden by deployment policy the remaining side spans the full ButtD button',()=>{
 const opened=[],world={getShlGlobals:()=>({field550:0,field514:0})},rehome=createNativeAdoptionRehome(world,{policy:createUiAvailability({hidden:['adoption.rehome']}),shared:true,open:k=>opened.push(k)}),actor=sprite();
 rehome.layout(actor.execution);
 assert.deepEqual(rehome.bounds(actor.execution,'adopt'),{field0:452,field4:286,field8:560,fieldc:317});
 assert.equal(rehome.bounds(actor.execution,'rehome'),null);
 rehome.input(actor,540,300,true,false,false,()=>{});rehome.input(actor,540,300,false,true,false,()=>{});assert.deepEqual(opened,['adopt']);
 assert.equal(rehome.visitFor({execution:{}}),null,'no question for an ordinary adoption pet');
 assert.equal(rehome.status(),null);assert.equal(rehome.isVisitor({}),false);
});
test('deployment keys and sharing state enable or disable each half of the split Rehome row independently',()=>{
 const world={getShlGlobals:()=>({field514:0})};
 const press=(config,shared)=>{
  const opened=[],r=createNativeAdoptionRehome(world,{policy:createUiAvailability(config),shared,open:k=>opened.push(k)});
  if(!r)return null;
  const actor=sprite();r.layout(actor.execution);
  for(const x of [460,530]){r.input(actor,x,300,true,false,false,()=>{});r.input(actor,x,300,false,true,false,()=>{});}
  return opened;
 };
 assert.equal(press({hidden:['adoption']},true),null);
 assert.equal(press({hidden:['adoption.rehome','adoption.looking_for_home']},true),null);
 assert.deepEqual(press({},true),['adopt','rehome']);
 assert.deepEqual(press({},false),['rehome'],'without sharing, Adopt is disabled and Rehome opens returning');
 assert.deepEqual(press({hidden:['adoption.rehome']},false),[],'returning hidden and no sharing: Adopt shown disabled');
 assert.deepEqual(press({hidden:['adoption.looking_for_home']},true),['rehome','rehome'],'only Rehome shown across both halves');
 assert.deepEqual(press({disabled:['adoption.rehome']},false),[],'neither side allowed');
 assert.deepEqual(press({disabled:['adoption.rehome']},true),['adopt'],'only Adopt allowed');
 assert.deepEqual(press({disabled:['adoption.looking_for_home']},true),['rehome'],'only Rehome allowed');
 assert.deepEqual(press({disabled:['adoption.rehome','adoption.looking_for_home']},true),[]);
 assert.deepEqual(press({disabled:['adoption.looking_for_home'],hidden:['adoption.rehome']},true),[]);
});
// The page's chooser over a stand-in document (elements keep their style, attributes, children and listeners).
function page(uiConfiguration,{pets=[],listed=[],preview=null,timers=null,alarms=[],notify,desktop=false,playerSetting=null,attachments=null,handlers={},post=null}={}){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{CSSStyleSheet:class{replaceSync(){}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,tabIndex:0,textContent:'',className:'',parentElement:null,classList:{add(){}},
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},append(...items){for(const item of items)this.appendChild(item);},appendChild(c){c.parentElement=this;this.children.push(c);return c;},replaceChildren(...items){this.children=[];this.append(...items);},
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},querySelectorAll(){return[];},querySelector(){return null;}});
 doc.root=doc.createElement('main');const calls=[],fetched=[];
 const runtime={snapshot:async()=>{calls.push('snapshot');return{available:true,pets,breeds:['Calico'],room:true};},describe:async pet=>{calls.push('describe');return pet.facts?{rows:[['Breed:',pet.breed]]}:null;}};
 Object.assign(runtime,handlers);
 const api=createBrowserRehoming({container:doc.root,runtime:()=>runtime,attachments,uiConfiguration,playerSetting,notify,desktop,i18n:{t:(key,values)=>values?key+JSON.stringify(values):key},fetch:async (path,options)=>{fetched.push(path);if(options?.body&&post){const answer=await post(path,JSON.parse(options.body));return{ok:answer?.status===undefined,status:answer?.status??200,json:async()=>answer};}if(path.endsWith('/preview')){const answer=preview(path);return{ok:answer.status===undefined,status:answer.status??200,json:async()=>answer};}return{ok:true,json:async()=>({pets:listed})};},setInterval:(run,ms)=>alarms.push({run,ms}),clearInterval(){},setTimeout:(run,ms)=>{if(timers)timers.push({run,ms});else run();}});
 const all=node=>node.children.flatMap(c=>[c,...all(c)]),overlay=()=>doc.root.children.at(-1),kind=()=>overlay()?.dataset.rehoming??null,buttons=()=>all(overlay()).filter(n=>n.tag==='button'&&n.className.includes('nd-push'));
 return{doc,api,calls,fetched,kind,buttons,overlay,all:()=>all(overlay()),choice:name=>buttons().find(b=>b.dataset.rehomingChoice===name),texts:()=>all(overlay()).filter(n=>n.tag==='p').map(n=>n.textContent),settle:()=>new Promise(r=>setImmediate(r))};
}
const SHARING={rehoming:{enabled:true,visitSeconds:60}};
async function visiting(t,{post,visitor=async()=>({outcome:null})}={}){
 const pet={id:'a'.repeat(24),name:FIRST,breed:'Calico',species:'cat'};
 const alarms=[],actions=[],alerts=[];
 const f=page(SHARING,{listed:[pet],preview:()=>({}),alarms,notify:(text,role)=>{if(role==='alert')alerts.push(text);},
  handlers:{visit:async()=>({out:true,name:FIRST}),visitor,sendHome:async()=>actions.push('home'),forget:async()=>actions.push('forget')},
  post:path=>{
   const verb=path.split('/').at(-1);actions.push(verb);
   if(verb==='claim')return{pet:Buffer.from(buildPet()).toString('base64'),claim:'private-claim'};
   return post?.(verb);
  }});
 await f.api.open('adopt');
 f.all().find(n=>n.attributes.role==='option').fire('click');
 f.buttons().find(b=>b.textContent==='rehome.meet').fire('click');
 await t.waitFor(()=>assert.ok(f.api.visiting()));
 return{api:f.api,alerts,actions,id:pet.id,watch:alarms.find(a=>a.ms===1000).run,renew:alarms.find(a=>a.ms===30000).run};
}
test('a stale visit poll or renewal cannot send home an accepted visitor during the first save',async t=>{
 const poll=Promise.withResolvers(),renewal=Promise.withResolvers(),confirmation=Promise.withResolvers();
 let state=poll.promise;
 const v=await visiting(t,{visitor:()=>state,post:verb=>verb==='renew'?renewal.promise:confirmation.promise});
 assert.equal(v.api.recoveryNotice(),'');
 const checking=v.watch(),renewing=v.renew(),confirming=v.api.confirmVisit();
 assert.ok(v.api.recoveryNotice().includes(v.id));
 assert.ok(!v.api.recoveryNotice().includes('private-claim'));
 assert.equal(await v.api.confirmVisit(),false);
 confirmation.resolve({adopted:true});assert.equal(await confirming,true);
 assert.ok(v.api.recoveryNotice().includes(v.id));
 poll.resolve({outcome:'home'});renewal.resolve({status:409,error:'adopted'});
 await Promise.all([checking,renewing]);
 assert.ok(v.api.visiting());
 assert.equal(await v.api.confirmVisit(),false);
 await v.renew();
 assert.deepEqual(v.actions,['claim','renew','adopted']);
 state={outcome:'adopted'};await v.watch();
 assert.equal(v.api.visiting(),false);
 assert.deepEqual(v.actions,['claim','renew','adopted','forget']);
 assert.deepEqual(v.alerts,[]);
 assert.equal(v.api.recoveryNotice(),'');
});
test('an expired renewal during naming explains the departure without claiming adoption',async t=>{
 const v=await visiting(t,{post:()=>({status:409,error:'adopted'}),visitor:async()=>({outcome:'home',leaving:true})});
 await v.renew();
 assert.equal(await v.api.confirmVisit(),false);
 await v.watch();
 assert.deepEqual(v.alerts,['rehome.error.expired']);
 assert.deepEqual(v.actions,['claim','renew','home','forget']);
});
test('closing the page during confirmation cannot race the adoption with a release',async t=>{
 const confirmation=Promise.withResolvers();
 const v=await visiting(t,{post:()=>confirmation.promise});
 const result=v.api.confirmVisit();
 v.api.endVisit({keepalive:true});
 confirmation.resolve({adopted:true});
 assert.equal(await result,true);
 assert.ok(!v.actions.includes('release'));
});
test('failed or uncertain adoptions show a recovery reference without exposing the claim',async t=>{
 for(const reason of ['save-failed','offline','missing-reply']){
  const v=await visiting(t,{post:()=>reason==='missing-reply'?null:{adopted:true},visitor:async()=>{
   if(reason==='offline')throw Error('worker closed');
   return{outcome:reason==='save-failed'?reason:'home'};
  }});
  assert.equal(await v.api.confirmVisit(),reason!=='missing-reply');
  await v.watch();
  assert.equal(v.api.visiting(),false);
  assert.equal(v.alerts.length,1);
  assert.ok(v.alerts[0].includes(v.id));assert.ok(!v.alerts[0].includes('private-claim'));
  assert.equal(v.actions.includes('release'),reason==='missing-reply');
 }
});
test('a refused claim is not reported as a successful adoption or a local save failure',async t=>{
 const v=await visiting(t,{post:()=>({status:409,error:'adopted'}),visitor:async()=>({outcome:'home'})});
 assert.equal(await v.api.confirmVisit(),false);
 await v.watch();
 assert.deepEqual(v.alerts,['rehome.error.expired']);
 assert.deepEqual(v.actions,['claim','adopted','forget']);
});
test('a custom breed is reviewed before claiming, checked before installation and live before the visit',async t=>{
 const pet={id:'a'.repeat(24),name:FIRST,breed:'Custom',species:'cat',files:true};
 const file={folder:'catz',name:'Custom.cat',bytes:3,sha256:'0'.repeat(64)},files=[file];
 const claim={pet:Buffer.from(buildPet({breed:pet.breed})).toString('base64'),claim:'claimed',files:[{...file,data:'AQID'}]};
 const requests=[],actions=[];
 let breeds=['Calico'];
 const pageFor=()=>page(SHARING,{listed:[pet],preview:()=>({files}),attachments:{
  prepare:async(bytes,received)=>{
   assert.equal(readRehomingPet(bytes).name,FIRST);
   assert.deepEqual(received,[{...file,bytes:Uint8Array.of(1,2,3)}]);
   actions.push('validate');
   return async()=>{actions.push('install');breeds=[...breeds,pet.breed];};
  }
 },handlers:{
  snapshot:async()=>({available:true,pets:[],breeds,room:true}),
  visit:async data=>{assert.equal(data,claim.pet);actions.push('visit');return{out:true,name:pet.name};}
 },post:(path,body)=>{requests.push([path.split('/').at(-1),body]);return claim;}});
 const review=async()=>{
  const f=pageFor();await f.api.open('adopt');
  f.all().find(n=>n.attributes.role==='option').fire('click');
  f.buttons().find(b=>b.textContent==='rehome.review').fire('click');
  await t.waitFor(()=>assert.equal(f.kind(),'review-files'));
  assert.ok(f.all().some(n=>n.textContent.includes(file.name)));
  return f;
 };
 const cancel=await review();
 cancel.buttons().find(b=>b.textContent==='rehome.cancel').fire('click');
 await t.waitFor(()=>assert.ok(cancel.all().some(n=>n.attributes.role==='option')));
 assert.deepEqual(requests,[]);assert.deepEqual(actions,[]);
 const changed=await review();
 claim.files[0].data='AQI=';
 changed.buttons().find(b=>b.textContent==='rehome.install').fire('click');
 await t.waitFor(()=>assert.ok(changed.texts().includes('rehome.error.files-changed')));
 assert.deepEqual(requests.splice(0),[['claim',{files:true}],['release',{claim:'claimed'}]]);
 assert.deepEqual(actions,[]);
 claim.files[0].data='AQID';
 const accepted=await review();
 accepted.buttons().find(b=>b.textContent==='rehome.install').fire('click');
 await t.waitFor(()=>assert.ok(accepted.api.visiting()));
 assert.deepEqual(requests,[['claim',{files:true}]]);
 assert.deepEqual(actions,['validate','install','visit']);assert.ok(accepted.api.visiting());
 const calls=accepted.fetched.length;
 await accepted.api.open('choose');
 assert.equal(accepted.kind(),'looking');assert.ok(accepted.texts().includes('rehome.error.visitor'));
 assert.deepEqual(accepted.buttons().map(b=>b.textContent),['rehome.chooseReturn','rehome.ok']);
 assert.equal(accepted.fetched.length,calls);assert.ok(accepted.api.visiting());
});

test('the sharing notice uses the retention policy of the active rehoming server',async t=>{
 for(const [hours,key,custom=false,desktop=false,shared=true] of [
  [7,'rehome.recoveryHours'],[1,'rehome.recoveryHour'],[7,'rehome.recoveryUnknown',true],
  [7,'rehome.recoveryUnknown',false,true],[undefined,'rehome.recoveryUnknown'],[7,null,false,false,false]
 ]){
  const f=page({rehoming:{enabled:true,adoptedRetentionHours:hours}},{
   desktop,pets:[{name:FIRST,breed:'Calico',id:'pet',reason:null}],playerSetting:{usesCustomServer:custom,subscribe(){}},
   handlers:{file:async()=>({data:Buffer.from(buildPet()).toString('base64')})}});
  await f.api.open('rehome');
  f.all().find(n=>n.attributes.role==='option').fire('click');
  f.all().find(n=>n.dataset.rehomingShare).checked=shared;
  f.buttons().find(b=>b.textContent==='rehome.next').fire('click');
  await t.waitFor(()=>assert.ok(f.texts().some(text=>text.startsWith(shared?'rehome.confirmShare':'rehome.confirmPrivate'))));
  const notice=f.texts().find(text=>text.startsWith('rehome.recovery'));
  assert.equal(notice,key==='rehome.recoveryHours'?key+JSON.stringify({hours}):key??undefined);
 }
});
test('an offer shows each attached file before it sends the pet',async t=>{
 const model=buildPet(),pet={name:FIRST,breed:'Calico',id:'pet',reason:null};
 const file={folder:'textures',name:'Coat.bmp',bytes:Uint8Array.of(1,2,3)};
 const requests=[],files=Promise.withResolvers();
 let collecting=false;
 const f=page(SHARING,{pets:[pet],attachments:{collect:()=>{collecting=true;return files.promise;}},
  handlers:{file:async()=>({data:Buffer.from(model).toString('base64')}),surrender:async()=>true},
  post:(path,body)=>{requests.push(body);return{};}});
 await f.api.open('rehome');
 f.all().find(n=>n.attributes.role==='option').fire('click');
 f.all().find(n=>n.dataset.rehomingShare).checked=true;
 const confirm=()=>f.buttons().find(b=>b.textContent.startsWith('rehome.yes')&&!b.disabled);
 f.buttons().find(b=>b.textContent==='rehome.next').fire('click');
 // Portrait hashing can span several event-loop turns. Hold the file list until the dialog asks for it.
 await t.waitFor(()=>assert.ok(collecting));
 assert.equal(confirm(),undefined);assert.deepEqual(requests,[]);
 files.resolve([file]);
 await t.waitFor(()=>assert.ok(confirm()));
 assert.ok(f.all().some(n=>n.textContent.includes(file.name)));assert.deepEqual(requests,[]);
 confirm().fire('click');
 await t.waitFor(()=>assert.equal(f.kind(),'done'));
 assert.equal(requests.length,1);
 assert.deepEqual(requests[0].files,[{folder:file.folder,name:file.name,data:'AQID'}]);
});

test('the button opens the adoption list with a separate return action',async()=>{
 const pet={id:'a'.repeat(24),name:FIRST,breed:'Calico',species:'cat'};
 const f=page(SHARING,{listed:[pet],timers:[]});
 await f.api.open('choose');
 assert.equal(f.kind(),'looking');assert.equal(f.overlay().children[0].attributes['aria-label'],'rehome.lookingTitle');
 assert.deepEqual(f.fetched,['/api/rehoming/pets']);
 assert.deepEqual(f.buttons().map(b=>b.textContent),['rehome.chooseReturn','rehome.meet','rehome.cancel']);
 const row=f.all().find(n=>n.attributes.role==='option');
 assert.ok(f.doc.activeElement===row);assert.equal(f.buttons()[1].disabled,true);
 row.fire('click');assert.equal(f.buttons()[1].disabled,false);
 f.choice('rehome').fire('click');await f.settle();
 assert.equal(f.kind(),'rehome');assert.equal(f.doc.root.children.length,1);
 assert.deepEqual(f.fetched,['/api/rehoming/pets'],'switching does not claim the selected pet');
 f.api.close();await f.api.open('choose');f.buttons().at(-1).fire('click');assert.equal(f.kind(),null);
 await f.api.open('choose');const escape=f.overlay().fire('keydown',{key:'Escape'});assert.equal(escape.prevented,true);assert.equal(f.kind(),null);
});
test('the same left footer slot switches lists without claiming or returning a pet',async()=>{
 const pending=Promise.withResolvers();
 const f=page(SHARING,{handlers:{snapshot:()=>pending.promise}});
 const opening=f.api.open('choose');
 const swap=kind=>{
  const button=f.choice(kind);
  assert.ok(button===f.buttons()[0]);assert.equal(button.style.marginRight,'auto');
  assert.equal(button.disabled,false);button.fire('click');
 };
 swap('rehome');assert.equal(f.kind(),'rehome');assert.equal(f.choice('adopt').textContent,'rehome.lookingTitle');
 assert.equal(f.all().find(n=>n.dataset.rehomingShare).disabled,true);
 swap('adopt');assert.equal(f.kind(),'looking');
 pending.resolve({available:true,room:true,pets:[],breeds:[]});await opening;await f.settle();
 swap('rehome');await f.settle();assert.ok(f.texts().includes('rehome.none'));
 swap('adopt');await f.settle();assert.ok(f.texts().includes('rehome.lookingNone'));
 assert.deepEqual(f.fetched,Array(3).fill('/api/rehoming/pets'));
 for(const config of [{},{...SHARING,disabled:['adoption.looking_for_home']},{...SHARING,hidden:['adoption.looking_for_home']}]){
  const local=page(config);await local.api.open('choose');
  assert.equal(local.kind(),'rehome');assert.equal(local.choice('adopt'),undefined);
 }
});
test('both pet lists open with their final panels and fill the same list after the roster arrives',async()=>{
 const pet={id:'a'.repeat(24),name:FIRST,breed:'Calico',species:'cat',reason:null};
 for(const [config,kind] of [[SHARING,'looking'],[{},'rehome']]){
  const pending=Promise.withResolvers();
  const f=page(config,{listed:[pet],handlers:{snapshot:()=>pending.promise}});
  const opening=f.api.open('choose');
  const find=role=>f.all().find(n=>n.attributes.role===role);
  const dialog=find('dialog'),list=find('listbox'),side=find('group'),cancel=f.buttons().at(-1);
  assert.equal(f.kind(),kind);assert.ok(list&&side);assert.equal(list.attributes['aria-busy'],'true');
  assert.ok(f.texts().includes('rehome.loading'));assert.equal(find('option'),undefined);
  assert.equal(f.buttons().at(-2).disabled,true);assert.equal(cancel.textContent,'rehome.cancel');
  cancel.focus();
  pending.resolve({available:true,room:true,pets:[pet],breeds:['Calico']});await opening;
  assert.ok(dialog===find('dialog')&&list===find('listbox')&&side===find('group'));
  assert.equal(list.attributes['aria-busy'],'false');assert.equal(find('option').parentElement,list);
  assert.ok(!f.texts().includes('rehome.loading'));assert.ok(f.doc.activeElement===cancel);
 }
});
test('returning stays available while the list loads and a late response leaves that dialog alone',async()=>{
 const pending=Promise.withResolvers();
 let first=true;
 const f=page(SHARING,{handlers:{snapshot:async()=>{if(first){first=false;return pending.promise;}return{available:true,pets:[]};}}});
 const loading=f.api.open('choose');
 assert.equal(f.kind(),'looking');assert.ok(f.texts().includes('rehome.loading'));
 f.choice('rehome').fire('click');await f.settle();assert.equal(f.kind(),'rehome');
 pending.resolve({available:true,room:true,breeds:[]});await loading;
 assert.equal(f.kind(),'rehome');assert.ok(f.texts().includes('rehome.none'));
});
test('the empty, full and offline list all offer the return action',async()=>{
 for(const [info,note] of [[{room:true},'rehome.lookingNone'],[{room:false},'rehome.error.slots'],[null,'rehome.error.network']]){
  const f=page(SHARING,{handlers:{snapshot:async()=>{if(!info)throw Error('network');return{available:true,breeds:[],...info};}}});
  await f.api.open('choose');assert.equal(f.kind(),'looking');assert.ok(f.texts().includes(note));
  assert.ok(f.doc.activeElement===f.choice('rehome'));assert.equal(f.buttons().at(-1).textContent,'rehome.ok');
  f.choice('rehome').fire('click');await f.settle();assert.equal(f.kind(),'rehome');
 }
});
test('the list obeys disabled actions and shows the reason for a disabled return button',async()=>{
 const f=page({...SHARING,disabled:['adoption.rehome']});await f.api.open('choose');
 const blocked=f.choice('rehome');assert.equal(blocked.disabled,true);
 const desc=f.all().find(n=>n.id===blocked.attributes['aria-describedby']);assert.equal(desc.textContent,'rehome.chooseUnavailable');
 assert.ok(f.doc.activeElement===f.buttons().at(-1));blocked.fire('click');await f.settle();assert.equal(f.kind(),'looking');
 const g=page({...SHARING,disabled:['adoption.looking_for_home']});await g.api.open('choose');
 assert.equal(g.kind(),'rehome');assert.deepEqual(g.fetched,[]);
 const h=page({...SHARING,disabled:['adoption']});await h.api.open('choose');assert.equal(h.kind(),null);
});
test('with one use offered the button goes straight to it, as before; with none nothing opens',async()=>{
 const off=page({});await off.api.open('choose');await off.settle();assert.equal(off.kind(),'rehome','no sharing on the server: Rehome a Pet at once');assert.deepEqual(off.fetched,[]);
 const hidden=page({...SHARING,hidden:['adoption.looking_for_home']});await hidden.api.open('choose');await hidden.settle();assert.equal(hidden.kind(),'rehome');
 const adopt=page({...SHARING,hidden:['adoption.rehome']});await adopt.api.open('choose');await adopt.settle();assert.equal(adopt.kind(),'looking');assert.equal(adopt.choice('rehome'),undefined);assert.deepEqual(adopt.fetched,['/api/rehoming/pets']);
 const none=page({hidden:['adoption.rehome']});await none.api.open('choose');await none.settle();assert.equal(none.kind(),null);
});
test('a listed pet is asked for when the player rests on its row, once; a failed answer is asked for again; the picture is bounded',async()=>{
 const A='a'.repeat(24),B='b'.repeat(24),C='c'.repeat(24),file=buildPet(),block=Buffer.from(file.subarray(file.length-(PICTURE.length+4+40+25920+5024))).toString('base64'),timers=[],failing=new Set([A]);
 const listed=[A,B,C].map((id,i)=>({id,name:[FIRST,SECOND,THIRD][i],breed:'Calico',species:'cat'})),facts={age:3,female:true,fixed:false,pregnant:false,born:false,date:1,purebred:true,noPregnancyLine:false};
 const f=page(SHARING,{listed,timers,preview:path=>failing.has(path.split('/')[4])?{status:503,error:'Rehomed pet storage is unavailable'}:{id:path.split('/')[4],species:'cat',breed:'Calico',since:1650000000,facts,picture:path.includes(C)?'A'.repeat(4*Math.ceil((15+4+65536)/3)+4):block}});
 await f.api.open('adopt');await f.settle();assert.equal(f.kind(),'looking');
 const options=()=>f.all().filter(n=>n.attributes.role==='option'),side=()=>f.all().find(n=>n.dataset.rehomingSide),flat=n=>n.textContent+n.children.map(flat).join(''),info=()=>flat(f.all().find(n=>n.dataset.rehomingInfo)),picture=()=>f.all().find(n=>n.tag==='canvas').dataset.rehomingPicture;
 const previews=()=>f.fetched.filter(path=>path.endsWith('/preview')).map(path=>path.split('/')[4][0]),meet=()=>f.buttons().find(b=>b.textContent==='rehome.meet'),run=async()=>{timers.shift().run();await f.settle();await f.settle();};
 assert.equal(options().length,3);assert.equal(info(),'rehome.panelHint');assert.equal(picture(),'none');assert.equal(meet().disabled,true);assert.deepEqual(previews(),[],'nothing is asked for until a row is shown');
 // Passing over a row asks for nothing; resting on one asks once.
 options()[1].fire('click');assert.equal(side().dataset.rehomingLoaded,'false');assert.equal(info(),'rehome.loading');assert.deepEqual(timers.map(t=>t.ms),[150]);assert.equal(meet().disabled,false,'the pet can be met before its details arrive');
 options()[2].fire('click');await run();assert.deepEqual(previews(),[],'the player had moved on from the first row shown');
 await run();assert.deepEqual(previews(),['c']);assert.equal(side().dataset.rehomingLoaded,'true');assert.equal(info(),'Breed:Calicorehome.waitingSince'+new Date(1650000000000).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}));
 assert.equal(picture(),'none','a picture block longer than any the readers allow is not decoded');
 options()[1].fire('click');await run();assert.deepEqual(previews(),['c','b']);assert.equal(picture(),'pet');assert.equal(f.all().find(n=>n.dataset.rehomingName).textContent,'rehome.pet'+JSON.stringify({name:SECOND,breed:'Calico'}));
 options()[2].fire('click');options()[1].fire('click');assert.equal(timers.length,0);assert.deepEqual(previews(),['c','b'],'kept for the dialog: a pet seen is not asked for again');assert.equal(side().dataset.rehomingLoaded,'true');
 // A failed answer shows why, leaves the pet choosable, and is asked for again when the row is shown again.
 options()[0].fire('click');await run();assert.deepEqual(previews(),['c','b','a']);assert.equal(info(),'rehome.error.network');assert.equal(picture(),'none');assert.equal(meet().disabled,false);
 failing.clear();options()[1].fire('click');options()[0].fire('click');await run();assert.deepEqual(previews(),['c','b','a','a']);assert.ok(info().startsWith('Breed:Calico'));assert.equal(picture(),'pet');
 f.api.close();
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
// The game's wording of a listed pet's facts: the Petz Profile's own template (exe string 0x1bdd) and strings (0x1bdf..0x1be8),
// as the original has them, filled by the port's code with stand-ins for the C library calls.
const PROFILE_STRINGS={0x1bdd:'  Owner:\t\t%s\r\n  Breed:\t\t%s\r\n  Gender:\t\t%s\r\n  %s\t%s\r\n  Age:\t\t%s\r\n  %s:    \t%s\r\n  MatchStatus:\t%s\r\n  %s\t%s\r\n  Happy Pet Certificate Earned: %s\r\n\r\nMini Games Results:\r\nObstacle Course:\t\t%d / %d\r\nMr Bonez:\t\t%d / %d\r\nMr Knight:\t\t%d / %d\r\nPrairie Dogs:\t\t%d / %d\r\nScarab Crunch:\t\t%d / %d\r\n\r\n',
 0x1c02:'unknown',0x1bdf:'Adopted:',0x1be0:'Born:\t',0x1be1:'Spayed',0x1be2:'Neutered',0x1be3:'unknown/mixed',0x1be4:'Female',0x1be5:'Male',0x1be6:'Yes',0x1be7:'No',0x1be8:'Pregnant:'};
function wording(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>{const r=heap.hostServices.allocateNativePetConstruction(n);heap.bytes(r).fill(0);return r;},ansi=s=>{const r=alloc(s.length+1);heap.bytes(r).set(enc(s));return r;};
 const cstr=v=>{const e=v.indexOf(0);return String.fromCharCode(...v.subarray(0,e<0?v.length:e));},labels=alloc(16);
 // Shell labels 66a948: dog words at +0 (adopted) and +4 (born), cat words at +8 and +c.
 ['Puppy Pup Dog Elder','Newborn Puppy Dog Elder','Kitten Kit Cat Elder','Newborn Kitten Cat Elder'].forEach((text,i)=>heap.writePointer(labels,i*4,ansi(text)));
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>({field518:{}}),global66a948:labels,
  loadStringA:(_module,id,out,n)=>{const text=PROFILE_STRINGS[id];assert.ok(text!==undefined,'string '+id.toString(16));assert.ok(text.length<n);out.fill(0);out.set(enc(text));return text.length;},
  sprintf:(out,format,...args)=>{let i=0;const text=cstr(format).replace(/%[sd]/g,spec=>spec==='%s'?cstr(args[i++]):String(args[i++]));assert.equal(i,args.length,'every argument is used');out.set(enc(text+'\0'));return text.length;},
  localtime:time=>{const d=new Date(new DataView(time.buffer,time.byteOffset,4).getInt32(0,true)*1000),tm=new Uint8Array(36),v=new DataView(tm.buffer);v.setInt32(12,d.getUTCDate(),true);v.setInt32(16,d.getUTCMonth(),true);v.setInt32(20,d.getUTCFullYear()-1900,true);return tm;}};
 return{heap,describe:createNativeRehomingOperations(world,{manager:null,filesystem:null,run:()=>{}}).describe};
}
test('the game words a listed pet\'s facts with the Petz Profile\'s own template and strings, and gives out only the lines about the pet',()=>{
 const f=wording(),facts={age:3,female:true,fixed:true,pregnant:false,born:false,date:1650000000,purebred:true,noPregnancyLine:false};
 assert.deepEqual(f.describe({species:'cat',breed:'Calico',facts}),{rows:[['Breed:','Calico'],['Gender:','Female'],['Adopted:','April 15, 2022'],['Age:','Kitten'],['Spayed:','Yes'],['Pregnant:','No']]});
 assert.deepEqual(f.describe({species:'dog',breed:'Scottie',facts:{...facts,age:40,female:false,fixed:false,born:true,purebred:false}}).rows,[['Breed:','unknown/mixed'],['Gender:','Male'],['Born:','April 15, 2022'],['Age:','Elder'],['Neutered:','No']],'a male has no pregnancy line; a pet with a known parent was born');
 assert.deepEqual(f.describe({species:'cat',breed:'Calico',facts:{...facts,date:0}}).rows[2],['Adopted:','unknown']);
 assert.deepEqual(f.describe({species:'cat',breed:'Calico',facts:{...facts,pregnant:true,age:12}}).rows.slice(3),[['Age:','Cat'],['Spayed:','Yes'],['Pregnant:','Yes']]);
 assert.deepEqual(f.describe({species:'cat',breed:'Calico',facts:{...facts,age:6,noPregnancyLine:true}}).rows.slice(3),[['Age:','Kit'],['Spayed:','Yes']],'no pregnancy line where the profile shows none');
 for(const rows of [f.describe({species:'cat',breed:'Calico',facts}).rows])assert.ok(rows.every(([label])=>!/Owner|MatchStatus|Certificate|Course/.test(label)),'owner, MatchStatus, certificate and mini-games are not given out');
 // Facts are another computer's answer: anything but the expected shapes gives nothing.
 for(const bad of [null,{},{species:'pig',breed:'Calico',facts},{species:'cat',breed:'',facts},{species:'cat',breed:'Ca\nlico',facts},{species:'cat',breed:'x'.repeat(256),facts},{species:'cat',breed:'Calico'},{species:'cat',breed:'Calico',facts:{...facts,age:101}},
  {species:'cat',breed:'Calico',facts:{...facts,age:1.5}},{species:'cat',breed:'Calico',facts:{...facts,female:1}},{species:'cat',breed:'Calico',facts:{...facts,date:2**31}},{species:'cat',breed:'Calico',facts:{...facts,noPregnancyLine:undefined}}])assert.equal(f.describe(bad),null,JSON.stringify(bad));
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0},'the scratch storage is released');
});

test('disabling Rehome closes its panel and prevents opening or contacting any server',async()=>{
 let change;
 const setting={enabled:true,subscribe(fn){change=fn;}};
 const f=page(SHARING,{playerSetting:setting});
 await f.api.open('choose');assert.equal(f.kind(),'looking');
 f.fetched.length=f.calls.length=0;
 setting.enabled=false;change(false);
 assert.equal(f.kind(),null);
 for(const kind of ['choose','adopt','rehome'])await f.api.open(kind);
 assert.deepEqual(f.fetched,[]);assert.deepEqual(f.calls,[]);
 setting.enabled=true;change(true);await f.api.open('adopt');
 assert.deepEqual(f.fetched,['/api/rehoming/pets']);
});

test('both Adoption Center Rehome halves read player and server settings live on every press',()=>{
 let on=false,sharedOn=false;const opened=[];
 const actor=sprite(),api=createNativeAdoptionRehome({getShlGlobals:()=>({})},{
  policy:createUiAvailability({}),playerEnabled:()=>on,shared:()=>sharedOn,open:k=>opened.push(k)
 });
 api.layout(actor.execution);
 const click=x=>{api.input(actor,x,300,true,false,false,()=>{});api.input(actor,x,300,false,true,false,()=>{});};
 click(460);click(530);assert.deepEqual(opened,[]);
 on=true;click(460);click(530);assert.deepEqual(opened,['rehome']);
 sharedOn=true;click(460);click(530);assert.deepEqual(opened,['rehome','adopt','rehome']);
 on=false;click(460);click(530);assert.deepEqual(opened,['rehome','adopt','rehome']);
});

test('a custom Rehome pool can be selected on a site without a local pool and reset during play',async()=>{
 let changed;
 const setting={enabled:true,usesCustomServer:true,serverUrl:'https://custom.example',
  subscribe(){},subscribeServer(fn){changed=fn;}};
 const f=page({},{playerSetting:setting});
 await f.api.open('choose');
 assert.equal(f.kind(),'looking');
 assert.equal(f.choice('rehome').disabled,false);
 assert.deepEqual(f.fetched,[],'custom server requests bypass the same-origin transport');
 setting.usesCustomServer=false;setting.serverUrl='https://game.example';changed(setting.serverUrl);
 assert.equal(f.kind(),null);
 await f.api.open('adopt');assert.equal(f.kind(),null);
 await f.api.open('choose');assert.equal(f.kind(),'rehome');
 assert.deepEqual(f.fetched,[]);
});
