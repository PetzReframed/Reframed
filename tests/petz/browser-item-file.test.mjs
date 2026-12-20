import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {inspectItemFile,itemResources,stockItemById,ItemFileError} from '../../web/petz/browser-item-file.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from '../../web/petz/native-item-code-evidence.js';
import {readItemModule,customBreedSha256} from '../../web/petz/custom-breed-file.js';
import {gameFilesAvailable,gameFiles} from './game-files.mjs';

const ball='Auto-Rolling Ball.toy',antlers='Antlers.clo';
const refusal=code=>error=>error instanceof ItemFileError&&error.code===code;
const row=(bytes,type,name)=>readItemModule(bytes).resources.find(r=>r.type===type&&(!name||r.name===name));
function changeText(bytes,kind,from,to){
 const resource=row(bytes,kind),text=new TextDecoder('latin1').decode(bytes.subarray(resource.offset,resource.offset+resource.size));
 const start=text.indexOf(from);
 assert.ok(start>=0);
 assert.equal(from.length,to.length);
 bytes.set(new TextEncoder().encode(to),resource.offset+start);
}
function alias(original,id,initial='Z'){
 const bytes=original.slice(),d=new DataView(bytes.buffer);
 const block=row(bytes,'6','63'),record=row(bytes,'10','1003');
 let offset=block.offset;
 for(let index=992;index<1001;index++)offset+=2+2*d.getUint16(offset,true);
 // Keep the length of the name so offsets stay the same in this fixture.
 d.setUint16(offset+2,initial.charCodeAt(0),true);
 d.setInt32(record.offset+68,id,true);
 return bytes;
}

// A minimal resource directory exercises the reader in asset-free CI.
// Only the test program fingerprint and the synthetic CLZ digest are
// substituted. IDs and resource keys use the two actual game catalogs.
function garmentModule(t,name,definition){
 const legacy=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Clothes/'+name);
 const bytes=Buffer.alloc(2048);
 const u16=(at,n)=>bytes.writeUInt16LE(n,at),u32=(at,n)=>bytes.writeUInt32LE(n,at);
 u16(0,0x5a4d);u32(60,128);u32(128,0x4550);u16(132,0x14c);u16(134,2);
 u16(148,224);u16(152,0x10b);u32(244,16);u32(264,8192);u32(268,1024);
 for(const [entry,key,rva,offset,size] of [[376,'.text',4096,512,512],[416,'.rsrc',8192,1024,1024]]){
  bytes.write(key,entry);
  u32(entry+8,size);u32(entry+12,rva);u32(entry+16,size);u32(entry+20,offset);
 }
 const wide=(at,s)=>{u16(at,s.length);return at+2+bytes.write(s,at+2,'utf16le');};
 const stem=name.slice(0,-4),key=legacy.key.toUpperCase();
 wide(1424,'CLZ');wide(1440,key);
 wide(wide(1554,stem),legacy.key);
 u32(1664,1);u32(1664+68,legacy.id);u32(1664+72,legacy.flags);
 bytes.write(definition,1792);
 u16(1036,1);u16(1038,2);
 const resources=[[0x80000190,0x800001a0,768,definition.length],[6,63,512,32+2*(stem.length+key.length)],[10,1003,640,76]];
 resources.forEach(([type,name,offset,size],i)=>{
  const child=64+64*i,leaf=256+16*i;
  u32(1040+8*i,type);u32(1044+8*i,0x80000000+child);
  u16(1024+child+14,1);u32(1024+child+16,name);u32(1024+child+20,0x80000000+child+32);
  u16(1024+child+46,1);u32(1024+child+48,1033);u32(1024+child+52,leaf);
  u32(1024+leaf,8192+offset);u32(1028+leaf,size);
 });
 const synthetic={...legacy,sha256:customBreedSha256(bytes.subarray(512,1024)),
  visualHashes:{['CLZ:'+key]:customBreedSha256(Buffer.from(definition))}};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 return bytes;
}
const flat=(slot,color,anchor=49)=>'[Flat Clothing]\r\n; slot\r\n'+slot+'\r\nend\r\n'+anchor+' '+color+' 19 0 -1 1 0 -1\r\nend\r\nend\r\nend\r\n';
const garmentRows=(info,text)=>[{type:'CLZ',name:info.key.toUpperCase(),language:'1033',bytes:Buffer.from(text)}];

