import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeContentSwitch,nativeContentSwitchKey} from '../../web/petz/native-content-switch.js';
import {createUiAvailability,menuControlKey} from '../../web/shared/ui-availability.js';
import {createBrowserGotoSceneListPolicy} from '../../web/petz/browser-goto-scene-list-policy.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserLocalFilesRuntime,listLocalFilesFolder} from '../../web/petz/browser-local-files-runtime.js';
import {LOCAL_FILE_FOLDERS,localFilesOff} from '../../web/petz/browser-local-files-types.js';
// Local Files' check boxes that switch off an offer: the game's side without a game (the real places are checked in
// tests/petz/check_browser_local_files_switches.py). A catalog is an array of rows with the LoadInfo fields the rules read.
const ansi=(text,size=260)=>{const b=new Uint8Array(size);for(let i=0;i<text.length;i++)b[i]=text.charCodeAt(i);return b;};
const row=(path,name)=>({field202:ansi(path),field102:ansi(name,256),field330:ansi(name,256)});
function game({off=null,rooms=[],breeds=[]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell=heap.registerStaticStorage(new Uint8Array(0x800)); //no translated labels (+378 is 0): a label is its name
 const world={...heap.hostServices,getShlGlobals:()=>shell,global66a578:rooms.map(name=>row('\\Resource\\Area\\'+name+'.env',name)),global66a57c:rooms.length,global66a360:null,global66a368:0,
  global66a598:breeds.map(path=>row(path,path.slice(path.lastIndexOf('\\')+1,path.lastIndexOf('.')))),global66a59c:breeds.length,nativePigsBunnies:true};
 return{world,owner:createNativeContentSwitch(world,{off})};
}

test('a game path names its folder of the window and its file, whatever its case and root',()=>{
 assert.equal(nativeContentSwitchKey('\\Resource\\Toyz\\Tennis Ball.toy'),'toyz\\tennis ball.toy');
 assert.equal(nativeContentSwitchKey('C:\\Petz\\RESOURCE\\CLOTHES\\Top Hat.CLO'),'clothes\\top hat.clo');
 assert.equal(nativeContentSwitchKey('\\Resource\\Catz\\Calico.cat'),'catz\\calico.cat');assert.equal(nativeContentSwitchKey('\\Resource\\Pigz\\Pig.pig'),null,'the pig\'s box is the adoptable pigs and bunnies choice, not an offer');
 assert.equal(nativeContentSwitchKey('\\Resource\\Area\\Kitchen.env'),'area\\kitchen.env');
 for(const other of ['\\Resource\\Songz\\Pop.wav','C:\\Petz\\Skinz\\Default.bmp','Ball.toy','\\Ball.toy','\\Resource\\Elsewhere\\Ball.toy'])assert.equal(nativeContentSwitchKey(other),null,other);
});

test('each custom Pigz and Bunnyz offer uses its own folder even with a legacy catalog path',()=>{
 const {world,owner}=game({breeds:['\\Resource\\Catz\\Hares.cat','\\Resource\\Dogz\\Hog.dog','\\Resource\\Catz\\Tabby.cat'],off:['bunnyz\\hares.bunny']});
 Object.assign(world.global66a598[0],{field314:25,field310:0});
 Object.assign(world.global66a598[1],{field314:25,field310:1});
 assert.deepEqual([0,1,2].map(owner.breedOff),[true,false,false]);
 owner.set(['pigz\\hog.pig']);
 assert.deepEqual([0,1,2].map(owner.breedOff),[false,true,false]);
});

test('a deployment rule can be decided while the game runs: the exact key is asked, and hidden is not allowed',()=>{
 const asked=[],policy=createUiAvailability({hidden:['goto.salon'],disabled:['goto.beach'],hiddenNow:key=>{asked.push(key);return key==='goto.kitchen';}});
 assert.equal(policy.hidden('goto.kitchen'),true);assert.equal(policy.allowed('goto.kitchen'),false);assert.equal(policy.hidden('goto.salon'),true);
 assert.equal(policy.hidden('goto.beach'),false);assert.equal(policy.allowed('goto.beach'),false);assert.equal(policy.allowed('goto.back_yard'),true);
 assert.ok(asked.includes('goto.kitchen')&&asked.includes('goto.back_yard')&&!asked.includes('goto'));
 assert.equal(createUiAvailability({hidden:[],hiddenNow:'yes'}).hidden('goto.kitchen'),false,'only a function is a rule');
 // The overflow list of Go To reads the same rule.
 const list=createBrowserGotoSceneListPolicy({hiddenNow:key=>key==='goto.custom_scenes.my_scene'});
 assert.deepEqual(list({dialogId:215,controlId:1256,param:0x36ae,text:'My Scene'}),{key:'goto.custom_scenes.my_scene',hidden:true,disabled:true});
 assert.deepEqual(list({dialogId:215,controlId:1256,param:0x2cea,text:'My Scene'}),{key:'goto.my_scene',hidden:false,disabled:false});
});

test('an unticked room is a hidden Go To row at once; the rooms the game needs never are',()=>{
 const {owner}=game({off:['area\\kitchen.env','area\\family room.env','area\\adoption center.env','toyz\\ball.toy'],rooms:['Adoption Center','Family Room','Kitchen','Salon']});
 assert.equal(owner.hidden(menuControlKey('goto','Kitchen')),true);assert.equal(owner.hidden('goto.salon'),false);
 assert.equal(owner.hidden('goto.family_room'),false,'kept');assert.equal(owner.hidden('goto.adoption_center'),false,'kept');assert.equal(owner.hidden('menu.file.exit'),false);
 assert.equal(owner.refusal({folder:'area',name:'Family Room.env'}),'kept');assert.equal(owner.refusal({folder:'songz',name:'Pop.wav'}),'other','not a folder of offers');
 const version=owner.version;owner.set(['area\\salon.env']);assert.ok(owner.version>version);
 assert.equal(owner.hidden('goto.kitchen'),false);assert.equal(owner.hidden('goto.salon'),true);
 owner.set([]);assert.equal(owner.hidden('goto.salon'),false);assert.equal(owner.size,0);
});

test('a breed that is off is never drawn for the Adoption Center: the rows that are on share the draws evenly',()=>{
 const breeds=['\\Resource\\Dogz\\Bulldog.dog','\\Resource\\Dogz\\Pug.dog','\\Resource\\Catz\\Calico.cat','\\Resource\\Catz\\Tabby.cat'];
 const {owner}=game({breeds});
 assert.deepEqual([0,1,2,3].map(i=>owner.breedOffered(i,4)),[0,1,2,3],'nothing off: the drawn row');assert.equal(owner.breedOff(1),false);
 owner.set(['dogz\\pug.dog','catz\\tabby.cat']);
 assert.deepEqual([0,1,2,3].map(i=>owner.breedOff(i)),[false,true,false,true]);assert.deepEqual([0,1,2,3].map(i=>owner.breedOffered(i,4)),[0,0,2,2]);
 assert.deepEqual([0,1,2].map(i=>owner.breedOffered(i,3)),[0,0,2],'among the first three rows');
 owner.set(breeds.map(nativeContentSwitchKey));assert.deepEqual([0,1,2,3].map(i=>owner.breedOffered(i,4)),[-1,-1,-1,-1],'none on: none comes');
 owner.set(['toyz\\ball.toy']);assert.deepEqual([0,3].map(i=>owner.breedOffered(i,4)),[0,3],'other folders do not count');
 assert.equal(owner.count('toyz'),1);assert.equal(owner.count('catz'),0);assert.equal(owner.pathOff('\\Resource\\Toyz\\Ball.toy'),true);assert.equal(owner.pathOff(ansi('\\Resource\\Toyz\\Bone.toy')),false);
});

test('one folder change keeps the last available breed and all required rooms',()=>{
 const {owner}=game({breeds:['\\Resource\\Catz\\Calico.cat','\\Resource\\Catz\\Tabby.cat']});
 const result=owner.disableFolder({folder:'catz',names:['Calico.cat','Tabby.cat'],off:['songz\\bell.wav']});
 assert.deepEqual(result,{ok:true,off:['songz\\bell.wav','catz\\calico.cat']});
 assert.equal(owner.breedOff(1),false);
 assert.deepEqual(owner.disableFolder({folder:'catz',names:['Tabby.cat']}),{ok:false,code:'breed-last',name:'Tabby.cat'});
 assert.deepEqual(owner.disableFolder({folder:'area',names:['Family Room.env','Outdoors.env']}).off,
  ['songz\\bell.wav','catz\\calico.cat','area\\outdoors.env']);
});

test('a host that is off is asked by its LnZ name; its box is never refused and no file of the game is a host',()=>{
 const {owner}=game({off:['hostz\\mt-arabhost.lnz','area\\kitchen.env'],rooms:['Kitchen','Arabia']});
 assert.equal(owner.has('hostz','mt-arabhost.lnz'),true);assert.equal(owner.has('hostz','MT-ArabHost.lnz'),true,'whatever its case');assert.equal(owner.has('hostz','si-arabhost.lnz'),false);assert.equal(owner.count('hostz'),1);
 assert.equal(owner.refusal({folder:'hostz',name:'si-arabhost.lnz'}),null);
 // Hosts shares the playscenes' folder path: a playscene's file is still a playscene's.
 assert.equal(nativeContentSwitchKey('\\Resource\\Area\\Arabia.env'),'area\\arabia.env');assert.equal(owner.hidden('goto.kitchen'),true);assert.equal(owner.hidden('goto.arabia'),false);
 owner.set([]);assert.equal(owner.has('hostz','mt-arabhost.lnz'),false);
});

test('whatever is unticked, a starting game finds every file of the folders whose boxes switch off an offer',async()=>{
 const folders=LOCAL_FILE_FOLDERS.filter(f=>f.offer===true&&!f.hosts /*Hosts has no files*/),files=folders.flatMap(f=>['One','Two'].map(name=>({path:f.path+'\\'+name+'.bin',bytes:Uint8Array.of(1,2,3)})));
 const fs=createBrowserRuntimeFilesystem({files,directories:['C:\\Petz','C:\\Petz\\Skinz'],currentDirectory:'C:\\Petz'}),off=folders.flatMap(f=>[f.id+'\\one.bin',f.id+'\\two.bin']);
 assert.equal(localFilesOff(off).size,off.length,'the list holds them all');
 const report=await createBrowserLocalFilesRuntime({filesystem:fs,open:async()=>({loadFiles:async()=>({files:[],damaged:[]}),records:async()=>({rows:[],damaged:[]}),close(){}}),off}).start();
 for(const f of folders)assert.deepEqual(listLocalFilesFolder(fs,f.path).map(r=>r.name).sort(),['One.bin','Two.bin'],f.id);
 assert.deepEqual(report.hidden,[]);assert.deepEqual(report.failed,[]);
});
