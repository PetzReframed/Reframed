import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssetTools,changedResources,renderAsset} from '../src/editor-assets.js';
import {identityStrings,readItemModule} from '../../web/petz/custom-breed-file.js';
import {isolateTrialTextureCache} from '../../web/petz/native-texture-sources.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
import {createWorkspace} from '../src/editor-workspace.js';
import {editorInstaller} from '../src/editor-install.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';

function session(template,palette){
 const staged=new Map();
 let serial=0;
 const editor=createAssetTools({
  palette,
  templates:async kind=>template?.kind===kind?[{id:'base',name:template.name,bytes:template.bytes}]:[],
  template:async()=>template.bytes,
  async stage(asset){
   const id='draft-'+serial++;
   staged.set(id,{...asset,assetId:id});
   return {id,name:asset.name,bytes:asset.bytes};
  },
  get:async id=>staged.get(id)
 });
 return {...editor,staged};
}

test('palette colors retain their indices through File Manager and preview',async()=>{
 await loadLocalBreedTools();
 const {call,staged}=session(),colors=Array(256).fill('#010203');
 colors[17]='#80B009';
 const result=await call('create_palette',{name:'Mint',colors});
 const asset=staged.get(result.id);
 assert.deepEqual(result,{id:'draft-0',kind:'palette',name:'Mint.bmp',size:1334});
 assert.equal(checkLocalFile('palettes',result.name,asset.bytes).info.palette,'Mint');
 const {width,height,rgba}=renderAsset(asset);
 assert.deepEqual([width,height],[16,16]);
 assert.deepEqual([...rgba.slice(68,72)],[128,176,9,255]);
 await assert.rejects(call('create_palette',{name:'../bad',colors}));
 await assert.rejects(call('create_palette',{name:'Short',colors:colors.slice(1)}));
 assert.equal(staged.size,1);
});

test('a palette edit copies all untouched game entries without returning the bitmap',async()=>{
 const base=new Uint8Array(1024);
 base.set([29,7,88,0],4);
 const {call,staged}=session(null,async()=>base);
 const result=await call('create_palette',{name:'Two',changes:[{index:2,color:'#3200A9'}]});
 assert.ok(!('bytes' in result));
 assert.deepEqual([...renderAsset(staged.get(result.id)).rgba.slice(4,12)],[88,7,29,255,50,0,169,255]);
 assert.equal(base[8],0);
});

test('indexed texture rows keep orientation, stride and RGB channels',async()=>{
 const {call,staged}=session(),colors={X:'#F80142',O:'#19FF03'};
 const {id}=await call('create_texture',{name:'Pattern',rows:['XOO','OXO'],colors});
 const {width,height,rgba}=renderAsset(staged.get(id));
 assert.deepEqual([width,height],[3,2]);
 assert.deepEqual([...rgba.slice(0,4)],[248,1,66,255]);
 assert.deepEqual([...rgba.slice(12,16)],[25,255,3,255]);
 assert.deepEqual(await call('inspect_asset',{kind:'texture',assetId:id}),
  {kind:'texture',name:'Pattern.bmp',size:1086,installation:'File Manager',width:3,height:2,bits:8});
 await assert.rejects(call('create_texture',{name:'Broken',rows:['X','XX'],colors}));
 await assert.rejects(call('create_texture',{name:'Broken',rows:['?'],colors}));
 await assert.rejects(call('inspect_asset',{kind:'texture',assetId:id,templateId:'base'}));
 assert.equal(staged.size,1);
});

// A data-only x86 PE32 DLL fixture holding one visual resource plus item
// identity (6:63 and 10:1003) and an unused section slot for expanded labels.
function moduleFixture(type,data,{stem='Item',key='Item_1',id=10999,flags=3}={}){
 const strings=new Uint8Array(32+(stem.length*2+key.length)*2),sd=new DataView(strings.buffer);
 let at=0;
 for(let i=0;i<16;i++){
  const value=i===8||i===9?stem:i===10?key:'';
  sd.setUint16(at,value.length,true);at+=2;
  for(const ch of value){sd.setUint16(at,ch.charCodeAt(0),true);at+=2;}
 }
 const block63=strings.subarray(0,at);
 const record=new Uint8Array(76),rd=new DataView(record.buffer);
 rd.setInt32(0,1,true);
 record.set(new TextEncoder().encode('Sprite_'+key).subarray(0,31),4);
 rd.setInt32(68,id,true);
 rd.setInt32(72,flags,true);
 const align=(n,a)=>Math.ceil(n/a)*a;
 const rel63=304,rel1003=align(rel63+block63.length,4),relData=align(rel1003+record.length,4);
 const rsrcSize=align(relData+data.length,512),imageSize=0x1000+align(rsrcSize,4096);
 const bytes=new Uint8Array(512+rsrcSize),d=new DataView(bytes.buffer);
 const w=(offset,value)=>d.setUint16(offset,value,true),u=(offset,value)=>d.setUint32(offset,value,true);
 w(0,0x5a4d);u(60,64);u(64,0x4550);w(68,0x14c);w(70,1);w(84,224);w(86,0x2102);
 w(88,0x10b);u(120,4096);u(124,512);u(144,imageSize);u(148,512);u(180,16);
 u(200,0x1000);u(204,rsrcSize);
 bytes.set(new TextEncoder().encode('.rsrc'),312);
 u(320,rsrcSize);u(324,0x1000);u(328,rsrcSize);u(332,512);u(348,0x40000040);
 // Root: 1 named type + 2 ordinal types (6, 10).
 w(512+12,1);w(512+14,2);
 u(512+16,0x80000000+256);u(512+20,0x80000000+40);
 u(512+24,6);u(512+28,0x80000000+88);
 u(512+32,10);u(512+36,0x80000000+136);
 const entries=[[1,relData,data.length],[63,rel63,block63.length],[1003,rel1003,record.length]];
 entries.forEach(([nameId,rel,len],i)=>{
  const sub=40+i*48,leaf=184+i*16;
  w(512+sub+14,1);u(512+sub+16,nameId);u(512+sub+20,0x80000000+sub+24);
  w(512+sub+24+14,1);u(512+sub+24+16,1033);u(512+sub+24+20,leaf);
  u(512+leaf,0x1000+rel);u(512+leaf+4,len);
 });
 w(512+256,type.length);
 for(let i=0;i<type.length;i++)w(512+258+2*i,type.charCodeAt(i));
 bytes.set(block63,512+rel63);
 bytes.set(record,512+rel1003);
 bytes.set(data,512+relData);
 return bytes;
}
const payloadAt=(bytes,type)=>readItemModule(bytes).resources.find(r=>r.type===type).offset;
const payloadBytes=(bytes,type)=>{const row=readItemModule(bytes).resources.find(r=>r.type===type);return bytes.subarray(row.offset,row.offset+row.size);};

