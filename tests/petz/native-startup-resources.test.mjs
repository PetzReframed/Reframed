import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {compactOwnedBreedPackets, createNativeStartupResourcesFromPayload, createNativeLnzResourcesFromPayload,
  createNativeResourceModuleRegistry, loadNativeStartupResources} from '../../web/petz/native-texture-resources.js';
import {createNativeBreedStartupDispatch} from '../../web/petz/native-breed-dispatch.js';
import {admitNativeBreedChild,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {nativeLnzInventory} from '../../web/petz/native-resource-inspection.js';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const breedId = `cat-${hash('test.cat').slice(0,16)}`;
function modulePacket(container, resources) {
  const chunks = [Buffer.from('prefix')], rows = [];
  let offset = 6;
  for (const [type,name,text] of resources) {
    const bytes = Buffer.from(text);
    rows.push({type,name,language:'1033',offset,size:bytes.length,sha256:hash(bytes),encoded:bytes.toString('base64')});
    chunks.push(bytes); offset += bytes.length;
  }
  const bytes = Buffer.concat(chunks);
  return {module:{container,size:bytes.length,sha256:hash(bytes),resources:rows},bytes};
}
function thumbnail() {
  const bytes=new Uint8Array(1086), view=new DataView(bytes.buffer);
  bytes.set([66,77]);
  for (const [offset,value] of [[2,1086],[10,1078],[14,40],[18,3],[22,2],[34,8],[46,256]]) view.setUint32(offset,value,true);
  view.setUint16(26,1,true); view.setUint16(28,8,true);
  for (let i=0;i<256;i++) bytes.set([i,i,i,0],54+i*4);
  bytes.set([4,5,6,0,1,2,3,0],1078);
  return bytes;
}
function fixture(lnz='[Ballz Info]\n0\n') {
  const breed = modulePacket('Catz/Test.cat', [['LNZ','TEST',lnz],['SCP','TEST','overlay'],['TXT','TESTSND','sound list\r\n'],['SPR','CASEICON','original sprite'],['WAV','TESTVOICE','RIFF original voice'],['BMP','TEST_THUMBNAIL',thumbnail()],['6','63','original string block'],['10','1003','original descriptor']]);
  return {version:1,scope:'breed-startup-resources',breedId,species:'cat',textures:[],lnz:{entry:'TEST.lnz',entries:['TEST.lnz']},
    breedModule:{encoded:breed.bytes.toString('base64')},modules:[breed.module,
      modulePacket('Catz 5 Rez.dll',[['BHD','CAT','directory'],['BDT','CAT0','original frame bytes'],['SCP','CAT','script'],['BMP','LOGO',thumbnail()]]).module,
      modulePacket('Petz 5 Rez.dll',[['TXT','SOUNDS_GLOBAL','common sounds']]).module]};
}
const create = (payload, options={}) => createNativeStartupResourcesFromPayload({payload,breedId,...options});

test('retired breed packets still support fresh loads without exposing registry bytes',async()=>{
  const packet=fixture();
  for (const module of packet.modules) for (const row of module.resources) {
    const bytes=Buffer.from(row.encoded,'base64');
    row.encoded=row.type==='BMP'?bytes:Uint8Array.from(bytes);
  }
  const provider=await create(packet), host=provider.hostServices;
  const another=structuredClone(packet);
  for (const [i,module] of another.modules.entries()) {
    for (const [j,row] of module.resources.entries()) row.encoded=packet.modules[i].resources[j].encoded;
  }
  const old=packet.modules.map(module=>module.resources.map(row=>row.encoded));
  const expected=old.map(rows=>rows.map(bytes=>Uint8Array.from(bytes)));
  compactOwnedBreedPackets([packet,another]);
  for (const [i,module] of packet.modules.entries()) for(const [j,row] of module.resources.entries()){
    const read=row.encoded;
    assert.notEqual(read,old[i][j]);
    assert.deepEqual(read,expected[i][j]);
    read.fill(0);
    old[i][j].fill(1);
    assert.deepEqual(row.encoded,expected[i][j]);
    assert.deepEqual(another.modules[i].resources[j].encoded,expected[i][j]);
    const resource=host.findResource(provider.modules[i],row.name,row.type);
    const lease=host.loadResource(provider.modules[i],resource);
    assert.deepEqual(host.lockResource(lease),expected[i][j]);
    host.freeResource(lease);
  }
  const again=await create(packet);
  assert.deepEqual(again.modules,provider.modules);
});

test('a changed or unverified breed resource cannot regain its previous bytes on retirement',async()=>{
  const packet=fixture(), [first,second,third]=packet.modules[0].resources;
  for (const row of [first,second]) row.encoded=Uint8Array.from(Buffer.from(row.encoded,'base64'));
  await create(packet);
  first.encoded[0]^=1;
  second.sha256=hash('invalid');
  const originals=[first.encoded,second.encoded,third.encoded];
  compactOwnedBreedPackets([packet]);
  for(const [i,row] of [first,second,third].entries())assert.equal(row.encoded,originals[i]);
  await assert.rejects(create(packet),/resource SHA-256 mismatch/);
});

test('breed startup inventories CRLF definitions without a whole normalized copy or line array',async()=>{
 const text='; bounded startup definition\r\n\t[Ballz\r Info]\r\n'+'0, 0, 0\r\n'.repeat(64)+'; final line', normalized=text.replaceAll('\r','');
 const payload=fixture(text),split=String.prototype.split,replace=String.prototype.replaceAll;
 let fullSplits=0,fullRewrites=0,provider;
 try{
  String.prototype.split=function(separator,...rest){if(separator==='\n'&&(String(this)===normalized||String(this)===text))fullSplits++;return split.call(this,separator,...rest);};
  String.prototype.replaceAll=function(from,to){if(from==='\r'&&to===''&&String(this)===text)fullRewrites++;return replace.call(this,from,to);};
  provider=await create(payload);
 }finally{String.prototype.split=split;String.prototype.replaceAll=replace;}
 assert.equal(hash(provider.breedModuleBytes),payload.modules[0].sha256);
 const parse=value=>nativeLnzInventory(new TextEncoder().encode(value));
 assert.deepEqual([...parse('[Little\r one]\r\n\tkit\rten.LNZ ; child\r\n\r\n').references],[['[Little one]','KITTEN']]);
 for(const blank of ['\r','\r\r','\r\n','\n'])assert.deepEqual(parse(blank),{adult:false,references:new Map()});
 assert.deepEqual([...parse('[Little one]\n\r\r\nunused.lnz').references],[],'a CR-only line ends the active dependency section');
 assert.deepEqual([...parse('[Little one]\r\nkit.lnz\r').references],[['[Little one]','KIT']]);
 assert.throws(()=>parse('[broken\r\n\0'),/bounded ASCII/,'invalid bytes anywhere precede line errors');
 assert.throws(()=>parse('[broken'),/unterminated/);
 assert.deepEqual({fullSplits,fullRewrites},{fullSplits:0,fullRewrites:0});
});

test('startup resources share canonical LnZ owners and balance original-byte resource leases', async()=>{
  const payload=fixture(), moduleRegistry=createNativeResourceModuleRegistry();
  const lnz=structuredClone(payload); lnz.scope='breed-lnz-resources'; delete lnz.breedModule;
  for (const module of lnz.modules) module.resources=module.resources.filter(r=>r.type==='LNZ');
  const previous=await createNativeLnzResourcesFromPayload({payload:lnz,breedId,moduleRegistry});
  const provider=await create(payload,{moduleRegistry}), host=provider.hostServices;
  assert.deepEqual(provider.modules,previous.modules);
  provider.modules.forEach((module,i)=>assert.equal(module,previous.modules[i]));
  assert.equal(hash(provider.breedModuleBytes),payload.modules[0].sha256);
  for (const [i,module] of payload.modules.entries()) for (const row of module.resources) {
    const resource=host.findResource(provider.modules[i],row.name.toLowerCase(),row.type.toLowerCase());
    const lease=host.loadResource(provider.modules[i],resource);
    assert.equal(host.sizeofResource(provider.modules[i],resource),row.size);
    assert.deepEqual(Buffer.from(host.lockResource(lease)),Buffer.from(row.encoded,'base64'));
    host.freeResource(lease); assert.throws(()=>host.lockResource(lease),/released/);
  }
  assert.equal(provider.diagnostics().outstandingLoads,0);
  assert.equal(host.findResource(provider.modules[0],'CAT','BHD'),null);
  const resource=host.findResource(provider.modules[1],'CAT','BHD');
  assert.throws(()=>host.loadResource(provider.modules[0],resource),/foreign/);
});

test('startup acquisition rejects altered module or resource bytes before publishing to a shared registry', async()=>{
  for (const mutate of [
    p=>{const b=Buffer.from(p.breedModule.encoded,'base64');b[0]^=1;p.breedModule.encoded=b.toString('base64');},
    p=>{const r=p.modules[0].resources[1], b=Buffer.from('changed');r.sha256=hash(b);r.encoded=b.toString('base64');},
    p=>{p.modules[1].resources=p.modules[1].resources.filter(r=>r.type!=='BHD');},
    p=>{p.modules[1].resources.push({...p.modules[1].resources[0],name:'cat',language:'0'});},
    p=>{p.modules[0].size=4*1024*1024+1;},
    p=>{p.modules[1].resources[0].offset=-1;},
    p=>{p.modules[1].resources[0].type='EXE';},
    p=>{p.modules[1].resources[0].type='SPR';},
    p=>{p.modules[1].resources[0].type='BMP';},
    p=>{p.modules[1].resources.find(r=>r.name==='LOGO').name='UNDECLARED';},
    p=>{p.modules[2].resources.push(p.modules[1].resources.find(r=>r.name==='LOGO'));},
    p=>{p.breedModule.encoded='!'.repeat(p.breedModule.encoded.length);},
    p=>{p.lnz.entries=['OTHER.lnz'];},
    p=>{p.lnz.entries=['TEST.lnz','test.lnz'];},
  ]) {
    const moduleRegistry=createNativeResourceModuleRegistry(), invalid=fixture(); mutate(invalid);
    await assert.rejects(create(invalid,{moduleRegistry}),/Native texture resources/);
    const valid=await create(fixture(),{moduleRegistry});
    assert.equal(valid.diagnostics().outstandingLoads,0);
  }
});

test('fetch route, cancellation and asynchronous input snapshot preserve startup packet identity',async()=>{
  let requested;
  const payload=fixture();
  const provider=await loadNativeStartupResources({breedId,fetchImpl:async(url)=>{requested=url;return {ok:true,json:async()=>payload};}});
  assert.equal(requested,`/api/native-startup-resources/${breedId}`);
  assert.ok(provider.breedModuleBytes.length);
  await assert.rejects(loadNativeStartupResources({breedId,fetchImpl:async()=>({ok:false,status:503})}),/HTTP 503/);
  const controller=new AbortController(); controller.abort();
  await assert.rejects(create(fixture(),{signal:controller.signal}),/abort/i);
  const mutable=fixture(), pending=create(mutable);
  mutable.breedModule.encoded='invalid';mutable.modules[0].resources[0].encoded='invalid';
  assert.ok((await pending).breedModuleBytes.length);
});

function authoredBreedPackets(){
  return [['Alley Cat.cat',['AC']],['Great Dane.dog',['GD']],['Bunny.cat',['BN']],['Poodle.dog',['PD','RAW_PD']]].map(([name,entries])=>{
    const species=name.endsWith('.cat')?'cat':'dog',folder=species==='cat'?'Catz':'Dogz';
    const rows=entries.map(entry=>['LNZ',entry,'[Ballz Info]\n1\n']);
    rows.push(['TXT',entries[0]+'SND',name+' authored sound list']);
    if(name==='Alley Cat.cat')rows.push(['WAV','AC_MEOWANGRY06','authored voice']);
    const breed=modulePacket(folder+'/'+name,rows);
    const parent=NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===name);
    admitNativeBreedChild(breed.module.sha256,parent.sha256);
    return {version:1,scope:'breed-startup-resources',species,breedId:species+'-'+hash(name.toLowerCase()).slice(0,16),
      textures:name==='Bunny.cat'?[{index:0,type:'BMP',name:'COTTONGREY',mode:0}]:[],
      lnz:{entry:entries.length===1?entries[0]+'.lnz':null,entries:entries.map(entry=>entry+'.lnz')},
      breedModule:{encoded:breed.bytes.toString('base64')},modules:[breed.module,
        modulePacket(folder+' 5 Rez.dll',[['BHD',species.toUpperCase(),'header'],['SCP',species.toUpperCase(),'script']]).module,
        modulePacket('Petz 5 Rez.dll',[['TXT','SOUNDS_GLOBAL','shared sounds']]).module]};
  });
}

