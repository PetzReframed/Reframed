import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_PLAYPEN_AREA_TABLES} from '../../web/petz/native-playpen-area-tables.js';
import {switchLocalFiles} from '../../web/petz/browser-local-files-live.js';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {prepareBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {createFileManagerFolders} from '../../web/shared/browser-file-manager-folders.js';
import {createNativeContentSwitch} from '../../web/petz/native-content-switch.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';
import {createBrowserHexSettings} from '../../web/petz/browser-hex-options.js';
import {TEST_PETS} from './test-pets.js';

async function fixture(hexAllowed,storage){
 const {doc,add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container),writes=[];
 const pets=[TEST_PETS.maleCat,TEST_PETS.femaleCat,TEST_PETS.secondFemaleCat].map(({name,breed})=>({name,breed,file:name+'.pet',kind:'cat',size:100,place:'case'}));
 const owner={
  snapshot:async()=>({pets,failed:[],folders:[],mounted:[],hex:{options:{enablePaletteSwaps:true,defaultPalette:'Blue',unlockPalette:false},palettes:['Blue','Green'],pets:[{name:pets[0].file.toLowerCase(),options:{}},{name:pets[1].file,options:{defaultPalette:'Missing'}}]}}),
  hexApply:async(name,options)=>{writes.push({name,options});},
 };
 const panel=createBrowserLocalFilesPanel({container,storage,hexAllowed,game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 await panel.open();
 const field=key=>view.one('[data-pet-hex='+key+']');
 const set=(key,value)=>{const select=field(key);select.value=value;select.fire('change');};
 return {doc,view,panel,owner,writes,pets,field,set};
}

test('Toyz and Clothes offer separate persistent palette choices without pets in the roster',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 let available=['Blue','Gold'];
 const load=()=>createBrowserHexSettings({storage,palettes:()=>available});
 let settings=load();
 const folders=[['toyz','Ball.toy'],['clothes','Hat.clo']].map(([id,name])=>({id,originals:[{name,size:100}]}));
 const owner={snapshot:async()=>({pets:[],failed:[],mounted:[],folders,hex:settings.petSnapshot([])}),
  itemPalette:(...args)=>settings.itemApply(...args)};
 const panel=createBrowserLocalFilesPanel({container,storage,game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 async function choose(id,name,before,after,control='item-palette'){
  view.folder(id).click();view.openBase();view.row(name).click();
  const field=view.one('[data-'+control+'='+id+']');
  assert.equal(field.value,before);
  field.value=after;field.fire('change');await localFilesIdle(view);
 }
 await panel.open();
 await choose('toyz','Ball.toy','','Blue');
 await choose('clothes','Hat.clo','','Gold');
 panel.close();available=['Gold'];settings=load();await panel.open();
 assert.deepEqual(settings.petSnapshot([]).items,{'toyz/ball.toy':'Blue','clothes/hat.clo':'Gold'});
 await choose('toyz','Ball.toy',':same','Gold','addballz-palette');
 await choose('clothes','Hat.clo',':same','','addballz-palette');
 panel.close();settings=load();await panel.open();
 assert.deepEqual(settings.petSnapshot([]).items,{'toyz/ball.toy':'Blue','clothes/hat.clo':'Gold','addballz/toyz/ball.toy':'Gold','addballz/clothes/hat.clo':''});
 await choose('toyz','Ball.toy','Gold',':same','addballz-palette');
 await choose('clothes','Hat.clo','',':same','addballz-palette');
 await choose('toyz','Ball.toy','Blue','');
 assert.deepEqual(load().petSnapshot([]).items,{'clothes/hat.clo':'Gold'});
 assert.throws(()=>settings.itemApply('toyz','Hat.clo','Gold'),/Invalid/);
 assert.throws(()=>settings.itemApply('clothes','Hat.clo','Absent'),/Invalid/);
 panel.close();
});

test('Move to Petz sends just the selected returned file to the main Petz folder',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const {name}=TEST_PETS.maleCat,file=name+'.pet',pet={name,file,kind:'cat',size:50},returned=[pet],pets=[];
 const tree=createFileManagerFolders({storage,game:'petz'}),category=tree.category('petz');
 category.assign(file,category.create('','Old'));
 const owner={snapshot:async()=>({pets,returned,failed:[],folders:[],mounted:[]}),
  async pets(action,request){
   assert.equal(action,'restore');assert.deepEqual(request,{file});
   pets.push(returned.pop());return {ok:true,file,name};
  }};
 const panel=createBrowserLocalFilesPanel({container,storage,game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 await panel.open();
 const crumbs=()=>view.all('[data-file-crumb]').map(item=>item.textContent);
 view.one('[data-file-home]').click();
 assert.equal(view.one('[data-file-shortcut=returned]'),null);
 assert.equal(view.folder('returned'),null);
 view.one('[data-file-shortcut=petz]').click();
 assert.equal(view.folder('returned').textContent,'Returned (1)');
 view.row('Returned').click();
 assert.equal(view.button('Delete').disabled,true);
 view.row('Returned').fire('keydown',{key:'Enter'});
 assert.deepEqual(crumbs(),['My Files','Petz','Returned']);
 view.one('[data-file-nav=up]').click();
 assert.deepEqual(crumbs(),['My Files','Petz']);
 view.one('[data-file-nav=back]').click();
 assert.deepEqual(crumbs(),['My Files','Petz','Returned']);
 const move=view.button('Move to Petz');
 assert.equal(move.disabled,true);view.row(file).click();assert.equal(move.disabled,false);
 move.click();await localFilesIdle(view);
 assert.deepEqual(view.names(),[]);
 assert.equal(view.folder('returned').textContent,'Returned');
 view.one('[data-file-nav=up]').click();
 assert.equal(move.style.visibility,'hidden');assert.equal(move.disabled,true);assert.ok(view.row(file));panel.close();
});

test('Returned Petz confirms deletion separately from the matching active file',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const {name}=TEST_PETS.maleCat,file=name+'.pet',pet={name,file,kind:'cat',size:50},returned=[pet];
 const owner={snapshot:async()=>({pets:[pet],returned,failed:[],folders:[],mounted:[]}),
  async pets(action,request){
   if(action==='read')return {ok:true,bytes:new Uint8Array(pet.size)};
   if(action==='restoreReturned'){
    assert.deepEqual(request,{file,bytes:new Uint8Array(pet.size)});
    returned.push(pet);return {ok:true};
   }
   assert.equal(action,'remove');assert.deepEqual(request,{file,returned:true});
   returned.pop();return {ok:true,name:file};
  }};
 const panel=createBrowserLocalFilesPanel({container,bin:createRecycleBin('files',memoryIndexedDB()),pets:{deletion:{}},game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 await panel.open();
 view.folder('returned').click();view.row(file).click();view.button('Delete').click();
 assert.match(view.question().text,/returned copy/);
 view.question().buttons[1].click();assert.equal(returned.length,1);
 view.button('Delete').click();view.question().buttons[0].click();await localFilesIdle(view);
 assert.equal(returned.length,0);assert.deepEqual(view.names(),[]);
 view.folder('recycle').click();view.row(file).click();view.row(file).fire('keydown',{key:'Enter'});await localFilesIdle(view);
 assert.deepEqual(returned,[pet]);assert.deepEqual(view.names(),[]);
 view.folder('petz').click();assert.ok(view.row(file));
 panel.close();
});

test('Petz folder switches restore individual choices without opening Hex Options',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const tree=createFileManagerFolders({game:'petz',storage}).category('petz'),group=tree.create('','Group');
 const files=[TEST_PETS.maleCat,TEST_PETS.femaleCat].map(p=>p.name+'.pet');
 for(const file of files)tree.assign(file,group);
 const {view,panel,owner}=await fixture(undefined,storage);
 const live=createNativeContentSwitch({});
 owner.switch=request=>switchLocalFiles(request,{contentSwitch:live,localFilePets:async(action,off)=>{
  assert.equal(action,'switchPets');live.set(off);return {ok:true};
 }});
 const off=()=>JSON.parse(values.get('petz-port.local-files-off')??'{}').off??[];
 const toggle=async name=>{view.tick(name).click();await localFilesIdle(view);};
 view.row('Group').click();view.row('Group').click();
 await toggle(files[0]);
 assert.equal(view.row(files[0]).getAttribute('aria-expanded'),'false');
 assert.equal(view.tick(files[0]).getAttribute('aria-checked'),'false');
 assert.equal(live.has('petz',files[0]),true);
 view.row(files[0]).fire('keydown',{key:' '});await localFilesIdle(view);
 assert.equal(view.tick(files[0]).getAttribute('aria-checked'),'true');
 assert.equal(live.has('petz',files[0]),false);
 await toggle(files[0]);
 view.row(files[0]).click();assert.ok(view.one('[data-local-files-details]'));
 view.folder('petz').click();await toggle('Group');
 assert.deepEqual(off(),files.map(file=>'petz\\'+file.toLowerCase()).sort());
 panel.close();await panel.open();await toggle('Group');
 assert.deepEqual(off(),['petz\\'+files[0].toLowerCase()]);
 panel.close();
});

test('a host can restrict Hex Options while leaving ordinary pet selection available',async()=>{
 const {panel,pets,view}=await fixture(()=>false);
 const file=pets[0].file;view.row(file).click();
 assert.equal(view.row(file).getAttribute('aria-selected'),'true');
 assert.equal(view.one('[data-local-files-details]'),null);
 panel.close();
});

test('Petz rows expand for eligible files only and keep file shortcuts out of the palette controls',async()=>{
 const {doc,view,panel,pets,field}=await fixture(),[first,second,other]=pets;
 const row=()=>view.row(first.file);
 assert.equal(row().getAttribute('aria-expanded'),'false');
 row().focus();row().click();
 const details=view.one('[data-local-files-details]');
 assert.equal(row().getAttribute('aria-controls'),details.id);assert.equal(row().getAttribute('aria-expanded'),'true');
 assert.equal(row().getAttribute('aria-pressed'),'true');assert.equal(doc.activeElement,row());
 assert.equal(row().parentElement.children[row().parentElement.children.indexOf(row())+1],details);
 assert.equal(details.querySelectorAll('select').length,6);
 const palette=field('defaultPalette');assert.equal(palette.children[0].textContent,'Inherit From Pet, Breed Or Default');
 palette.focus();for(const key of ['ArrowDown','Home','Delete','Enter'])assert.equal(palette.fire('keydown',{key}).defaultPrevented,false);
 assert.equal(doc.activeElement,palette);assert.equal(view.question(),null);
 row().focus();row().click();assert.equal(row().getAttribute('aria-expanded'),'false');
 view.row(second.file).click();assert.equal(field('defaultPalette').children.at(-1).textContent,'Missing (Unavailable)');
 view.row(other.file).click();assert.equal(view.one('[data-local-files-details]'),null);assert.equal(view.row(other.file).getAttribute('aria-expanded'),null);
 panel.close();
});

test('palettes inherit, while iris textures and transparency switch on and off for one pet',async()=>{
 const {view,panel,pets,writes,field,set}=await fixture(),[first,second]=pets;
 view.row(first.file).click();
 set('defaultPalette','');set('enablePaletteSwaps','false');
 assert.equal(field('defaultPalette').disabled,true);
 set('enablePaletteSwaps',field('enablePaletteSwaps').children[0].value);
 assert.equal(field('defaultPalette').disabled,false);
 set('defaultPalette',field('defaultPalette').children[0].value);
 assert.deepEqual(writes.map(row=>row.options),[{defaultPalette:''},{defaultPalette:'',enablePaletteSwaps:false},{defaultPalette:''},{}]);
 assert.ok(writes.every(row=>row.name===first.file));
 for(const key of ['texturedIrises','enableTransparency']){
  assert.equal(field(key).value,'false');
  assert.deepEqual(field(key).children.map(e=>e.value).sort(),['false','true']);
  set(key,'true');assert.deepEqual(writes.at(-1),{name:first.file,options:{[key]:true}});
  set(key,'false');assert.deepEqual(writes.at(-1),{name:first.file,options:{}});
 }
 view.row(second.file).click();set('texturedIrises','true');
 assert.deepEqual(writes.at(-1),{name:second.file,options:{defaultPalette:'Missing',texturedIrises:true}});
 panel.close();
});

test('a pet inherits Reframed fields separately and clearing one ball restores its shared opacity',async()=>{
 const {view,panel,pets,writes,owner}=await fixture(),initial=await owner.snapshot();
 initial.hex.options.reframed={heads:3,headX:75,opacity:{0:50}};
 owner.snapshot=async()=>initial;
 panel.close();await panel.open();
 view.row(pets[0].file).click();
 const field=key=>view.one('[data-reframed-hex='+key+']');
 const set=(key,value)=>{const box=field(key);box.value=value;box.fire('change');};
 set('part','heads');
 assert.equal(field('heads').placeholder,'Inherit (3)');assert.equal(field('headX').placeholder,'Inherit (75)');
 set('heads','1');set('headX','0');
 assert.deepEqual(writes.at(-1).options,{reframed:{heads:1,headX:0}});
 set('headX','');assert.deepEqual(writes.at(-1).options,{reframed:{heads:1}});
 set('part','opacity');assert.equal(field('opacity').placeholder,'Inherit (50)');
 set('opacity','0');assert.deepEqual(writes.at(-1).options,{reframed:{heads:1,opacity:{0:0}}});
 view.button('Clear Ball').click();assert.equal(field('opacity').placeholder,'Inherit (50)');
 set('part','heads');view.button('Inherit').click();assert.deepEqual(writes.at(-1).options,{});
 assert.ok(writes.every(row=>row.name===pets[0].file));
 panel.close();
});

test('sound folder changes use the saved pet key or breed container and preserve other assignments',async()=>{
 const {panel,pets,view,owner}=await fixture();
 const snapshot=await owner.snapshot(),key='1'.repeat(32),name='Voices.pzsound';
 snapshot.hex.pets[0].key=key;
 const file=pets[0].breed+'.cat';
 snapshot.folders=[{id:'catz',originals:[{name:file,size:220}]}];
 snapshot.petSounds={folders:[name],pets:{},breeds:{}};
 owner.snapshot=async()=>snapshot;
 owner.setPetSounds=async updates=>Object.assign(snapshot.petSounds,updates);
 panel.close();await panel.open();
 const select=async(group,value)=>{
  const field=view.one('[data-sound-folder='+group+']');
  assert.equal(field.children[1].textContent,'Voices');
  field.value=value;field.fire('change');await localFilesIdle(view);
 };
 view.row(pets[0].file).click();await select('pets',name);
 assert.equal(snapshot.petSounds.pets[key],name);
 view.folder('breeds').click();view.folder('catz').click();view.openBase();view.row(file).click();await select('breeds',name);
 assert.equal(snapshot.petSounds.breeds['Catz/'+file],name);
 view.folder('petz').click();view.row(pets[0].file).click();await select('pets','');
 assert.deepEqual(snapshot.petSounds.pets,{});
 assert.equal(snapshot.petSounds.breeds['Catz/'+file],name);
 panel.close();
});

test('Sounds lists original recordings by species and breed and links a saved pet to the same folder',async()=>{
 const {panel,pets,view,owner}=await fixture();
 const snapshot=await owner.snapshot(),key='1'.repeat(32),id='game:Catz/Alley Cat.cat';
 snapshot.hex.pets[0].key=key;
 snapshot.petSounds={folders:[id],pets:{},breeds:{}};
 owner.snapshot=async()=>snapshot;
 const list='Sounds root path=ptzfiles\\cat\nac\\sounds\\AC_BREED00.wav\n';
 owner.petSounds=async()=>({originals:[{id,list:{name:'ACSND.txt',size:list.length},clips:[{name:'AC_BREED00.wav',size:13538}]}]});
 owner.previewSound=async(bank,name)=>{assert.equal(bank,id);assert.equal(name,'ACSND.txt');return list;};
 owner.setPetSounds=async updates=>Object.assign(snapshot.petSounds,updates);
 panel.close();await panel.open();
 view.folder('sounds').click();view.openBase();
 for(const name of ['Catz','Alley Cat']){view.row(name).click();view.row(name).click();}
 assert.deepEqual(view.names(),['ACSND.txt','AC_BREED00.wav']);
 view.row('ACSND.txt').click();await localFilesIdle(view);
 assert.equal(view.one('[data-sound-list]').value,list);
 assert.equal(view.all('[data-sound-preview]').length,1);
 assert.equal(view.one('[data-file-nav=newFolder]').disabled,true);
 view.folder('petz').click();view.row(pets[0].file).click();
 const choice=view.one('[data-sound-folder=pets]');
 assert.equal(choice.children[1].textContent,'Base Game / Catz / Alley Cat');
 choice.value=id;choice.fire('change');await localFilesIdle(view);
 assert.equal(snapshot.petSounds.pets[key],id);
 panel.close();
});

test('a folder import identifies the rejected member in File Manager',async()=>{
 const {panel,view}=await fixture();
 view.folder('sounds').click();
 const file=new File(['bad'],'voice.wav');
 Object.defineProperty(file,'webkitRelativePath',{value:'Custom/voice.wav'});
 view.upload([file]);await localFilesIdle(view);
 assert.equal(view.results()[0].name,'Custom/voice.wav');
 assert.match(view.results()[0].text,/Custom\/voice\.wav/);
 panel.close();
});

test('a rejected sound row identifies the list and the failing line',async()=>{
 const {panel,view}=await fixture();
 view.folder('sounds').click();
 const file=new File(['Sounds root path=resource\\dogz\\app\ncall.wav\n../other.wav\n'],'appsnd.txt');
 Object.defineProperty(file,'webkitRelativePath',{value:'app/appsnd.txt'});
 view.upload([file]);await localFilesIdle(view);
 assert.equal(view.results()[0].name,'app/appsnd.txt');
 assert.match(view.results()[0].text,/line 3/i);
 panel.close();
});

test('a sound folder stays under the pointer on the first click and opens its WAVs on the second',async()=>{
 const {add,doc}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const played=[],closed=[];
 doc.defaultView.AudioContext=class{
  resume(){}
  decodeAudioData(bytes){return new Uint8Array(bytes);}
  createBufferSource(){return{connect(){},start(){played.push(this);}};}
  close(){closed.push(this);}
 };
 const wav=new Uint8Array(48),header=new DataView(wav.buffer);
 for(const [at,n] of [[0,0x46464952],[4,40],[8,0x45564157],[12,0x20746d66],[16,16],[20,65537],[24,22050],[28,22050],[32,524289],[36,0x61746164],[40,4]])header.setUint32(at,n,true);
 const list='Sounds root path=ptzfiles\\cat\nVoices\\call.wav\nVoices\\purr.wav';
 const pack=await prepareBrowserPetSoundFolder('Voices',[new File([wav],'call.wav'),new File([wav],'purr.wav'),new File([list],'VoicesSnd.txt')]);
 const key='sounds\\voices.pzsound',row={folder:'sounds',name:pack.name,key,id:'packed',size:pack.bytes.length};
 let reads=0;
 const store={list:async()=>[row],read:async id=>{assert.equal(id,key);reads++;return pack;},close(){}};
 const panel=createBrowserLocalFilesPanel({container,openStore:async()=>store,game:()=>null});
 await panel.open();view.folder('sounds').click();
 const folder=view.row('Voices');
 folder.fire('click',{detail:1,timeStamp:100});
 assert.equal(folder,view.row('Voices'));
 assert.equal(folder.getAttribute('aria-selected'),'true');
 assert.equal(reads,0);
 folder.fire('click',{detail:2,timeStamp:630});
 await localFilesIdle(view);
 assert.deepEqual(view.names(),['VoicesSnd.txt','call.wav','purr.wav']);
 assert.equal(view.one('[aria-current=page]').textContent,'Voices');
 view.row('VoicesSnd.txt').click();await localFilesIdle(view);
 const text=view.one('[data-sound-list]');
 assert.equal(text.value,list);
 assert.equal(text.readOnly,true);
 assert.equal(view.all('[data-sound-preview]').length,2);
 assert.equal(played.length,0);
 const [first,second]=view.all('[data-sound-preview]');
 assert.equal(first.getAttribute('aria-label'),'Play call.wav');
 first.click();first.click();first.click();
 await localFilesIdle(view);
 assert.equal(played.length,1);
 assert.deepEqual(played[0].buffer,wav);
 assert.equal(first.getAttribute('aria-label'),'Stop call.wav');
 second.click();
 await localFilesIdle(view);
 assert.equal(played.length,2);
 assert.equal(closed.length,2);
 assert.equal(first.getAttribute('aria-label'),'Play call.wav');
 played[1].onended();
 assert.equal(second.getAttribute('aria-label'),'Play purr.wav');
 second.click();
 view.one('[data-file-nav=up]').click();
 await localFilesIdle(view);
 assert.equal(played.length,2);
 assert.equal(closed.length,4);
 view.row('Voices').click();
 view.row('Voices').fire('keydown',{key:'Enter'});
 assert.deepEqual(view.names(),['VoicesSnd.txt','call.wav','purr.wav']);
 assert.equal(reads,1);
 view.one('[data-sound-preview]').click();await localFilesIdle(view);
 panel.close();
 assert.equal(closed.length,5);
});

test('Pigz and Bunnyz have separate Sounds folders and retain their saved module selections',async()=>{
 const {panel,pets,view,owner}=await fixture();
 const snapshot=await owner.snapshot(),key='1'.repeat(32);
 const pig='game:Dogz/Pig.dog',bunny='game:Catz/Bunny.cat';
 const folders=['game:Catz/Alley Cat.cat',bunny,'game:Dogz/Bulldog.dog',pig];
 snapshot.hex.pets[0].key=key;
 snapshot.petSounds={folders,pets:{[key]:bunny},breeds:{}};
 owner.snapshot=async()=>snapshot;
 owner.petSounds=async()=>({originals:folders.map(id=>({id,clips:[{name:id.slice(10,-4)+'.wav',size:100}]}))});
 owner.setPetSounds=async updates=>Object.assign(snapshot.petSounds,updates);
 panel.close();await panel.open();
 const open=name=>{view.row(name).click();view.row(name).click();};
 for(const [species,breed] of [['Catz','Alley Cat'],['Dogz','Bulldog'],['Pigz','Pig'],['Bunnyz','Bunny']]){
  view.folder('sounds').click();view.openBase();
  assert.deepEqual(view.names(),['Catz','Dogz','Pigz','Bunnyz']);
  open(species);assert.deepEqual(view.names(),[breed]);
  open(breed);assert.deepEqual(view.names(),[breed+'.wav']);
 }
 view.folder('petz').click();view.row(pets[0].file).click();
 const choice=view.one('[data-sound-folder=pets]');
 assert.equal(choice.value,bunny);
 assert.deepEqual(choice.children.slice(-2).map(o=>o.textContent),['Base Game / Pigz / Pig','Base Game / Bunnyz / Bunny']);
 choice.value=pig;choice.fire('change');await localFilesIdle(view);
 assert.equal(snapshot.petSounds.pets[key],pig);
 panel.close();
});

test('Hosts groups visitors by room and restores only the hosts that room disabled',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const originals=[{room:'arabia',breed:'Mutt',name:'mt-arabhost.lnz'},{room:'arabia',breed:'Siamese',name:'si-arabhost.lnz'},{room:'circus',breed:'Russian Blue',name:'rb-circhost.lnz'}];
 const live=createNativeContentSwitch({});
 const owner={snapshot:async()=>({pets:[],mounted:[],failed:[],folders:[{id:'hostz',originals}]}),
  switch:({off,disableFolder})=>{
   if(disableFolder)return live.disableFolder(disableFolder);
   live.set(off);return {ok:true};
  }};
 const panel=createBrowserLocalFilesPanel({container,storage,game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 const toggle=async name=>{view.tick(name).click();await localFilesIdle(view);};
 await panel.open();view.folder('hostz').click();view.openBase();
 assert.deepEqual(view.names(),['Arabia','Circus']);
 view.row('Arabia').click();view.row('Arabia').click();
 assert.deepEqual(view.names(),originals.slice(0,2).map(row=>row.name));
 const row=view.row(originals[0].name);
 assert.equal(row.querySelector('[data-column=name]').textContent,'Mutt');
 assert.equal(row.querySelector('[data-column=type]').textContent,'Host');
 const active=()=>originals.map(row=>!live.has('hostz',row.name));
 row.click();view.tick(originals[1].name).fire('click',{ctrlKey:true});
 assert.deepEqual(active(),[true,true,true]);
 const space=async()=>{view.row(originals[1].name).fire('keydown',{key:' '});await localFilesIdle(view);};
 await space();assert.deepEqual(active(),[false,false,true]);
 await space();assert.deepEqual(active(),[true,true,true]);
 view.row(originals[0].name).click();
 await toggle(originals[1].name);
 view.one('[data-file-nav=up]').click();await toggle('Arabia');
 assert.deepEqual(active(),[false,false,true]);
 await toggle('Arabia');assert.deepEqual(active(),[true,false,true]);
 view.row('Arabia').click();view.row('Circus').fire('click',{ctrlKey:true});
 await toggle('Circus');assert.deepEqual(active(),[false,false,false]);
 assert.equal(view.tick('Arabia').dataset.localFilesCheck,'false');
 assert.equal(view.tick('Circus').dataset.localFilesCheck,'false');
 view.row('Arabia').click();
 await toggle('Arabia');assert.deepEqual(active(),[true,false,false]);
 await toggle('Circus');assert.deepEqual(active(),[true,false,true]);
 panel.close();
});

test('a refused live Petz switch keeps the folder enabled and leaves storage unchanged',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const tree=createFileManagerFolders({game:'petz',storage}).category('petz'),group=tree.create('','Group');
 tree.assign(TEST_PETS.maleCat.name+'.pet',group);
 const {view,panel,owner}=await fixture(undefined,storage);
 owner.switch=async()=>({ok:false,code:'other'});
 view.tick('Group').click();await localFilesIdle(view);
 assert.equal(view.status().dataset.code,'off-other');
 assert.equal(view.tick('Group').getAttribute('aria-checked'),'true');
 assert.equal(values.has('petz-port.local-files-off'),false);
 panel.close();
});

test('Playpen wallpaper switches update the selected tile and preserve individual choices under Base Game',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const originals=['Bricks.bmp','Plain.bmp','Logo.bmp'].map(name=>({name,size:100}));
 const shown=[],run=fn=>fn(),encode=name=>new TextEncoder().encode(name+'\0');
 const world={global66a820:{field0:NATIVE_PLAYPEN_AREA_TABLES.root,field32a:encode('Playpen')},
  getShlGlobals:()=>({}),getNativeRuntimeMemory:()=>({bytes:()=>encode('Bricks')}),
  loadNativePlaypenBackground4ae1b0:()=>shown.push(live.has('wallpapers','Bricks.bmp')?'Logo':'Bricks')};
 const live=world.nativeContentSwitch=createNativeContentSwitch(world);
 const owner={snapshot:async()=>({pets:[],failed:[],mounted:[],folders:[{id:'wallpapers',originals}]}),
  switch:request=>switchLocalFiles(request,{world,contentSwitch:live,afterAutosave:run,busy:()=>false})};
 const panel=createBrowserLocalFilesPanel({container,storage,game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 const toggle=async name=>{view.tick(name).click();await localFilesIdle(view);};
 await panel.open({folder:'wallpapers'});view.openBase();
 await toggle('Logo.bmp');assert.deepEqual(live.off,[]);
 await toggle('Bricks.bmp');await toggle('Bricks.bmp');
 await toggle('Plain.bmp');assert.deepEqual(shown,['Logo','Bricks']);
 view.folder('wallpapers').click();await toggle('Base Game');
 assert.deepEqual(live.off.sort(),['wallpapers\\bricks.bmp','wallpapers\\plain.bmp']);
 panel.close();await panel.open({folder:'wallpapers'});await toggle('Base Game');view.openBase();
 assert.deepEqual(live.off,['wallpapers\\plain.bmp']);
 assert.deepEqual(shown,['Logo','Bricks','Logo','Bricks']);
 world.global66a820.field32a=encode('Test Pen');await toggle('Bricks.bmp');
 world.global66a820={field0:{}};await toggle('Bricks.bmp');
 assert.equal(shown.length,4);
 panel.close();
});

test('the Base Game folder restores only its own changes after reopening File Manager',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const originals=['Bell.wav','Horn.wav','tyenchbx_jingle.wav'].map(name=>({name,size:100}));
 const live=createNativeContentSwitch({}),applied=[],run=fn=>fn();
 const owner={snapshot:async()=>({pets:[],failed:[],mounted:[],folders:[{id:'songz',originals}]}),
  switch:request=>switchLocalFiles(request,{contentSwitch:live,afterAutosave:run,busy:()=>false,debugPause:{run},saveBoundary:{run},
   localFilesRuntime:async()=>({switchFiles:async(folder,off)=>{applied.push([folder,off]);}})})};
 const panel=createBrowserLocalFilesPanel({container,storage,game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 await panel.open();view.folder('songz').click();view.openBase();
 view.tick('Bell.wav').click();await localFilesIdle(view);
 assert.deepEqual(applied,[['songz',['songz\\bell.wav']]]);
 view.folder('songz').click();
 view.tick('Base Game').click();await localFilesIdle(view);
 assert.equal(view.tick('Base Game').getAttribute('aria-checked'),'false');
 assert.deepEqual(JSON.parse(values.get('petz-port.local-files-off')).off,['songz\\bell.wav','songz\\horn.wav']);
 panel.close();await panel.open();view.folder('songz').click();
 view.tick('Base Game').click();await localFilesIdle(view);view.openBase();
 assert.equal(view.tick('Bell.wav').getAttribute('aria-checked'),'false');
 assert.equal(view.tick('Horn.wav').getAttribute('aria-checked'),'true');
 assert.equal(view.tick('tyenchbx_jingle.wav').getAttribute('aria-checked'),'true');
 panel.close();
});

test('a parent switch includes nested files but preserves an independently disabled child',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const tree=createFileManagerFolders({game:'petz',storage}).category('songz');
 const parent=tree.create('','Music'),child=tree.create(parent,'Quiet');
 tree.assign('Bell.wav',parent);tree.assign('Horn.wav',child);
 const rows=['Bell.wav','Horn.wav'].map(name=>({name,folder:'songz',key:name,size:100}));
 const panel=createBrowserLocalFilesPanel({container,storage,running:()=>false,openStore:async()=>({list:async()=>rows,close(){}})});
 const off=()=>JSON.parse(values.get('petz-port.local-files-off')??'{}').off??[];
 const toggle=async name=>{view.tick(name).click();await localFilesIdle(view);};
 await panel.open();view.folder('songz').click();
 await toggle('Music');assert.deepEqual(off(),['songz\\bell.wav','songz\\horn.wav']);
 await toggle('Music');assert.deepEqual(off(),[]);
 view.row('Music').click();view.row('Music').click();await toggle('Quiet');
 view.folder('songz').click();await toggle('Music');await toggle('Music');
 assert.deepEqual(off(),['songz\\horn.wav']);
 panel.close();
});