test('embedded bitmap edits retain DIB orientation, stride padding, palette and module layout',async()=>{
 const game=new Uint8Array(1024);
 for(let i=0;i<256;i++)game[4*i]=i;
 const maker=session(undefined,()=>game);
 const image=await maker.call('create_texture',{name:'Original',rows:['aba','bab'],colors:{a:30,b:35}});
 for(const dib of [true,false]){
  const data=maker.staged.get(image.id).bytes.slice(dib?14:0),start=dib?1064:1078;
  if(dib)new DataView(data.buffer).setInt32(8,-2,true);
  data[start+3]=99;
  const bytes=moduleFixture('BMP',data,{stem:'Vest',id:15999}),kind='clothes',resource='1',templateId='base';
  const at=payloadAt(bytes,'BMP');
  const {call,staged}=session({kind,name:'Vest.clo',bytes},()=>game);
  const overview=await call('inspect_asset',{kind,templateId});
  assert.deepEqual(overview.bitmaps,[{resource,width:3,height:2,colorCount:256,editable:true}]);
  const copy=await call('extract_bitmap',{kind,templateId,resource,name:'Tile'});
  const patch=await call('edit_texture',{assetId:copy.id,x:1,y:0,rows:['.'],transparent:'.'});
  const result=await call('edit_asset',{kind,templateId,bitmaps:[{resource,textureId:patch.id}]});
  const edited=staged.get(result.id),[entry]=changedResources(edited,bytes);
  assert.equal(edited.name,'Vest Custom.clo');
  assert.ok(result.itemId>=17000&&result.itemId<=32767);
  const expected=data.slice();
  expected[start+(dib?1:5)]=253;
  assert.deepEqual(entry.bytes,expected);
  assert.deepEqual(payloadBytes(bytes,'BMP'),data);
  const overrides=new Map([[templateId,[entry]]]),trial=new Map();
  const registry=createNativeResourceModuleRegistry(overrides,trial),host=registry.hostServices;
  const module={container:templateId,size:bytes.length,sha256:'test'};
  const metadata={container:templateId,type:'BMP',name:entry.name,language:String(entry.language),size:data.length,offset:at,sha256:'original'};
  registerNativeResourceModules(registry,[{module,resources:[{metadata,bytes:data}]}]);
  function read(){
   const handle=host.loadResource(module,host.findResource(module,entry.name,'BMP'));
   try{return host.lockResource(handle);}finally{host.freeResource(handle);}
  }
  assert.deepEqual(read(),expected);
  trial.set(templateId,[]);
  assert.deepEqual(read(),data,'an unchanged draft does not use an installed bitmap');
  trial.set(templateId,[{...entry,bytes:data}]);
  assert.deepEqual(read(),data);
  trial.clear();
  assert.deepEqual(read(),expected);
  for(const offset of [0,40,start+3]){
   const bad=edited.bytes.slice();bad[at+offset]^=1;
   assert.throws(()=>changedResources({...edited,bytes:bad},bytes));
  }
  const wrong=await call('create_texture',{name:'Small',rows:['a'],colors:{a:40}});
  await assert.rejects(call('edit_asset',{kind,templateId,bitmaps:[{resource,textureId:wrong.id}]}),/dimensions/);
  const tint=await call('edit_texture',{assetId:copy.id,rows:['x'],colors:{x:'#ff00fc'}});
  const request={kind,templateId,bitmaps:[{resource,textureId:tint.id}]};
  await assert.rejects(call('edit_asset',request),/matchColors/);
  request.bitmaps[0].matchColors=true;
  assert.ok((await call('edit_asset',request)).id);
 }
});

test('Test Pen texture lookups are isolated from the current room and release trial references',()=>{
 const original={field0:[{}],field4:1,field8:1},released=[];
 const world={getNativeTextureCache:()=>original,destroyRetainedReference:row=>released.push(row),freeNativePetConstruction:bytes=>released.push(bytes)};
 const close=isolateTrialTextureCache(world),trial=world.getNativeTextureCache();
 assert.equal(trial.field4,0);
 trial.field0=[{field0:{}}];trial.field4=1;
 close();
 assert.equal(world.getNativeTextureCache(),original);
 assert.deepEqual(released,[trial.field0[0],trial.field0]);
});