test('Petz 4 IDs resolve to the corresponding Petz 5 garment and only exact stock data can fall back',t=>{
 const name='Clown Pants.clo',bytes=garmentModule(t,name,flat('Pant',19));
 const info=inspectItemFile(name,bytes);
 assert.equal(info.source,'Petz 4');
 assert.equal(info.id,15013);
 assert.equal(info.replaces,name);
 const originals=garmentRows(info,flat('Pant',19,50)),fallback=[];
 assert.deepEqual(itemResources(info,bytes,originals,row=>fallback.push(row)),[]);
 assert.deepEqual(fallback,[{type:'CLZ',name:'CLOT_PANTSPOLKA'}]);
 changeText(bytes,'CLZ','49','48');
 assert.throws(()=>itemResources(info,bytes,originals),refusal('appearance'));
});

test('Petz 4 long pants preserve edited colors in the Petz 5 slot',t=>{
 const name='Elephant Pants.clo',bytes=garmentModule(t,name,flat('Pant',19));
 const info=inspectItemFile(name,bytes),originals=garmentRows(info,flat('Pant_Long',19));
 changeText(bytes,'CLZ','19','29');
 const [resource]=itemResources(info,bytes,originals);
 assert.equal(new TextDecoder().decode(resource.bytes),flat('Pant_Long',29));
});

test('Petz 4 closet frames use the converted dimensions for their unpacked offsets',async()=>{
 const {encodeSprite,filmstripSprite,validateToySprite,scan}=await import('../../web/petz/browser-item-sprites.js');
 const pixels=Uint8Array.of(15,16,17,0,18,19,20,0);
 const frames=[0,4].map(at=>({x:0,y:0,width:3,height:1,block:{at,stride:4}}));
 const groups=[{name:'AwayA',frames}],original=new Uint8Array(encodeSprite(pixels,groups));
 encodeSprite(pixels,groups,original);
 const header=Buffer.alloc(92);
 header.writeUInt32LE(101);header.writeUInt16LE(2,4);header.writeUInt16LE(2,6);header.writeUInt16LE(1,8);
 for(const at of [12,52]){header.writeInt16LE(2,at+4);header.writeInt16LE(1,at+6);}
 header.write('AwayA',28);header.writeUInt32LE(4,84);header.writeUInt32LE(4,88);
 const sprite=filmstripSprite(original,header,pixels);
 const second=scan(sprite)[0].frames[1].record;
 assert.equal(second[16],2);
 second[16]=1;
 assert.throws(()=>validateToySprite(original,sprite,true));
});

test('A custom garment can use its own slot, species anchors and connected balls',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const name='Arrow Hat.clo';
 const base='[Add Clothing]\nHat2\nend\n100 100 60\n-24 0 0 0 20 35 0 0 1 5 -1\nend\nend\n';
 const model='[Add Clothing]\nShirt\n\n\\art\\textures\\hair6.bmp 1\nend\n110 104 60\n'+
  '#2.A\n-50 0,20,0 -1 -1 1 0 -1 -3 -1\n#1\n-6 0 20 0 -1 -1 1 0 -1 -3 -1\n##\n'+
  '0, 4, 8, 0, 90, 0, -1, 0, -1, 15, 0\nend\n0 1 0 -1 25 25 100 100 -1 -1\nend\n';
 const bytes=garmentModule(t,name,model);
 changeText(bytes,'CLZ','90','70');
 const stock=inspectItemFile(name,bytes);
 assert.throws(()=>itemResources(stock,bytes,garmentRows(stock,base)),refusal('appearance'));
 const custom=alias(bytes,30001),info=inspectItemFile(name,custom);
 const resources=file=>itemResources(info,file,garmentRows(info,base));
 const [edit]=resources(custom);
 assert.equal(edit.type,'CLZ');
 for(const species of ['cat','dog']){
  const outfit=decodeClothingDefinition({bytes:edit.bytes,species,resolveTexture:()=>null});
  assert.equal(outfit.category,1);
  assert.deepEqual(outfit.addedBalls.map(ball=>ball.parent),[species==='dog'?-50:-6,0]);
  assert.equal(outfit.addedBalls[1].color,70);
  assert.deepEqual(outfit.lines[0].slice(0,2),[0,1]);
 }
 for(const [from,to] of [
  ['Shirt','Other'],['#2.A','#2.B'],['#1\n','##\n'],['-50','-99'],['-6 ','87 '],
  ['hair6.bmp 1','hair6.bmp 2'],['110 104 60','110 104 00'],['0, 4','1, 4'],['15, 0','15, 1'],['0 1 0 -1','0 2 0 -1'],['0 1 0 -1','0 0 0 -1']
 ]){
  const invalid=new Uint8Array(custom);
  changeText(invalid,'CLZ',from,to);
  assert.throws(()=>resources(invalid),refusal('appearance'),to);
 }
});