async function retailBreedPackets(root){
  const {python}=await import('./game-files.mjs');
  const result=spawnSync(python,['-c',
    "import json;from server.petz.import_assets import load_project_assets;from server.petz.native_texture_resources import native_startup_resource_packet;s=load_project_assets();print(json.dumps([native_startup_resource_packet(s,i) for i,(species,p) in s.breeds.items() if p.name in ('Alley Cat.cat','Great Dane.dog','Bunny.cat','Poodle.dog')]))"],
    {cwd:root,encoding:'utf8',maxBuffer:96*1024*1024});
  assert.equal(result.status,0,result.error?.message??result.stderr);
  return JSON.parse(result.stdout);
}

test('cat and dog packets preserve breed-specific entries, absent textures and concrete dispatch',async()=>{
  const root=fileURLToPath(new URL('../..',import.meta.url)),retail=process.env.PETZ_VERIFY_RETAIL==='1';
  const packets=retail?await retailBreedPackets(root):authoredBreedPackets();
  assert.equal(packets.length,4);
  const moduleRegistry=createNativeResourceModuleRegistry(), providers=[];
  for (const payload of packets) {
    const provider=await createNativeStartupResourcesFromPayload({payload,breedId:payload.breedId,moduleRegistry});
    providers.push(provider);
    const dispatch=await createNativeBreedStartupDispatch(provider.modules[0],provider.breedModuleBytes,{});
    assert.equal(dispatch.vtable.module,provider.modules[0]);
    assert.equal(dispatch.evidence.name,payload.modules[0].container.split('/')[1]);
    if (dispatch.evidence.name==='Alley Cat.cat') {
      const handle=provider.hostServices.findResource(provider.modules[0],'ac_meowangry06','WAV');
      const lease=provider.hostServices.loadResource(provider.modules[0],handle),bytes=provider.hostServices.lockResource(lease);
      if(retail){assert.equal(bytes.length,11060);assert.equal(hash(bytes),'4df225ef740c6cbbe8e66c038efd58f4dfb3560dc1e4e5fa8740c5515310cc09');}
      else assert.equal(Buffer.from(bytes).toString(),'authored voice');
      provider.hostServices.freeResource(lease);
    }
    if (dispatch.evidence.name==='Poodle.dog') {
      assert.equal(provider.lnz.entry,null);
      assert.deepEqual(provider.lnz.entries,['PD.lnz','RAW_PD.lnz']);
      assert.ok(provider.hostServices.findResource(provider.modules[0],'RAW_PD','LNZ'));
      if(!retail){
        const invalid=structuredClone(payload);
        invalid.lnz.entry='PD.lnz';
        await assert.rejects(create(invalid,{breedId:invalid.breedId}),/startup LnZ entry inventory mismatch/);
      }
    }
    if (dispatch.evidence.name==='Bunny.cat') {
      assert.ok(provider.textures.some(row=>row.name==='COTTONGREY'));
      // Petz 4's COTTONGREY (a restoration) joins the unchanged module when the
      // tree has its rows (resources/petz/breeds/bunnyz/restored-rows.json); otherwise it stays absent.
      const restored=retail&&existsSync(`${root}/resources/petz/breeds/bunnyz/restored-rows.json`);
      const grey=provider.hostServices.findResource(provider.modules[0],'COTTONGREY','BMP');
      if (restored) {
        assert.equal(grey.restored,'Petz 4 Catz/Bunny.cat');assert.equal(grey.offset,null);
        const lease=provider.hostServices.loadResource(provider.modules[0],grey);
        assert.equal(hash(provider.hostServices.lockResource(lease)),'d0c23018f327a669dfe6c98b57eb741d0b3f3a825e7c71a53f5f43b8a1fec41b');provider.hostServices.freeResource(lease);
        assert.equal(provider.hostServices.findResource(provider.modules[0],69,6).size,94);
        // Bitmap 1050 is the port-drawn bunny icon (native-pig-bunny-icons.js), not Petz 4's star.
        assert.equal(provider.hostServices.findResource(provider.modules[0],1050,2).size,232);
        // Only the exact pinned rows of the unchanged module are accepted.
        for (const change of [p=>{p.restored[0].sha256='0'.repeat(64);},p=>{p.restored.push({...p.restored[0],name:'COTTONWHITE'});},p=>{p.restored[0].size+=1;}]) {
          const copy=structuredClone(payload);change(copy);
          await assert.rejects(createNativeStartupResourcesFromPayload({payload:copy,breedId:copy.breedId}),/unpinned restored|base64|budget/);
        }
      } else {
        assert.equal(grey,null);
        if(!retail){
          const invalid={...payload,restored:[{name:'COTTONGREY',type:'BMP'}]};
          // A Bunny descendant can inherit the restoration, but this row lacks the required digest and size.
          await assert.rejects(create(invalid,{breedId:invalid.breedId}),/unpinned restored resource\.$/);
        }
      }
      for (const module of provider.modules.slice(1)) assert.equal(provider.hostServices.findResource(module,'COTTONGREY','BMP'),null);
    }
    if (dispatch.evidence.name==='Alley Cat.cat') {
      assert.equal(payload.restored,undefined);
      const invalid={...payload,restored:[{name:'COTTONGREY',type:'BMP'}]};
      await assert.rejects(create(invalid,{breedId:invalid.breedId}),/unpinned restored resources\.$/);
    }
    for (const type of ['BHD','SCP']) assert.ok(provider.hostServices.findResource(provider.modules[1],payload.species.toUpperCase(),type));
    const sound=payload.modules[0].resources.find(r=>r.type==='TXT'&&r.name.endsWith('SND'));
    assert.ok(sound);
    const resource=provider.hostServices.findResource(provider.modules[0],sound.name,'TXT');
    const lease=provider.hostServices.loadResource(provider.modules[0],resource);
    assert.equal(hash(provider.hostServices.lockResource(lease)),sound.sha256);
    provider.hostServices.freeResource(lease);
  }
  for (const provider of providers) assert.equal(provider.modules[2],providers[0].modules[2]);
  assert.equal(moduleRegistry.diagnostics().outstandingLoads,0);
});


