"""Fresh Edge: original CLZ directives, typed clothing, texture ownership and cleanup.

Requires PETZ_GAME_DIR and a running local server. Original bytes are read locally
and passed directly to the browser; no original payload is stored in this repo.
The geometry image service deliberately supplies four test pixels. A second
probe verifies actual HTTP clothing discovery, shared module identity and leases;
neither probe establishes original image rendering or full actor startup.
"""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from server.petz.assets import PeFile


SOURCES = (
    ("Bowler Hat.clo", "CLOT_HATBOWLER", "added", "3d71f4764a1b2c1b55274864bfbd39e7386f20347dfa1d2b19fda2e2c0e47213"),
    ("Antlers.clo", "CLOT_HATANTLERS", "added", "d6e94a9680a8272fa7068dbee8340f03fbe4149872163a64702dfe04e9051766"),
    ("Reindeer Sweater.clo", "CLOT_SWEATERREINDEER", "flat", "018d4a8def13ef955353fcd351ed6fb828ada0b32c214141b09a83c25aa4f4fd"),
    ("Argyle Sweater.clo", "CLOT_SWEATERARGILE", "flat", "cac2e75b25b0a1bfa47a4d9cb5e62d28e360496b0abbc399c001e9ce292d8d28"),
    ("Sphinx Pants ArabHost.clo", "CLOT_PANTSSXARABHOST", "flat", "a1741b115ca27444e16086deaefadae3fe60a1ab3e0df827e90e9276161060ef"),
)