test('clothing texture slots stay local to each group and accept only safe staged filenames and modes',async()=>{
 const text='[Flat Clothing]\r\nShirt\r\n\\art\\textures\\hair10.bmp 1\r\n\\art\\textures\\tartan.bmp   1 256 256\r\nend\r\n18 35 -1 1 -1 1 0 0\r\nend\r\n'+
  '[Add Clothing]\r\nHat\r\n\\art\\textures\\hair10.bmp 1\r\nend\r\n90 103 65\r\n-52 0 -80 -13 71 35 1 0 -1 0 0\r\nend\r\n';
 const kind='clothes',templateId='base',resource='1',bytes=moduleFixture('CLZ',new TextEncoder().encode(text),{stem:'Vest',id:15999});
 const at=payloadAt(bytes,'CLZ');
 const {call,staged}=session({kind,name:'Vest.clo',bytes},()=>new Uint8Array(1024));
 const list={kind,resource,section:'texture list'};
 const rows=(await call('inspect_asset',{...list,templateId})).rows;
 assert.deepEqual(rows.map(row=>row.index),[0,1,0]);
 const texture=await call('create_texture',{name:'Wet',rows:['.'],transparent:'.'});
 const link={resource,row:1,textureId:texture.id};
 const change={resource,section:'flat clothing',row:0,field:'texture',value:1};
 const first=await call('edit_asset',{kind,templateId,textures:[link],changes:[change]});
 const linked=staged.get(first.id);
 assert.deepEqual(linked.textureDrafts,{WET:texture.id});
 const slot=(await call('inspect_asset',{...list,assetId:first.id})).rows[1];
 assert.deepEqual(slot,{row:1,index:1,mode:0,file:'Wet.bmp',textureId:texture.id});
 const [entry]=changedResources(linked,bytes);
 const updated=new TextDecoder().decode(entry.bytes);
 assert.match(updated,/Wet\.bmp +0 256 256/);
 assert.match(updated,/18 35 -1 1 -1 1 0 1/);
 const corrupt=linked.bytes.slice();
 corrupt.set(new TextEncoder().encode('../.bmp'),at+updated.indexOf('Wet.bmp'));
 assert.throws(()=>changedResources({...linked,bytes:corrupt},bytes));
 const newer=await call('edit_texture',{assetId:texture.id,rows:['x'],colors:{x:34}});
 const both=await call('edit_asset',{kind,assetId:first.id,textures:[{...link,row:2}]});
 const relink={...link,textureId:newer.id};
 await assert.rejects(call('edit_asset',{kind,assetId:both.id,textures:[relink]}),/every slot/);
 const all=await call('edit_asset',{kind,assetId:both.id,textures:[relink,{...relink,row:2}]});
 assert.deepEqual(staged.get(all.id).textureDrafts,{WET:newer.id});
 const second=await call('edit_asset',{kind,assetId:first.id,textures:[relink]});
 assert.deepEqual(staged.get(second.id).textureDrafts,{WET:newer.id});
 staged.delete(newer.id);
 await assert.rejects(call('edit_asset',{kind,assetId:second.id,colors:[{from:35,to:55}]}),/missing texture/);
 const other=await call('create_texture',{name:'Blue',rows:['x'],colors:{x:27}});
 const replaced=await call('edit_asset',{kind,assetId:second.id,textures:[{...link,textureId:other.id}]});
 assert.deepEqual(staged.get(replaced.id).textureDrafts,{BLUE:other.id});
 for(const mode of [1,2,150])await assert.rejects(call('edit_asset',{kind,templateId,textures:[{...link,mode}]}));
 await assert.rejects(call('edit_asset',{kind,templateId,changes:[{...change,section:'add clothing'}]}));
});

test('LNZ slots can be assigned to base, added and paint balls with one remap mode',async()=>{
 const text='[Texture List]\r\n\\art\\textures\\coat.bmp   1\r\n\r\n[Ballz Info]\r\n35 -1 0 0 0 8 0 -1\r\n'+
  '[Add Ball]\r\n1 2 3 4 35 -1 0 0 0 0 10 0 0 -1\r\n[Paint Ballz]\r\n1 10 1 0 0 35 -1 0 0 0 -1\r\n';
 const kind='toy',resource='1',bytes=moduleFixture('LNZ',new TextEncoder().encode(text));
 const {call,staged}=session({kind,name:'Ball.toy',bytes});
 const changes=['ballz info','add ball','paint ballz'].map(section=>({resource,section,row:0,field:'texture',value:0}));
 changes.push({resource,section:'texture list',row:0,field:'mode',value:10});
 const {id}=await call('edit_asset',{kind,templateId:'base',changes});
 const [entry]=changedResources(staged.get(id),bytes);
 assert.match(new TextDecoder().decode(entry.bytes),/coat\.bmp +10/);
 for(const {section,field,value} of changes)assert.equal((await call('inspect_asset',{kind,assetId:id,resource,section})).rows[0][field],value);
});

test('flat clothing exposes paint and line colors while retaining local texture indices and ball references',async()=>{
 const text='[Flat Clothing]\r\nShirt\r\n\\art\\textures\\fabric.bmp 1\r\nend\r\n18 35 -1 1 -1 1 0 0\r\n42 35 -1 1 -1 1 0 0\r\nend\r\n'+
  '18 13 0, .3,-.7 165 44 0 1 1 -1 0\r\nend\r\n18 42 2 -1 44 35 100 90 1 0\r\nend\r\n';
 const kind='clothes',resource='1',templateId='base',bytes=moduleFixture('CLZ',new TextEncoder().encode(text),{stem:'Shirt',id:15998});
 const {call,staged}=session({kind,name:'Shirt.clo',bytes});
 const paint={kind,resource,section:'paint ballz'},line={kind,resource,section:'linez'};
 assert.deepEqual((await call('inspect_asset',{...paint,templateId})).rows,[{row:0,color:165,outline:44,texture:-1}]);
 const change={resource,section:paint.section,row:0,field:'texture',value:0};
 await assert.rejects(call('edit_asset',{kind,templateId,changes:[{...change,value:1}]}));
 const {id}=await call('edit_asset',{kind,templateId,colors:[{from:44,to:56},{from:165,to:145}],changes:[change]});
 assert.deepEqual((await call('inspect_asset',{...line,assetId:id})).rows,[{row:0,color:-1,leftColor:56,rightColor:35}]);
 const [entry]=changedResources(staged.get(id),bytes);
 assert.equal(new TextDecoder().decode(entry.bytes),text.replace('165 44 0 1 1 -1','145 56 0 1 1  0').replace('44 35','56 35'));
});