test('File Manager publishes toys and clothing while the game is running',async()=>{
 const {localFileFolder,localFileNeedsBreedTools}=await import('../../web/petz/browser-local-files-types.js');
 for(const folder of ['toyz','clothes']){
  assert.equal(localFileFolder(folder).live,true);
  assert.equal(localFileFolder(folder).offer,true);
 }
 assert.ok(localFileNeedsBreedTools('Ball.toyz',Uint8Array.of(77,90)));
});

test('a busy game leaves a clothing replacement available to retry and keeps the previous file',async t=>{
 const {createBrowserLocalFilesPanel}=await import('../../web/petz/browser-local-files-panel.js');
 const {localFilesDocument,localFilesWindowView,localFilesIdle}=await import('../shared/local-files-window-dom.mjs');
 const name='Clown Pants.clo',bytes=garmentModule(t,name,flat('Pant',19));
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 let file=null,busy=true;
 const store={list:async()=>file?[file]:[],read:async()=>file,close(){},remove:async()=>{file=null;},
  put:async entry=>{file={...entry,key:'clothes\\'+name.toLowerCase(),size:entry.bytes.length,id:customBreedSha256(entry.bytes)};}};
 const game={snapshot:async()=>({pets:[],mounted:[],folders:[{id:'clothes',originals:[{name}]}],failed:[]}),
  sync:async entry=>entry.checkItem?{verified:true}:{applied:!busy}};
 const bin=createRecycleBin('files',memoryIndexedDB());
 const panel=createBrowserLocalFilesPanel({container,bin,game:()=>game,openStore:async()=>store});
 await panel.open({folder:'clothes'});
 async function replace(){
  view.upload([new File([bytes],name)]);
  await localFilesIdle(view);
  assert.equal(view.question()?.kind,'replace');
  view.question().buttons[0].click();await localFilesIdle(view);
 }
 await replace();assert.equal(file,null);
 busy=false;await replace();assert.ok(file);
 const initial=file.id;
 busy=true;changeText(bytes,'CLZ','19','29');
 await replace();assert.equal(file.id,initial);
 for(const retry of [false,true]){
  busy=!retry;
  view.row(name).click();view.button('Delete').click();
  view.question().buttons[0].click();await localFilesIdle(view);
  if(!retry){assert.equal(view.status().dataset.code,'busy');assert.equal(file.id,initial);}
  assert.deepEqual((await bin.list()).map(row=>row.name),retry?[name]:[]);
 }
 assert.equal(file,null);
 panel.close();
});

test('item import refuses broken or unrelated files before using the template library',()=>{
 assert.throws(()=>inspectItemFile('file.toy',new Uint8Array(513)),refusal('file'));
 assert.throws(()=>inspectItemFile('file.cat',new Uint8Array()),refusal('file'));
 assert.equal(stockItemById(10001).templateId,'Toyz/'+ball);
});