PROBE = r"""async sources => {
  const [sectionsModule, clothingModule, addedModule, flatModule,
    ownershipModule, imagesModule, cacheModule, memoryModule, randomModule, linksModule, resourceModule] = await Promise.all([
    import('/petz/native-lnz-sections.js'),
    import('/petz/native-lnz-clothing-construction.js'), import('/petz/native-lnz-clothing-added.js'),
    import('/petz/native-lnz-clothing-flat.js'), import('/petz/native-texture-ownership.js'),
    import('/petz/native-texture-images.js'), import('/petz/native-texture-sources.js'),
    import('/petz/native-raw-memory.js'), import('/petz/goal-selection.js'), import('/petz/native-reference-link.js'),
    import('/petz/native-lnz-resource.js'),
  ]);
  const check = (condition, label) => { if (!condition) throw new Error(label); };
  const equal = (a,b,label) => check(JSON.stringify(a) === JSON.stringify(b), `${label}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
  const cstring = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
  const text = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0)));
  const hash = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), b=>b.toString(16).padStart(2,'0')).join('');
  const results = [];
  for (const source of sources) for (const [species, seed, branch] of [['dog',3,1],['cat',2,0]]) {
    const original = Uint8Array.from(source.text, c=>c.charCodeAt(0));
    equal(await hash(original),source.digest,'exact original CLZ transport');
    let writable;
    const allocations=new Set(), handles=new Set(), libraries=new Set(), caches=new Set(), leases=new Set();
    const random=new randomModule.NativeRandom(1), cache={field0:null,field4:0,field8:0};
    const module={name:source.name},library={module};
    const globals={flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0};
    const texturePaths=[],seeds=[],warnings=[],progress=[];
    const world={
      getNativeLnzParserLocale:()=> 'C', getNativeLnzTextureLocale:()=> 'C',
      seedNativeLnzSectionRandom(seed){seeds.push(seed);random.reseed(seed);},
      nextNativeLnzSectionRandom:()=>random.next(),
      getNativeLnzSectionTickCount:()=>1700,
      reportNativeLnzParserWarning:(...args)=>warnings.push(args),
      // Explicit test heap: Arrays provide pointer sidecars and retain actual
      // byte backing. Texture object types are supplied at their known ABI.
      allocateNativePetConstruction(size){
        check(size%4===0,'DWORD allocation'); const backing=new Uint8Array(size).fill(0xcd);
        const allocation=size===0x144 ? ownershipModule.createNativeTextureStorage(backing) :
          size===0x184 ? imagesModule.createNativeTextureDataStorage(backing) :
          Object.defineProperty(new Array(size/4),'backing',{value:backing});
        allocations.add(allocation);return allocation;
      },
      freeNativePetConstruction(value){check(allocations.delete(value),'single construction owner release');},
      getNativeLnzFlatClothingScratch:()=>new Uint8Array(0x14c).fill(0x5a),
      getNativeLnzAddedClothingScratch:()=>new Uint8Array(56).fill(0x5a),
      getNativeLnzPaintColorScratch:()=>new Uint8Array(28).fill(0x6b),
      getNativeTextureCache:()=>cache,
      compareNativeTexturePaths(a,b){const x=text(a).toLowerCase(),y=text(b).toLowerCase();return x===y?0:x<y?-1:1;},
      allocateNativeTextureCache(size){const value=cacheModule.createNativeTextureCacheStorage(new Uint8Array(size));caches.add(value);return value;},
      freeNativeTextureCache(value){check(caches.delete(value),'single cache owner release');},
      getShlGlobals:()=>globals,
      updateInitGasGuage(value){check(value===globals,'live progress owner');progress.push(value);},
      getRawMemoryLibrary(parent){const value={parent};libraries.add(value);return value;},
      deleteRawMemoryLibrary(value){check(libraries.delete(value),'single library owner release');},
      getRawMemoryLibraryHandles(value){check(libraries.has(value),'live resource library clone');return [module,null];},
      findResource(owner,name,type){check(owner===module,'original CLZ module');return name===source.name&&type.toUpperCase()==='CLZ'?source:null;},
      sizeofResource(owner,resource){check(owner===module&&resource===source,'original CLZ resource size');return original.length;},
      loadResource(owner,resource){check(owner===module&&resource===source,'original CLZ load');const lease={bytes:original.slice()};leases.add(lease);return lease;},
      lockResource(lease){check(leases.has(lease),'live original resource lease');return lease.bytes;},
      freeResource(lease){check(leases.delete(lease),'single original resource release');},
      globalAlloc(flags,size){const handle={bytes:new Uint8Array(size).fill(flags&0x40?0:0xa5),locks:0};handles.add(handle);return handle;},
      globalLock(handle){check(handles.has(handle),'live pixel allocation');handle.locks++;return handle.bytes;},
      globalUnlock(handle){check(handles.has(handle)&&handle.locks>0,'balanced pixel unlock');handle.locks--;},
      globalFree(handle){equal(handle.locks,0,'unlocked pixel free');check(handles.delete(handle),'single pixel owner release');},
      loadNativeTextureSource(data,texture){
        texturePaths.push(text(texture.field18));
        const memory=memoryModule.createNativeRawMemory(world);
        memory.allocate(data.field134,4,2);memory.lock(data.field134,0,0).set([10,19,149,150]);
      },
    };
    const resources=resourceModule.createNativeLnzResourceStorage(new Uint8Array(32));allocations.add(resources);
    const section={field0:new Uint8Array(256),field104:seed,field108:new Int32Array(26),field194:0,
      field170:{field0:resources,field4:0,field8:1},
      field198:{field0:null,field4:0,field8:0},
      field17c:{field0:null,field4:0,field8:0,fieldc:0,field10:null,field14:-1}};
    const sections=sectionsModule.createNativeLnzSections(world);
    const reader=resourceModule.createNativeLnzResource(world);
    const clothing=clothingModule.createNativeLnzClothingConstruction(world);
    const row=clothingModule.createNativeLnzClothingRecordStorage(new Uint8Array(source.kind==='added'?0x128:0x110),source.kind);
    let constructed=false,outcome;
    try {
      // Actual433b80: species table seed, owned resource read in"rt" mode,
      // directives, post-parse tick reseed and section sorting. No preprocessing.
      equal(sections.reload(section,cstring(source.name+'.clz'),seed,library),0,'native CLZ rt reload');
      equal(section.field170.field4,1,'one owned original CLZ');
      writable=resources[0].field4;
      check(writable instanceof Uint8Array&&!writable.includes(13),'native rt removes CR bytes');
      equal(writable.length,original.length-original.filter(b=>b===13).length+1,'native rt allocation includes NUL');
      equal(section.field108[0]%2,branch,'native species branch');
      equal(seeds,[seed+1,seed,100],'native letter, resource and post-parse tick reseeding');
      equal(warnings.length,0,'no ignored original rows');
      check(sections.select(section.field17c,cstring(source.kind==='added'?'[Add Clothing]':'[Flat Clothing]')),'actual native section selection');
      const selected=section.field17c.field10;
      check(selected.field8>1,'original rows retained');
      check(selected.field4.slice(0,selected.field8-1).every(bytes=>bytes.buffer===writable.buffer),'rows borrow original writable buffer');
      check(selected.field4.slice(0,selected.field8).every(bytes=>bytes[0]!==35),'directives interpreted, not passed to geometry');
      const nextLine=section=>{
        const cursor=section.field17c,entry=cursor.field10;
        if(entry===null||cursor.field14>=entry.field8)return null;
        const line=entry.field4[cursor.field14];
        if(line===null||line===0||line[0]===0)return null;
        cursor.field14++;return line;
      };
      clothing.initializeRecord(row,source.kind);constructed=true;
      const api=source.kind==='added'?addedModule.createNativeLnzClothingAdded(world,{nextLine,clothing}):
        flatModule.createNativeLnzClothingFlat(world,{nextLine,clothing});
      check(api.load(row,section,library),'typed native parser result');
      const category=source.kind==='added'?8:source.name==='CLOT_PANTSSXARABHOST'?2:1;
      equal(row.field4,category,'actual category after native rt normalization');
      const entry=(offset,kind,index=0)=>clothing.vectorEntry(row,offset,kind,index);
      let parts=0,paints=0,lines=0,first,ids=[];
      if(source.kind==='added'){
        parts=row.field104;lines=row.field118;first=entry(0x100,'addBall').field0;
        equal(first,species==='cat'?-24:-52,'directive-selected added parent');
        equal([parts,lines],source.name==='CLOT_HATBOWLER'?[18,16]:[31,27],'original added geometry counts');
        equal([row.fieldec,row.fieldf0],[parts,lines],'native implicit geometry bounds');
        equal(row.fieldd4,1,'added texture count');
      }else{
        parts=row.fielde4;lines=row.fieldfc;
        for(let i=0;i<parts;i++){const part=entry(0xe0,'part',i);ids.push(part.field0);paints+=part.field28;}
        const sphinx=source.name==='CLOT_PANTSSXARABHOST',reindeer=source.name==='CLOT_SWEATERREINDEER';
        const expected=species==='dog'?(sphinx?[49,19,16,43,40,0,24]:[18,42,50,48,7,31,23,47]):
          sphinx?[3,25,32,26,33,0,1]:reindeer?[38,39,6,2,12,13,36,13,36]:[38,39,6,2,12,13,36];
        equal(ids,expected,'original selected flat ball IDs including duplicates');
        equal([paints,lines],[reindeer?1:0,sphinx&&species==='cat'?1:0],'original flat paint/line counts');
        equal(row.fieldd4,source.name==='CLOT_SWEATERARGILE'?1:2,'flat texture count');
        if(reindeer){
          const parent=ids.indexOf(species==='dog'?50:6),part=entry(0xe0,'part',parent);
          const paint=clothing.vectorEntry(part,0x24,'paint',0);
          equal(paint.field18,82,'original paint diameter');
          equal([...paint.backing.subarray(0x65,0x68)],[0x6b,0x6b,0x6b],'caller paint padding retained');
        }
        if(lines){const line=entry(0xf8,'line');equal([line.field0,line.field4],[3,2],'original flat line endpoints');}
      }
      equal(section.field17c.field14,selected.field8-1,'shared cursor reaches terminal empty sentinel');
      check(texturePaths.length>0&&texturePaths.every(path=>/\.bmp$/i.test(path)),'actual texture rows reached explicit image provider');
      check(progress.length>0,'actual XMemory constructors updated supplied progress owner');
      outcome={name:source.name,species,category:row.field4,parts,paints,lines,textures:row.fieldd4};
    }finally{
      if(constructed)clothing.destroyRecord(row,source.kind);
      for(let i=0;i<section.field170.field4;i++){reader.reset(resources[i]);reader.destroy(resources[i],0);}
      world.freeNativePetConstruction(resources);
      sections.clear(section.field17c);
      for(const v of [section.field17c,section.field198])if(v.field0!==null)world.freeNativePetConstruction(v.field0);
      if(cache.field0!==null){
        check(cache.field0.slice(0,cache.field4).every(link=>link.fieldc===null),'weak cache links released');
        linksModule.destroyNativeReferenceArray(cache.field0,0,cache.field4,world);
        world.freeNativeTextureCache(cache.field0);
      }
      equal([allocations.size,handles.size,libraries.size,caches.size,leases.size],[0,0,0,0,0],'all explicit owners released');
    }
    equal(await hash(original),source.digest,'original transport copy remains unchanged');
    results.push({...outcome,outstanding:0});
  }
  return results;
}"""