test('added clothing keeps its dimensions and attachment remaps separate from lines',async()=>{
 const text='[Add Clothing]\r\nHat\r\nend\r\n90 103 68 5 2\r\n-52 0 -15 0 115 35 1 0 -1 0 -1\r\n'+
  '0 0 -35 -23 75 244 -1 1 -1 35 -1\r\nend\r\n0 1 1 75 35 35 100 100\r\nend\r\n1 35\r\nend\r\n';
 const kind='clothes',resource='1',templateId='base',bytes=moduleFixture('CLZ',new TextEncoder().encode(text),{stem:'Hat',id:15997});
 const at=payloadAt(bytes,'CLZ');
 const {call,staged}=session({kind,name:'Hat.clo',bytes});
 const change={resource,section:'linez',row:0,field:'rightColor',value:56};
 const {id}=await call('edit_asset',{kind,templateId,colors:[{from:75,to:85}],changes:[change]});
 const [entry]=changedResources(staged.get(id),bytes);
 assert.equal(new TextDecoder().decode(entry.bytes),text.replace('75 244','85 244').replace('75 35 35','85 35 56'));
 const bad=staged.get(id).bytes.slice();
 bad[at+text.lastIndexOf('35')]=54;
 assert.throws(()=>changedResources({kind,bytes:bad},bytes));
});

function clothingFixture(stem='Sweater',id=15996){
 const text='[Flat Clothing]\r\nShirt\r\nend\r\n#2.A\r\n18 35 -1 1 -1 1 0 0\r\n#1\r\n38 35 -1 1 -1 1 0 0\r\n##\r\nend\r\n';
 const source=moduleFixture('CLZ',new TextEncoder().encode(text),{stem,key:'Clot_Test',id}),kind='clothes';
 return {source,kind,text};
}

test('definition edits use visible palette indices and leave untouched color aliases intact',async()=>{
 const text='[Color Info Override]\r\n18 8\r\n19 9\r\n20 255\r\n21 0\r\n[Ballz Info]\r\n8 9 0 0 0 8 0 -1\r\n';
 const bytes=moduleFixture('LNZ',new TextEncoder().encode(text)),kind='toy',templateId='base';
 const {call,staged}=session({kind,name:'Ball.toy',bytes});
 const row={resource:'1',section:'color info override'};
 const before=await call('inspect_asset',{kind,templateId,...row});
 assert.deepEqual(before.rows.map(item=>item.color),[248,7,245,244]);
 const {id}=await call('edit_asset',{kind,templateId,colors:[{from:248,to:6}]});
 const edited=staged.get(id);
 const [resource]=changedResources(edited,bytes);
 assert.equal(new TextDecoder().decode(resource.bytes),text.replace('18 8','18 6').replace('8 9 0','6 9 0'));
 const balls=await call('inspect_asset',{kind,assetId:id,resource:'1',section:'ballz info'});
 assert.deepEqual(balls.rows,[{row:0,color:6,outline:7,size:8}]);
 const key=renderAsset(edited,{templateBytes:bytes,palette:new Uint8Array(1024)});
 assert.deepEqual(key.swatches.filter(item=>item.changed).map(item=>item.index),[6]);
 await assert.rejects(call('edit_asset',{kind,templateId,colors:[{from:248,to:8}]}),/reserved/);
 await assert.rejects(call('edit_asset',{kind,templateId,changes:[{...row,row:0,field:'color',value:0}]}),/reserved/);
});

test('MCP draft saves allow repeated copies past 32 and surface failed writes',async()=>{
 let attempts=0;
 const workspace=createWorkspace({templates:{},application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){},
  async saveDraft(){if(!attempts++)throw Error('Write failed');return {location:'Palettes / Editor',savedName:'Mint.bmp (1)'};}});
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 const {assetId}=await call('create_palette',{name:'Mint',colors:Array(256).fill('#123456')});
 const save=()=>call('save_draft',{assetId});
 await assert.rejects(save(),/Write failed/);
 const results=await Promise.all(Array.from({length:33},save));
 assert.equal(results.length,33);
 assert.equal(attempts,34);
 assert.equal(workspace.snapshot(assetId).assets.length,1);
});