test('startup accepts full original BDT inventories while retaining count and nonstartup limits', async()=>{
  const payload=fixture();
  payload.modules[1]=modulePacket('Catz 5 Rez.dll',[
    ['BHD','CAT','directory'],['SCP','CAT','script'],
    ...Array.from({length:493},(_,index)=>['BDT',`CAT${index}`,`packed frame ${index}`]),
  ]).module;
  const provider=await create(payload), host=provider.hostServices;
  const resource=host.findResource(provider.modules[1],'CAT492','BDT');
  const lease=host.loadResource(provider.modules[1],resource);
  assert.equal(Buffer.from(host.lockResource(lease)).toString(),'packed frame 492');
  host.freeResource(lease); assert.equal(provider.diagnostics().outstandingLoads,0);
  const oversized=structuredClone(payload);
  oversized.modules[1].resources=Array.from({length:769},()=>oversized.modules[1].resources[0]);
  await assert.rejects(create(oversized),/invalid resource inventory/);
  const lnz=structuredClone(payload); lnz.scope='breed-lnz-resources';
  lnz.modules[0].resources=lnz.modules[0].resources.filter(row=>row.type==='LNZ');
  await assert.rejects(createNativeLnzResourcesFromPayload({payload:lnz,breedId}),/invalid resource inventory/);
  lnz.modules[1].resources=lnz.modules[1].resources.filter(row=>row.type==='BDT').slice(0,1);
  await assert.rejects(createNativeLnzResourcesFromPayload({payload:lnz,breedId}),/undeclared resource identity/);
});