PROVIDER_PROBE = r"""async sources => {
  const [textures,clothing,loading] = await Promise.all([
    import('/petz/native-texture-resources.js'),import('/petz/native-clothing-resources.js'),import('/petz/native-module-loading.js')]);
  const check=(condition,label)=>{if(!condition)throw new Error(label);};
  const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const catalog=await (await fetch('/api/catalog')).json();
  const inventory=await (await fetch('/api/native-clothing-catalog')).json();
  check(inventory.scope==='clothing-catalog'&&inventory.clothes.length===187,'original clothing catalog');
  const breed=await textures.loadNativeTextureResources({breedId:catalog.breeds[0].id});
  const results=[];
  for(const source of sources){
    const item=inventory.clothes.find(row=>row.container===`Clothes/${source.filename}`);
    check(item,'catalog original module');
    const provider=await clothing.loadNativeClothingResources({clothingId:item.id,moduleRegistry:breed.moduleRegistry,resourceRoot:'C:\\Petz\\Resource'});
    check(provider.modules[1]===breed.modules[2],'canonical shared CommonRez');
    const globals={field38:'C:\\Petz'},world={...provider.hostServices,getShlGlobals:()=>globals,updateInitGasGuage(owner){check(owner===globals,'live shell');}};
    const module=loading.createNativeModuleLoading(world).load(null,`Resource\\Clothes\\${source.filename}`,0);
    check(module===provider.modules[0],'actual native module acquisition');
    check(typeof world.getProcAddress(module,'GetDLLVersion')==='object','verified nonexecuting export');
    const resource=breed.hostServices.findResource(module,source.name,'CLZ');
    const lease=world.loadResource(module,resource);
    check(await hash(breed.hostServices.lockResource(lease))===source.digest,'original CLZ HTTP/module/resource bytes');
    breed.hostServices.freeResource(lease);world.freeLibrary(module);
    check(provider.diagnostics().outstandingModules===0&&provider.diagnostics().outstandingLoads===0,'balanced platform owners');
    results.push({name:source.filename,resources:provider.diagnostics().resources,outstanding:0});
  }
  return results;
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    game = os.environ.get("PETZ_GAME_DIR")
    if not game:
        parser.error("PETZ_GAME_DIR must name the local original game directory")
    sources = []
    for filename, name, kind, digest in SOURCES:
        data = PeFile(Path(game) / "Resource" / "Clothes" / filename).get("CLZ", name)
        assert sha256(data).hexdigest() == digest, f"Unverified original resource: {filename}/{name}"
        # Latin-1 is a reversible transport, not text normalization/preprocessing.
        sources.append({"filename": filename, "name": name, "kind": kind, "digest": digest, "text": data.decode("latin1")})
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context()
        try:
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(args.url.rstrip("/") + "/tests/renderer")
            result = page.evaluate(PROBE, sources)
            assert len(result) == len(SOURCES) * 2, result
            providers = page.evaluate(PROVIDER_PROBE, sources)
            assert len(providers) == len(SOURCES), providers
            assert not errors, "\n".join(errors)
            print(json.dumps(result, indent=2))
            print("PASS: 10 original CLZ/species cases, native rt loading/directives/categories/typed geometry, shared texture ownership, zero leaks (explicit test pixels)")
            print("PASS: 187-item HTTP clothing catalog, five verified original modules, native loading, canonical CommonRez and balanced resource leases")
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    main()