test('MCP saves game adjectives with a new standalone garment and checks the file again on reopen',async()=>{
 const {source,kind}=clothingFixture('Blue Mittens',15030),name='Blue Mittens.clo',templateId='Clothes/'+name;
 const templates={templates:()=>[{id:templateId,name}],template:()=>source};
 let saved;
 const open=()=>createWorkspace({templates,application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){},
  async saveDraft(copy){saved=copy;return {location:'Clothes / Editor',savedName:copy.assets.at(-1).name+' (7)'};}});
 const workspace=open(),call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 const base=await call('inspect_item_adjectives',{kind,templateId});
 assert.equal(base.defaults.color,5);
 assert.equal(base.defaults.material,10);
 assert.deepEqual(base.defaults.weight,{min:35,max:45});
 const adjectives={color:2,material:8,weight:38,23:20};
 await assert.rejects(call('edit_item_adjectives',{kind,templateId,itemName:'Blue Mittens',adjectives}),/built-in game item/);
 await assert.rejects(call('edit_item_adjectives',{kind,templateId,itemId:15030,adjectives}),/built-in game item/);
 const revision=await call('edit_item_adjectives',{kind,templateId,adjectives});
 assert.equal(revision.name,'Blue Mittens Custom.clo');
 assert.equal(revision.itemName,'Blue Mittens Custom');
 assert.ok(revision.itemId>=17000&&revision.itemId<=32767);
 const original=workspace.snapshot(revision.assetId);
 await open().restore(original);
 for(const invalid of [{color:12},{material:-2},{weight:0.5},{2:3},{'__proto__':[]},null,{}])
  await assert.rejects(call('edit_item_adjectives',{assetId:revision.assetId,adjectives:invalid}),/adjective/);
 const direct=await call('edit_asset',{kind,assetId:revision.assetId,colors:[{from:35,to:78}],adjectives:{color:3}});
 assert.equal(direct.name,revision.name);
 assert.equal(direct.itemId,revision.itemId);
 assert.deepEqual(direct.adjectives,{...adjectives,color:3});
 assert.deepEqual(workspace.get(revision.assetId).adjectives,adjectives);
 const {assetId}=await call('edit_asset',{kind,assetId:revision.assetId,colors:[{from:35,to:78}]});
 assert.equal(saved,undefined);
 const result=await call('save_draft',{assetId});
 assert.equal(result.location,'Clothes / Editor');
 assert.equal(result.savedName,'Blue Mittens Custom.clo (7)');
 assert.equal(result.folder,'clothes');
 assert.equal(saved.assets.length,1);
 const reopened=open(),copy=reopened.get(await reopened.restore(saved));
 assert.equal(copy.name,'Blue Mittens Custom.clo');
 assert.deepEqual(copy.adjectives,adjectives);
 assert.deepEqual(changedResources(copy,source).at(-1),{type:'ADJ',values:adjectives});
 assert.deepEqual((await reopened.exportFile(copy.assetId)).lost,['itemAdjectives']);
 saved.assets[0].adjectives={2:3};
 await assert.rejects(open().restore(saved),/adjective/);
 saved.assets[0].adjectives=adjectives;
 saved.assets[0].bytes[2]^=1;
 await assert.rejects(open().restore(saved),/intact|supported template/);
});

test('exported clothing always gets a new standalone identity and reopens cleanly',async()=>{
 const {source,kind}=clothingFixture('Sweater',15996),name='Sweater.clo',templateId='base';
 const workspace=createWorkspace({
  templates:{templates:()=>[{id:templateId,name}],template:()=>source},application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){}
 });
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 await assert.rejects(call('edit_asset',{kind,templateId,itemName:'Sweater',colors:[{from:35,to:78}]}),/built-in game item/);
 await assert.rejects(call('edit_asset',{kind,templateId,itemId:15996,colors:[{from:35,to:78}]}),/built-in game item/);
 const created=await call('edit_asset',{kind,templateId,itemName:'Cozy Knit Sweater',itemId:22111,colors:[{from:35,to:78}]});
 assert.equal(created.name,'Cozy Knit Sweater.clo');
 assert.equal(created.itemName,'Cozy Knit Sweater');
 assert.equal(created.itemId,22111);
 const {assetId}=created;
 const {bytes}=await workspace.exportFile(assetId);
 const {uploadId}=await call('upload_chunk',{size:bytes.length,data:Buffer.from(bytes).toString('base64')});
 const restored=await call('import_appearance',{name:created.name,uploadId});
 assert.equal(restored.templateId,templateId);
 assert.equal(restored.name,created.name);
 assert.deepEqual((await workspace.exportFile(restored.assetId)).bytes,bytes);
 const altered=bytes.slice();altered[2]^=1;
 const badUpload=(await call('upload_chunk',{size:altered.length,data:Buffer.from(altered).toString('base64')})).uploadId;
 await assert.rejects(call('import_appearance',{name:created.name,uploadId:badUpload}),/intact|supported template/);
 await assert.rejects(call('import_appearance',{name:'Other.clo',uploadId}),/filename|supported template/);
 const rawUpload=(await call('upload_chunk',{size:source.length,data:Buffer.from(source).toString('base64')})).uploadId;
 await assert.rejects(call('import_appearance',{name,uploadId:rawUpload}),/intact|supported template/);
 // Open File falls back to a read-only preview for unrecognized or tampered items.
 const preview=await workspace.openFile(created.name,altered);
 assert.equal(workspace.get(preview.assetId).previewOnly,true);
 workspace.drop(preview.assetId);
 workspace.setTarget('petz4');
 await assert.rejects(call('import_appearance',{name:created.name,uploadId}),/Unknown tool/);
 assert.equal(workspace.list().length,2);
});

test('clothing edits include both species and keep all non-appearance bytes intact',async()=>{
 const {source,kind,text}=clothingFixture('Sweater',15996);
 const at=payloadAt(source,'CLZ');
 const {call,staged}=session({kind,name:'Sweater.clo',bytes:source});
 assert.deepEqual((await call('list_asset_templates',{kind})).templates,[{id:'base',name:'Sweater.clo'}]);
 const {id}=await call('edit_asset',{kind,templateId:'base',colors:[{from:35,to:78}]});
 const page=await call('inspect_asset',{kind,assetId:id,resource:'1',section:'flat clothing',start:1});
 assert.deepEqual(page.rows,[{row:1,color:78,outline:-1,size:1}]);
 const {id:second}=await call('edit_asset',{kind,assetId:id,changes:[{resource:'1',section:'flat clothing',row:1,field:'color',value:86}]});
 const edited=staged.get(second);
 assert.equal(edited.templateId,'base');
 assert.equal(edited.name,'Sweater Custom.clo');
 const palette=new Uint8Array(1024);
 palette.set([192,171,8,0],78*4);
 const key=renderAsset(edited,{palette,templateBytes:source});
 assert.equal(key.source,'swatches');
 assert.equal(key.frames,1);
 assert.deepEqual(key.swatches,[{index:78,color:'#08abc0',changed:true},{index:86,color:'#000000',changed:true}]);
 assert.deepEqual([...key.rgba.slice(0,4)],[8,171,192,255]);
 assert.throws(()=>renderAsset(edited,{palette,frame:1}));
 const [resource]=changedResources(edited,source);
 assert.equal(resource.type,'CLZ');
 assert.equal(new TextDecoder().decode(resource.bytes),text.replace('18 35','18 78').replace('38 35','38 86'));
 assert.equal(new TextDecoder().decode(payloadBytes(source,'CLZ')),text);
 const unsafe={...edited,bytes:edited.bytes.slice()};
 unsafe.bytes[2]=42;
 assert.throws(()=>changedResources(unsafe,source));
 unsafe.bytes.set(edited.bytes);unsafe.bytes[at+text.indexOf('18')]=50;
 assert.throws(()=>changedResources(unsafe,source));
 await assert.rejects(call('edit_asset',{kind,templateId:'base',changes:[{resource:'1',section:'flat clothing',row:1,field:'code',value:5}]}));
 await assert.rejects(call('edit_asset',{kind,templateId:'missing',colors:[{from:35,to:78}]}));
 assert.equal(staged.size,2);
});