test('breed descriptor numeric IDs retain exact resource ownership and reject unrelated numeric inventory',async()=>{
  const payload=fixture(),provider=await create(payload),host=provider.hostServices,owner=provider.modules[0];
  for(const [type,id] of [[6,63],[10,1003]]){
    const resource=host.findResource(owner,id,type);
    assert.equal(resource,host.findResource(owner,String(id),String(type)));
    const lease=host.loadResource(owner,resource),row=payload.modules[0].resources.find(value=>value.type===String(type));
    assert.deepEqual(Buffer.from(host.lockResource(lease)),Buffer.from(row.encoded,'base64'));
    host.freeResource(lease);
    assert.equal(host.findResource(provider.modules[1],id,type),null);
  }
  assert.equal(host.findResource(owner,64,6),null);assert.equal(host.findResource(owner,1004,10),null);
  assert.equal(host.findResource(owner,1003,11),null);
  for(const id of [-1,65536,1.5])assert.throws(()=>host.findResource(owner,id,10),/integer outside bounds/);
  assert.equal(provider.diagnostics().outstandingLoads,0);
  for(const mutate of [
    p=>{p.modules[0].resources.at(-2).name='1';},
    p=>{p.modules[0].resources.at(-1).name='1004';},
    p=>{p.modules[0].resources.at(-2).name='063';},
    p=>{p.modules[0].resources.at(-1).type=10;},
    p=>{p.modules[1].resources.push({...p.modules[0].resources.at(-1),offset:0});},
  ]){
    const invalid=fixture();mutate(invalid);await assert.rejects(create(invalid),/undeclared resource identity/);
  }
});

test('breed WAV leases retain native names/bytes and reject species WAV injection',async()=>{const packet=fixture(),p=await create(packet);const h=p.hostServices.findResource(p.modules[0],'TESTVOICE','WAV'),lease=p.hostServices.loadResource(p.modules[0],h);assert.equal(new TextDecoder().decode(p.hostServices.lockResource(lease)),'RIFF original voice');p.hostServices.freeResource(lease);const bad=fixture();bad.modules[1].resources.push({...bad.modules[0].resources.find(r=>r.type==='WAV')});await assert.rejects(create(bad),/undeclared resource identity/);});