test('item imports use the original behavior with validated visual resources',{skip:!gameFilesAvailable},async t=>{
 const [original,garment]=gameFiles('Resource/Toyz/'+ball,'Resource/Clothes/'+antlers);
 const stock=inspectItemFile('Downloaded.toy',original);
 assert.equal(stock.name,ball);
 assert.equal(stock.id,10001);
 assert.equal(stock.replaces,ball);
 assert.equal(stock.source,'Petz 5');
 assert.deepEqual(itemResources(stock,original,original),[]);

 await t.test('File Manager checks the upload, keeps the original catalog row and registers a separate edited toy',async()=>{
  const {loadLocalBreedTools,identifyLocalFile,checkLocalFile}=await import('../../web/petz/browser-local-files-types.js');
  const {createBrowserLocalFilesRuntime}=await import('../../web/petz/browser-local-files-runtime.js');
  const {createBrowserRuntimeFilesystem}=await import('../../web/petz/browser-runtime-filesystem.js');
  const {createNativeResourceModuleRegistry,registerNativeResourceModules}=await import('../../web/petz/native-texture-resources.js');
  const {createNativeToyModulePlatform}=await import('../../web/petz/native-starter-toy-module-platform.js');
  const {NATIVE_TOY_RESOURCE_INVENTORY}=await import('../../web/petz/native-toy-resource-inventory.js');
  await loadLocalBreedTools();
  const template=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===stock.templateId);
  const resources=readItemModule(original).resources.map(metadata=>({
   metadata:{...metadata,container:template.container},bytes:original.slice(metadata.offset,metadata.offset+metadata.size)
  }));
  const registry=createNativeResourceModuleRegistry(),modules=registerNativeResourceModules(registry,[{module:template,resources}]);
  const platform=createNativeToyModulePlatform({provider:{modules,moduleRegistry:registry},resourceRoot:'.\\Resource',
   factory:{getProcAddress:(_,name)=>name==='GetSprite'}},[template]);
  const replacement=original.slice();
  changeText(replacement,'LNZ','251','161');
  const custom=alias(original,14999);
  changeText(custom,'LNZ','251','131');
  const files=[replacement,custom].map((bytes,i)=>{
   const found=identifyLocalFile(ball,bytes);
   const {folder,name}=found;
   assert.equal(folder,'toyz');
   assert.equal(checkLocalFile(folder,name,bytes).info.source,'Petz 5');
   return {folder,name,key:folder+'\\'+name.toLowerCase(),id:String(i),bytes,size:bytes.length};
  });
  assert.equal(identifyLocalFile(ball+'z',custom).name,files[1].name);
  const filesystem=createBrowserRuntimeFilesystem({currentDirectory:'C:\\Petz',files:[{path:stock.path,bytes:original}]});
  const open=async()=>({records:()=>({rows:files,damaged:[]}),read:key=>files.find(f=>f.key===key),close(){}});
  const runtime=createBrowserLocalFilesRuntime({filesystem,registry,open,readSync:null,keeper:{later(){}}});
  const checked=await runtime.sync({folder:'toyz',name:files[1].name,checkItem:custom});
  assert.equal(checked.verified,true);
  const snapshot=await runtime.start();
  assert.deepEqual(snapshot.failed,[]);
  assert.deepEqual(snapshot.folders.find(f=>f.id==='toyz').originals.map(row=>row.name),[ball]);
  assert.deepEqual(snapshot.mounted.map(f=>[f.source,f.itemId]),[['Petz 5',10001],['Petz 5',14999]]);
  for(const file of files){
   const {hostServices:host}=registry;
   const module=platform.hostServices.loadLibraryA('.\\Resource\\Toyz\\'+file.name);
   const handle=host.loadResource(module,host.findResource(module,'BALL_A1','LNZ'));
   const edit=row(file.bytes,'LNZ');
   assert.deepEqual(host.lockResource(handle),file.bytes.slice(edit.offset,edit.offset+edit.size));
   host.freeResource(handle);
   platform.hostServices.freeLibrary(module);
  }
 });

 await t.test('the upload result and reopened Toyz and Clothes rows show the source game',async()=>{
  const {createBrowserLocalFilesPanel}=await import('../../web/petz/browser-local-files-panel.js');
  const {localFilesDocument,localFilesWindowView,localFilesIdle,shownText}=await import('../shared/local-files-window-dom.mjs');
  const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
  const rows=new Map();
  const store={list:async()=>[...rows.values()],read:async key=>rows.get(key),close(){},
   async put(file){const key=file.folder+'\\'+file.name.toLowerCase();rows.set(key,{...file,key,id:key,size:file.bytes.length});}};
  const owner={snapshot:async()=>({pets:[],mounted:[],folders:[],failed:[]})};
  const panel=createBrowserLocalFilesPanel({container,game:()=>owner,openStore:async()=>store});
  await panel.open();
  const files=[new File([alias(original,14998)],'Alternate.toy'),new File([alias(garment,30001)],'Alternate.clo')];
  view.upload(files);
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(row=>row.kind),['added','added']);
  for(const line of view.results())assert.match(line.text,/Petz 5 · ID /);
  panel.close();
  await panel.open();
  for(const {folder,name} of rows.values()){
   view.folder(folder).click();
   assert.match(shownText(view.row(name)),/Petz 5/);
   view.row(name).click();
   assert.match(view.status().textContent,/Petz 5 · ID /);
  }
  // An updated download can have a different filename. Keep the installed
  // path for saved toys and outfits, and ask before replacing either one.
  const names=[...rows.values()].map(r=>r.name);
  const updated=[new File([alias(original,14998,'Y')],'Update.toy'),new File([alias(garment,30001,'Y')],'Update.clo')];
  view.upload(updated);
  await localFilesIdle(view);
  assert.equal(view.question()?.kind,'replace');
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(row=>[row.name,row.kind]),names.map(name=>[name,'replaced']));
  assert.equal(rows.size,2);
  // A different ID using the same download name must leave both copies.
  view.upload([new File([alias(original,14997)],'Alternate.toy')]);
  await localFilesIdle(view);
  assert.equal(view.question(),null);
  assert.equal(rows.size,3);
  const {checkLocalFile}=await import('../../web/petz/browser-local-files-types.js');
  assert.deepEqual([...rows.values()].map(file=>checkLocalFile(file.folder,file.name,file.bytes).info.id),[14998,30001,14997]);
  panel.close();
 });

 await t.test('the record ID distinguishes replacements from copies retaining the original name',()=>{
  const replaced=inspectItemFile('Renamed.toy',alias(original,stock.id));
  assert.equal(replaced.name,ball);
  assert.equal(replaced.replaces,ball);
  const copy=original.slice();
  new DataView(copy.buffer).setInt32(row(copy,'10','1003').offset+68,14999,true);
  assert.equal(inspectItemFile('Alternate.toy',copy).name,'Alternate.toy');
  assert.equal(inspectItemFile(ball,copy).name,'Auto-Rolling Ball (14999).toy');
 });

 await t.test('a new toy can change paint colors without importing script changes',()=>{
  const bytes=alias(original,14999);
  changeText(bytes,'LNZ','251','131');
  bytes[row(bytes,'SCP').offset]^=1;
  const info=inspectItemFile('Uploaded.toy',bytes);
  assert.equal(info.name,'Zuto-Rolling Ball.toy');
  assert.equal(info.templateId,'Toyz/'+ball);
  assert.equal(info.id,14999);
  assert.equal(info.originalId,stock.id);
  assert.equal(info.replaces,null);
  const edits=itemResources(info,bytes,original);
  assert.deepEqual(edits.map(({type,name})=>[type,name]),[['LNZ','BALL_A1']]);
  const originals=readItemModule(original).resources.filter(r=>r.type==='LNZ')
   .map(r=>({...r,bytes:original.subarray(r.offset,r.offset+r.size)}));
  assert.deepEqual(itemResources(info,bytes,originals),edits);
  const before=edits[0].bytes.slice();
  bytes.fill(0);
  assert.deepEqual(edits[0].bytes,before);
 });

 await t.test('renaming internal keys still applies edits to the original game resource',()=>{
  const bytes=alias(original,14999);
  const section=readItemModule(bytes).sections.find(row=>row.name==='.rsrc');
  const data=Buffer.from(bytes.buffer,section.offset,section.rawSize);
  for(const key of ['Ball_A1','BALL_A1']){
   const word=Buffer.from(key,'utf16le');
   let offset=data.indexOf(word);
   assert.ok(offset>=0);
   while(offset>=0){
    data[offset]=88;
    offset=data.indexOf(word,offset+word.length);
   }
  }
  changeText(bytes,'LNZ','130,','190,');
  assert.equal(row(bytes,'LNZ').name,'XALL_A1');
  const info=inspectItemFile('Renamed.toy',bytes);
  assert.deepEqual(itemResources(info,bytes,original).map(r=>r.name),['BALL_A1']);
 });

 await t.test('moving the resource section preserves the item identity and edited graphics',()=>{
  const {sections}=readItemModule(original),offset=sections.find(s=>s.name==='.rsrc').offset;
  const bytes=new Uint8Array(original.length+512);
  bytes.set(original.subarray(0,offset));
  bytes.set(original.subarray(offset),offset+512);
  const d=new DataView(bytes.buffer),pe=d.getUint32(60,true),table=pe+24+d.getUint16(pe+20,true);
  sections.forEach((s,i)=>{if(s.offset>=offset)d.setUint32(table+i*40+20,s.offset+512,true);});
  changeText(bytes,'LNZ','130,','190,');
  assert.deepEqual(inspectItemFile(ball,bytes),stock);
  assert.equal(itemResources(stock,bytes,original)[0].type,'LNZ');
 });

 await t.test('a toy can replace paint with a solid model without changing its animation skeleton',()=>{
  const lnz=row(original,'LNZ');
  const model=['[Num Ballz]','1','[Key Balls]','0','0','0','[Default Scales]','65','65',
   '[Add Ball]','0 10 -12 0 120 0 0 0 0 2 20','1 0 -12 0 121 0 0 0 0 -1 7',
   '[Linez]','1 2 0 -1 0 0 90 80','[Ballz Info]','142 0 0 0 2 50 8 -1'].join('\n');
  function edit(text){
   const bytes=original.slice();
   bytes.fill(32,lnz.offset,lnz.offset+lnz.size);
   bytes.set(new TextEncoder().encode(text+'\n'),lnz.offset);
   return itemResources(stock,bytes,original);
  }
  const [result]=edit(model);
  assert.equal(result.type,'LNZ');
  assert.equal(new TextDecoder().decode(result.bytes).trim(),model);
  for(const changed of [
   model.replace('0 10 -12','1 10 -12'), // circular parent
   model.replace('1 2 0 -1','1 3 0 -1'), // missing endpoint
   model.replace('1 2 0 -1','1 1 0 -1'),
   model.replace('1 2 0 -1 0 0 90 80',Array(33).fill('1 2 0 -1 0 0 90 80').join('\n')),
   model.replace('1\n[Key Balls]','2\n[Key Balls]'),
   model.replace('8 -1','8 0'), // no texture table
   model.replace('[Linez]','[Move]')
  ])assert.throws(()=>edit(changed),refusal('appearance'));
 });

 await t.test('a clothing clone uses its own ID and the original clothing slot',()=>{
  const bytes=alias(garment,19999);
  changeText(bytes,'CLZ','71','81');
  const info=inspectItemFile('Copy.clo',bytes);
  assert.equal(info.kind,'clothes');
  assert.equal(info.name,'Zntlers.clo');
  assert.equal(info.id,19999);
  assert.equal(info.templateId,'Clothes/'+antlers);
  assert.deepEqual(itemResources(info,bytes,garment).map(row=>row.type),['CLZ']);
 });

 await t.test('closet aliases cannot reuse a reserved ID, change item type or hide from the closet',()=>{
  for(const id of [14000,15001])assert.throws(()=>inspectItemFile(ball,alias(original,id)),refusal('id'));
  const bytes=alias(original,14999);
  new DataView(bytes.buffer).setInt32(row(bytes,'10','1003').offset+72,1,true);
  assert.throws(()=>inspectItemFile(ball,bytes),refusal('closet'));
 });

 await t.test('the item program, template and definition structure must agree',()=>{
  const bytes=original.slice();
  bytes[readItemModule(bytes).sections.find(s=>s.name==='.text').offset]^=1;
  assert.throws(()=>inspectItemFile(ball,bytes),refusal('program'));
  assert.throws(()=>itemResources(stock,original,garment),refusal('identity'));
  const edited=original.slice();
  changeText(edited,'LNZ','Num Ballz','Bad Ballz');
  assert.throws(()=>itemResources(stock,edited,original),refusal('appearance'));
 });
});