test('legacy saved overlays still replay and restore the original while new installs never write overlays',async()=>{
 const {source,kind,text}=clothingFixture('Sweater',15996),original=source.slice(),templateId='base';
 const at=payloadAt(source,'CLZ');
 const legacyBytes=source.slice();
 legacyBytes.set(new TextEncoder().encode(text.replaceAll('35','78')),at);
 const diffs=[];
 for(let i=0;i<legacyBytes.length;i++)if(source[i]!==legacyBytes[i])diffs.push([i,[legacyBytes[i]]]);
 const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',source)),n=>n.toString(16).padStart(2,'0')).join('');
 const saved=new Map();
 const storage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)};
 const updates=[];
 const localFiles={async sync(entry){updates.push(entry);return {applied:true};}};
 const reopen=()=>editorInstaller({storage,application:()=>({localFiles})},{
  template:async(type,key)=>{
   assert.equal(type,kind);
   assert.ok(key===templateId||key==='old');
   return source;
  }
 });
 const adjectives={color:5,material:10};
 const entry={kind,templateId,sha256,edits:diffs,adjectives};
 storage.setItem('petz.editor.overlays',JSON.stringify([entry]));
 assert.deepEqual((await reopen().appearance(templateId)).adjectives,adjectives);
 const overrides=await reopen().overrides();
 const [clothing]=overrides.get(templateId);
 const previews=new Map(),registry=createNativeResourceModuleRegistry(overrides,previews),module={container:templateId};
 assert.deepEqual(registry.itemAdjectives(module),adjectives);
 previews.set(templateId,[]);
 assert.equal(registry.itemAdjectives(module),undefined);
 previews.set(templateId,new Map([['ADJ',{color:2}]]));
 assert.deepEqual(registry.itemAdjectives(module),{color:2});
 previews.clear();
 assert.deepEqual(registry.itemAdjectives(module),adjectives);
 function gameReader(appearances,trial){
  const registry=createNativeResourceModuleRegistry(appearances,trial),host=registry.hostServices;
  const module={container:templateId,size:source.length,sha256:'test'};
  const {type,name,language}=clothing,bytes=payloadBytes(source,'CLZ').slice();
  const metadata={container:templateId,type,name,language:String(language),size:bytes.length,offset:at,sha256:'original'};
  registerNativeResourceModules(registry,[{module,resources:[{metadata,bytes}]}]);
  return ()=>{
   const handle=host.loadResource(module,host.findResource(module,name,type));
   try{return host.lockResource(handle);}finally{host.freeResource(handle);}
  };
 }
 const trial=new Map(),read=gameReader(overrides,trial);
 assert.deepEqual(read(),clothing.bytes);
 const draft=payloadBytes(source,'CLZ').slice();
 trial.set(templateId,[{...clothing,bytes:draft}]);
 assert.deepEqual(read(),draft);
 trial.clear();
 assert.deepEqual(read(),clothing.bytes);
 assert.deepEqual(gameReader(undefined)(),draft);
 assert.equal(clothing.type,'CLZ');
 assert.equal(new TextDecoder().decode(clothing.bytes),text.replaceAll('35','78'));
 const stale={...entry,templateId:'old',sha256:'0'.repeat(64)};
 storage.setItem('petz.editor.overlays',JSON.stringify([stale,entry]));
 const skipped=[];
 const current=await reopen().overrides((error,id)=>skipped.push([id,error.message]));
 assert.equal(current.size,1);
 assert.ok(current.has(templateId));
 assert.equal(skipped[0][0],'old');
 assert.match(skipped[0][1],/template changed/);
 // A saved edit outside the appearance data must never reach the game.
 entry.edits.push([2,[42]]);
 storage.setItem('petz.editor.overlays',JSON.stringify([entry]));
 await assert.rejects(reopen().overrides(),/intact/);
 entry.edits.pop();
 storage.setItem('petz.editor.overlays',JSON.stringify([entry]));
 await reopen().remove(templateId);
 assert.deepEqual(updates.at(-1),{folder:'clothes',name:templateId,editorAppearance:null});
 assert.equal(saved.size,0);
 assert.deepEqual(gameReader(await reopen().overrides())(),payloadBytes(source,'CLZ'));
 assert.deepEqual(source,original);
 // Standalone custom item adjectives persist separately and load into overrides().
 storage.setItem('petz.editor.itemAdjectives',JSON.stringify({'Clothes/Cozy Sweater.clo':adjectives}));
 assert.deepEqual(reopen().adjectives('Clothes/Cozy Sweater.clo'),adjectives);
 assert.deepEqual((await reopen().overrides()).get('Clothes/Cozy Sweater.clo'),[{type:'ADJ',values:adjectives}]);
});

