import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {correctNativeStockCatAppearance} from '../../web/petz/native-stock-cat-appearance.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
import {createNativeLnzParser} from '../../web/petz/native-lnz-parser.js';

const root=new URL('../../resources/petz/breeds/catz/',import.meta.url);
const available=existsSync(new URL('Desert%20Lynx/lnz/DL.lnz',root));
const assetTest=(name,fn)=>test(name,{skip:available?false:'Stock breed assets are not installed.'},fn);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const text=bytes=>new TextDecoder().decode(bytes);
const ctext=bytes=>text(bytes.subarray(0,bytes.indexOf(0)));
function fixture(breed,name){
 const dir=new URL(encodeURIComponent(breed)+'/',root),manifest=JSON.parse(readFileSync(new URL('module.json',dir),'utf8'));
 const bytes=new Uint8Array(readFileSync(new URL('lnz/'+name+'.lnz',dir)));
 const module={container:manifest.install.slice('Resource/'.length),size:manifest.size,sha256:manifest.sha256};
 const resource={container:module.container,type:'LNZ',name,sha256:hash(bytes),size:bytes.length,offset:0,language:'1033'};
 return{module,resource,bytes,corrected:correctNativeStockCatAppearance(module,resource,bytes)};
}
function parse(bytes,choice=0){
 const input=new TextEncoder().encode(text(bytes).replaceAll('\r','')+'\0');
 const section={field104:0,field194:0,field108:new Int32Array(26).fill(choice),field198:{field0:[],field4:0,field8:0},field17c:{field0:Array(8),field4:0,field8:8,fieldc:0,field10:null,field14:-1}};
 const world={getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom(){},nextNativeLnzSectionRandom:()=>20,allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){throw Error('Unexpected LNZ content outside a section.');}};
 createNativeLnzParser(world).parse(section,input);
 return new Map(section.field17c.field0.slice(0,section.field17c.field4).map(row=>[ctext(row.field0),row.field4.slice(0,row.field8).map(ctext).filter(Boolean)]));
}
const numbers=line=>line.split('eBall')[0].match(/-?\d+(?:\.\d+)?/g).map(Number);
assetTest('stock corrections leave original resources and custom breed modules unchanged',()=>{
 for(const [breed,name] of [['Desert Lynx','DL'],['Egyptian Mau','EM'],['Honey Bear','HB'],['Japanese Bobtail','JB'],['Scottish Fold','SF']]){
  const f=fixture(breed,name),before=parse(f.bytes),after=parse(f.corrected);
  assert.equal(hash(f.bytes),f.resource.sha256);
  assert.notDeepEqual(f.corrected,f.bytes);
  for(const section of ['[Breed Name]','[Sounds]','[Default Scales]','[Move]','[Project Ball]','[Omissions]','[Body Extension]','[Leg Extension]'])assert.deepEqual(after.get(section),before.get(section),breed+' '+section);
  assert.equal(correctNativeStockCatAppearance({...f.module,sha256:'custom'},f.resource,f.bytes),f.bytes);
  assert.equal(correctNativeStockCatAppearance(f.module,{...f.resource,sha256:'custom'},f.bytes),f.bytes);
  assert.equal(correctNativeStockCatAppearance(f.module,{...f.resource,name:name+'KIT'},f.bytes),f.bytes);
 }
});
assetTest('Desert Lynx selects six matched coat variants with valid inheritance groups',()=>{
 const f=fixture('Desert Lynx','DL'),expected=[[50,50],[90,90],[100,100],[40,40],[120,120],[50,1]];
 for(let choice=0;choice<6;choice++){
  const sections=parse(f.corrected,choice),balls=sections.get('[Ballz Info]').map(numbers),overrides=sections.get('[Color Info Override]').map(numbers),textures=sections.get('[Texture List]');
  assert.equal(balls[7][4],1);
  assert.equal(balls[43][0],39);
  assert.equal(balls[43][6],2);
  assert.ok(overrides.every(([index,color])=>index<98&&color===expected[choice][0]));
  assert.equal(Number(textures[1].trim().split(/\s+/).at(-1)),expected[choice][1]);
  assert.deepEqual(sections.get('[Fur Color Areas]').map(numbers),[[1,2,0],[2,16,1],[3,43,2]]);
  assert.equal(sections.get('[Fur Markings]').length,2);
 }
});
assetTest('transparent stock textures expose the corrected base coat colors',()=>{
 for(const [breed,name,mode] of [['Egyptian Mau','EM',15],['Honey Bear','HB',35],['Scottish Fold','SF',60]]){
  const sections=parse(fixture(breed,name).corrected),texture=sections.get('[Texture List]')[1];
  assert.equal(Number(texture.trim().split(/\s+/).at(-1)),mode);
  if(name!=='SF')assert.equal(numbers(sections.get('[Ballz Info]')[0])[0],mode);
  if(name==='EM'){
   assert.equal(numbers(sections.get('[Ballz Info]')[7])[4],1);
   assert.equal(numbers(sections.get('[Ballz Info]')[47])[7],0);
   assert.equal(sections.get('[Fur Pattern Balls]')[0],'addballs: 92, 93, 94, 95');
  }
  if(name==='SF')assert.equal(sections.get('[Fur Pattern Balls]')[0],'addballs: 94, 95');
 }
});
assetTest('Bobtail body markings retain their texture and do not project through the body',()=>{
 const sections=parse(fixture('Japanese Bobtail','JB').corrected),paint=sections.get('[Paint Ballz]').map(numbers);
 for(const row of paint.filter(row=>row[0]===2||row[0]===3)){
  assert.equal(row[7],1);
  assert.equal(row[10],0);
  assert.equal(row[11],0);
 }
});
assetTest('resource handles report the corrected length and give independent writable leases',()=>{
 const f=fixture('Desert Lynx','DL'),registry=createNativeResourceModuleRegistry(),h=registry.hostServices;
 registerNativeResourceModules(registry,[{module:f.module,resources:[{metadata:f.resource,bytes:null}]}]);
 const deferred=h.findResource(f.module,'DL','LNZ');
 assert.throws(()=>h.sizeofResource(f.module,deferred),/deferred resource/);
 registerNativeResourceModules(registry,[{module:f.module,resources:[{metadata:f.resource,bytes:f.bytes}]}]);
 const resource=h.findResource(f.module,'DL','LNZ'),a=h.loadResource(f.module,resource),b=h.loadResource(f.module,resource);
 assert.equal(resource,deferred);
 assert.equal(h.sizeofResource(f.module,resource),f.corrected.length);
 assert.deepEqual(h.lockResource(a),f.corrected);
 h.lockResource(a)[0]=0;
 assert.deepEqual(h.lockResource(b),f.corrected);
 assert.equal(hash(f.bytes),f.resource.sha256);
 h.freeResource(a);h.freeResource(b);
 assert.equal(registry.diagnostics().outstandingLoads,0);
});