test('the client sees only standalone-capable templates and liveTrial flags',async()=>{
 const kind='toy';
 const templates=()=>['Tennis Ball','Hermit Crab','Daisy Seeds','Carrot Seeds','Fake Seeds','Blue Balloon','Paint Can']
  .map(title=>({name:title+'.toy',id:'Toyz/'+title+'.toy'}));
 const {call}=createAssetTools({templates});
 const result=await call('list_asset_templates',{kind});
 assert.deepEqual(result.templates.map(t=>t.name),['Tennis Ball.toy','Hermit Crab.toy','Daisy Seeds.toy','Carrot Seeds.toy','Fake Seeds.toy']);
 assert.deepEqual(result.templates.map(t=>t.liveTrial),[true,false,true,true,false]);
 const clothesTools=createAssetTools({
  templates:()=>['Black Sweater','Cowboy Boots WestHost'].map(title=>({name:title+'.clo',id:'Clothes/'+title+'.clo'}))
 });
 const clothes=await clothesTools.call('list_asset_templates',{kind:'clothes'});
 assert.deepEqual(clothes.templates.map(t=>t.name),['Black Sweater.clo']);
});

test('toy frame edits round trip transparent pixels, placement and named sequences as a new standalone toy',async()=>{
 const spr=new Uint8Array(80),d=new DataView(spr.buffer),u=(at,value)=>d.setUint32(at,value,true);
 u(0,1);spr.set([1,65,0],8);u(11,8);u(15,1);d.setUint16(27,1,true);d.setUint16(29,2,true);
 u(39,1);u(43,33);u(47,7);spr.set([129,1,35],51);
 const kind='toy',bytes=moduleFixture('SPR',spr,{stem:'Seeds',id:10995}),palette=new Uint8Array(1024);
 const at=payloadAt(bytes,'SPR');
 const {call,staged}=session({kind,name:'Seeds.toy',bytes},async()=>palette);
 const templateId='base',resource='1',sequence='A',frame=0;
 const before=await call('inspect_toy_sprites',{templateId,resource,sequence,frame});
 assert.equal(before.pixels,btoa('\0\0\x23\xff'));
 const edit={resource,sequence,frame,x:5,y:-2,width:3,height:1,pixels:btoa('\x23\xff\0\0\x37\xff')};
 await assert.rejects(call('edit_toy_sprites',{templateId,itemName:'Seeds',frames:[edit]}),/built-in game item/);
 await assert.rejects(call('edit_toy_sprites',{templateId,itemId:10995,frames:[edit]}),/built-in game item/);
 const created=await call('edit_toy_sprites',{templateId,itemName:'Starlight Seeds',itemId:4321,frames:[edit]});
 const {id}=created;
 assert.equal(created.name,'Starlight Seeds.toy');
 assert.equal(created.itemName,'Starlight Seeds');
 assert.equal(created.itemId,4321);
 const result=await call('inspect_toy_sprites',{assetId:id,resource,sequence,frame});
 for(const key of Object.keys(edit))assert.equal(result[key],edit[key]);
 const asset=staged.get(id);
 assert.equal(readItemModule(asset.bytes).sections.length,2,'longer custom name expands 6:63 cleanly into .petzlnz');
 const flat=renderAsset(asset,{palette});
 assert.deepEqual([...flat.rgba].filter((_,i)=>i%4===3),[255,0,255]);
 assert.deepEqual(renderAsset(asset,{palette,resource,sequence,frame}).rgba,flat.rgba);
 assert.deepEqual(changedResources(asset,bytes)[0].bytes,payloadBytes(asset.bytes,'SPR'));
 for(const index of [2,at+9,at+23,at+35,at+39,at+51,at+79]){
  const bad=asset.bytes.slice();bad[index]^=1;
  assert.throws(()=>changedResources({...asset,bytes:bad},bytes));
 }
 const renamed=await call('edit_asset',{kind,assetId:id,itemName:'Moonlight Garden Seeds',colors:[{from:35,to:25}]});
 assert.equal(renamed.name,'Moonlight Garden Seeds.toy');
 assert.equal(renamed.itemId,4321);
 assert.equal(readItemModule(staged.get(renamed.id).bytes).sections.length,2,'repeated renames reuse one section slot');
 assert.equal((await call('inspect_toy_sprites',{assetId:renamed.id,resource,sequence,frame})).pixels,btoa('\x19\xff\0\0\x37\xff'));
 for(const patch of [{frame:1},{sequence:'B'},{resource:'2'},{x:-5000},{pixels:'AA=='},{pixels:btoa('abcdef')},
  {width:40,pixels:btoa('\x01\xff'.repeat(40))},{width:1,pixels:btoa('\0\0')},{offset:0}]){
  await assert.rejects(call('edit_toy_sprites',{templateId,frames:[{...edit,...patch}]}));
 }
 await assert.rejects(call('edit_toy_sprites',{templateId,frames:[edit,edit]}));
 assert.equal(staged.size,2);
 assert.deepEqual(payloadBytes(bytes,'SPR'),spr);
});

test('a named Case frame keeps blue and red channels and all four opacity steps',async()=>{
 const spr=new Uint8Array(100),d=new DataView(spr.buffer),u=(at,value)=>d.setUint32(at,value,true);
 u(0,1);spr.set([1,65,0],8);u(11,32);u(15,1);d.setUint16(27,1,true);d.setUint16(29,1,true);
 u(39,3);u(43,53);u(47,8);spr.set([193,3,2,1],51);
 const kind='toy',bytes=moduleFixture('SPR',spr,{stem:'Seeds',id:10994});
 const {call,staged}=session({kind,name:'Seeds.toy',bytes},async()=>new Uint8Array(1024));
 const templateId='base',resource='1',sequence='A',frame=0;
 const {sequences}=await call('inspect_toy_sprites',{templateId,resource});
 assert.equal(sequences[0].format,'rgba');
 const rgba=[0,0,0,0,1,2,3,85,4,5,6,170,7,8,9,255];
 const pixels=btoa(String.fromCharCode(...rgba));
 const edit={resource,sequence,frame,x:0,y:0,width:2,height:2,pixels};
 const {id}=await call('edit_toy_sprites',{templateId,frames:[edit]});
 const asset=staged.get(id);
 assert.deepEqual([...renderAsset(asset,{resource,sequence,frame}).rgba],rgba);
 assert.deepEqual([...renderAsset(asset).rgba],rgba);
 const summary=await call('inspect_asset',{kind,assetId:id});
 assert.equal(summary.sprites[0].frames,1);
 assert.deepEqual([...changedResources(asset,bytes)[0].bytes.slice(51,56)],[1,65,3,2,1]);
 assert.equal((await call('inspect_toy_sprites',{assetId:id,resource,sequence,frame})).pixels,pixels);
 await assert.rejects(call('edit_toy_sprites',{templateId,frames:[{...edit,pixels:btoa('A'.repeat(16))}]}));
 assert.throws(()=>renderAsset(asset,{resource,sequence:'Missing',frame}));
});

test('recoloring a toy keeps sprite run headers, transparency and frame geometry',async()=>{
 const spr=new Uint8Array(54),d=new DataView(spr.buffer),u=(at,value)=>d.setUint32(at,value,true);
 u(0,1);spr.set([1,65,0],8);u(11,8);u(15,1);d.setUint16(27,1,true);d.setUint16(29,2,true);
 u(39,1);u(43,7);u(47,7);spr.set([129,1,35],51);
 const kind='toy',bytes=moduleFixture('SPR',spr,{stem:'Ball',id:10993}),{call,staged}=session({kind,name:'Ball.toy',bytes});
 const at=payloadAt(bytes,'SPR');
 const {id}=await call('edit_asset',{kind,templateId:'base',colors:[{from:35,to:55}]});
 const output=staged.get(id),palette=new Uint8Array(1024);
 assert.equal(output.name,'Ball Custom.toy');
 palette.set([12,45,79,0],55*4);
 assert.deepEqual([...renderAsset(output,{palette}).rgba],[0,0,0,0,79,45,12,255]);
 assert.deepEqual(payloadBytes(output.bytes,'SPR').slice(0,-1),spr.slice(0,-1));
 assert.equal(payloadBytes(bytes,'SPR').at(-1),35);
 output.bytes[at+spr.length-3]=0;
 assert.throws(()=>changedResources(output,bytes));
});

test('a toy exposes each visible frame and highlights just the staged colors',async()=>{
 const spr=new Uint8Array(83),d=new DataView(spr.buffer),u=(at,value)=>d.setUint32(at,value,true);
 u(0,1);spr.set([1,65,0],8);u(11,8);u(15,2);
 for(let frame=0;frame<2;frame++){
  const record=19+24*frame,start=71+6*frame;
  d.setUint16(record+8,1,true);d.setUint16(record+10,1,true);
  u(record+12,6*frame);u(record+20,1);
  u(start,6);spr.set([1,frame?35:55],start+4);
 }
 u(67,12);
 const kind='toy',bytes=moduleFixture('SPR',spr,{stem:'Ball',id:10992}),{call,staged}=session({kind,name:'Ball.toy',bytes});
 const {id}=await call('edit_asset',{kind,templateId:'base',colors:[{from:35,to:75}]});
 const output=staged.get(id),palette=new Uint8Array(1024);
 palette.set([0,128,242,0],55*4);
 palette.set([224,16,0,0],75*4);
 const first=renderAsset(output,{palette,templateBytes:bytes});
 assert.equal(first.source,'sprite');
 assert.equal(first.frames,2);
 assert.equal(first.frame,0);
 assert.deepEqual([...first.rgba],[242,128,0,255]);
 assert.deepEqual(first.swatches,[{index:75,color:'#0010e0',changed:true},{index:55,color:'#f28000',changed:false}]);
 const second=renderAsset(output,{palette,frame:1});
 assert.equal(second.frame,1);
 assert.deepEqual([...second.rgba],[0,16,224,255]);
 assert.throws(()=>renderAsset(output,{palette,frame:2}));
 assert.throws(()=>renderAsset(output,{palette,frame:-1}));
});

test('creating multiple items from one template assigns distinct non-stock names and IDs',async()=>{
 const {source,kind}=clothingFixture('Sweater',15991),name='Sweater.clo',templateId='base';
 const workspace=createWorkspace({
  templates:{templates:()=>[{id:templateId,name}],template:()=>source},application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){}
 });
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 const first=await call('edit_asset',{kind,templateId,colors:[{from:35,to:78}]});
 const second=await call('edit_asset',{kind,templateId,colors:[{from:35,to:86}]});
 assert.equal(first.name,'Sweater Custom.clo');
 assert.equal(second.name,'Sweater Custom 2.clo');
 assert.notEqual(first.itemId,second.itemId);
 assert.ok(first.itemId>=17000&&second.itemId>=17000);
 // A no-op color remap still rejects without explicit identity changes.
 await assert.rejects(call('edit_asset',{kind,templateId,colors:[{from:99,to:100}]}),/No editable value changed/);
 // Checking string 1002 stays intact on both custom items.
 for(const draft of [workspace.get(first.assetId),workspace.get(second.assetId)]){
  const row=readItemModule(draft.bytes).resources.find(r=>r.type==='6'&&r.name==='63');
  const strings=identityStrings(draft.bytes.subarray(row.offset,row.offset+row.size));
  assert.equal(strings.get(1002),'Clot_Test');
  assert.equal(strings.get(1001)+'.clo',draft.name);
 }
});
