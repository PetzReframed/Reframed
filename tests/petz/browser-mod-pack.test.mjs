import test from 'node:test';import assert from 'node:assert/strict';
import {File} from 'node:buffer';
import {zipSync} from '../../web/vendor/fflate.js';
import {validateModPack,decodeModArchive,modPackLimits,MOD_PACK_LIMITS,MOD_ENGINE_UNKNOWN} from '../../web/petz/browser-mod-pack.js';
import {MOD_FILE_TYPES,MOD_SUPPORTED_ASSET_TYPES,MOD_SKIN_BYTES,ModPackError} from '../../web/petz/browser-mod-content-types.js';
import {sha256} from '../../web/petz/browser-mod-music-storage.js';
import {buildPack,buildArchive,skinBmp,tone,png,canonical,ENGINE} from './mod-pack-fixture.mjs';
import {buildEditorPlayscene,playsceneBmp,playsceneWave,fullEditorPlayscene} from './playscene-fixture.mjs';
globalThis.File??=File;
const enc=new TextEncoder(),notice=enc.encode('Authored; MIT.');
const code=expected=>error=>{assert(error instanceof ModPackError,String(error));assert.equal(error.code,expected,error.message);return true;};
const full=()=>buildPack({id:'author.full',files:{'assets/skins/blue.bmp':skinBmp(),'assets/music/tone.wav':tone(0.1),'preview.png':png(),'notices/LICENSE.txt':notice}});

test('a pack of a skin, a track, a preview and a notice validates and owns its bytes',async()=>{
 const pack=await full(),input=pack.input(),got=await validateModPack(input);
 assert.equal(got.key,'author.full@1.0.0');assert.equal(got.manifestSha256,pack.manifestSha256);assert.deepEqual(got.content.map(c=>[c.type,c.target]),[['skins','author.full:blue'],['music','author.full:tone']]);
 assert.equal(got.storedBytes,pack.manifestBytes.length+[...pack.files.values()].reduce((n,b)=>n+b.length,0));assert(got.decodedBytes>0);
 input.files.get('assets/skins/blue.bmp').fill(0);input.manifestBytes.fill(0);
 assert.deepEqual(new Map(got.files).get('assets/skins/blue.bmp'),pack.files.get('assets/skins/blue.bmp'));assert.deepEqual(got.manifestBytes,pack.manifestBytes);
 assert.deepEqual(MOD_SUPPORTED_ASSET_TYPES,['music','playscenes','skins']);
});
test('Editor playscene pack admission checks embedded media, native room names and the shared decoded budget',async()=>{
 const path='assets/playscenes/garden.env';
 const build=(room,target='author.pack:garden')=>buildPack({files:{[path]:room,'notices/LICENSE.txt':notice},rows:{[path]:{target}}});
 const scene=buildEditorPlayscene({backdrop:playsceneBmp(2,3),sounds:[{name:'Bird.wav',bytes:playsceneWave({frames:5,channels:2,bits:16})}]});
 const pack=await build(scene),decodedBytes=2*3*4+5*2*4;
 // The full Editor archive also contains a menu icon, five animation frames and two ADPCM variants.
 const complete=await validateModPack((await build(fullEditorPlayscene())).input());
 const pictureBytes=(32*32+64*48+2*20*12+9*7+2*8*6)*4;
 const soundBytes=(64+2*505+200*2+64+2*500)*4;
 assert.equal(complete.decodedBytes,pictureBytes+soundBytes);
 const valid=await validateModPack({...pack.input(),limits:modPackLimits({decodedBytes})});
 assert.equal(valid.decodedBytes,decodedBytes);
 assert.deepEqual(valid.content.map(({type,target})=>[type,target]),[['playscenes','author.pack:garden']]);
 await assert.rejects(validateModPack({...pack.input(),limits:modPackLimits({decodedBytes:decodedBytes-1})}),code('decoded-size'));
 for(const invalid of [scene.slice(0,-1),Uint8Array.of(0x4d,0x5a,1,0),fullEditorPlayscene({backdrop:Uint8Array.of(1)})]){
  await assert.rejects(validateModPack((await build(invalid)).input()),code('invalid-playscene'));
 }
 for(const name of ['garden.copy','a'.repeat(50)]){
  await assert.rejects(validateModPack((await build(scene,'author.pack:'+name)).input()),code('target-namespace'));
 }
});
test('a local package without a catalog hash takes the manifest hash found',async()=>{const pack=await full(),got=await validateModPack({...pack.input(),expectedManifestSha256:null});assert.equal(got.manifestSha256,pack.manifestSha256);});
test('identity, engine and capability constraints',async()=>{
 const pack=await full();
 await assert.rejects(validateModPack({...pack.input(),expectedManifestSha256:'f'.repeat(64)}),code('manifest-hash'));
 await assert.rejects(validateModPack({...pack.input(),engineVersion:'1.0.0'}),code('engine-identity'));
 const exact=await buildPack({engine:'git-'+'a'.repeat(40)});
 await assert.rejects(validateModPack(exact.input()),code('engine-mismatch'));
 assert.equal((await validateModPack({...exact.input(),engineVersion:'git-'+'a'.repeat(40)})).key,'author.pack@1.0.0');
 assert.equal(MOD_ENGINE_UNKNOWN,ENGINE);
 for(const [edit,expected]of [[m=>m.compatibility.capabilities.push('scripts'),'unsupported-capability'],[m=>m.overrides.push('Skinz/Default.bmp'),'unsupported-override'],[m=>m.conflicts.push(m.id),'manifest-schema'],[m=>m.dependencies.push({id:m.id,version:'1.0.0',optional:false}),'manifest-schema'],[m=>{m.manifestVersion=2;},'manifest-schema'],[m=>{m.entry='main.js';},'manifest-schema']])
  await assert.rejects(validateModPack((await buildPack({edit})).input()),code(expected));
});
test('manifest bytes: size, UTF-8, JSON grammar and duplicate members',async()=>{
 const pack=await full(),input=pack.input();
 await assert.rejects(validateModPack({...input,manifestBytes:new Uint8Array(MOD_PACK_LIMITS.manifestBytes+1)}),code('manifest-size'));
 await assert.rejects(validateModPack({...input,manifestBytes:Uint8Array.of(0xff,0xfe),expectedManifestSha256:null}),code('manifest-json'));
 await assert.rejects(validateModPack({...input,manifestBytes:enc.encode('{"id":1,'),expectedManifestSha256:null}),code('manifest-json'));
 const duplicate=enc.encode(new TextDecoder().decode(pack.manifestBytes).replace('{"authors"','{"license":"X","authors"'));
 await assert.rejects(validateModPack({...input,manifestBytes:duplicate,expectedManifestSha256:null}),code('manifest-json'));
});
test('paths cannot leave the pack, repeat, alias by case or name a device',async()=>{
 for(const path of ['../escape.bmp','/abs.bmp','C:/x.bmp','a\\b.bmp','resources/petz/./x.bmp','assets/con.bmp','assets/x.bmp.','manifest.json'])
  await assert.rejects(validateModPack((await buildPack({edit:(m,files)=>{const row=m.files[0],bytes=files.get(row.path);files.delete(row.path);row.path=path;files.set(path,bytes);}})).input()),e=>e instanceof ModPackError&&['unsafe-path','duplicate-path','file-extension'].includes(e.code),path);
 const twice=await buildPack({files:{'assets/skins/a.bmp':skinBmp(),'assets/skins/A.bmp':skinBmp([1,2,3]),'notices/LICENSE.txt':notice},rows:{'assets/skins/A.bmp':{target:'author.pack:second'}}});
 await assert.rejects(validateModPack(twice.input()),code('duplicate-path'));
});
test('types: unsupported, executable endings, wrong ending, counts, categories and targets',async()=>{
 const skin=skinBmp();
 await assert.rejects(validateModPack((await buildPack({files:{'assets/toyz/ball.toy':skin,'notices/LICENSE.txt':notice},rows:{'assets/toyz/ball.toy':{type:'toyz'}}})).input()),code('unsupported-type'));
 for(const path of ['assets/skins/run.js','assets/skins/a.html','assets/skins/a.svg','assets/skins/a.dll','assets/skins/a.wav'])
  await assert.rejects(validateModPack((await buildPack({files:{[path]:skin,'notices/LICENSE.txt':notice},rows:{[path]:{type:'skins'}}})).input()),code('file-extension'),path);
 await assert.rejects(validateModPack((await buildPack({categories:['music']})).input()),code('type-not-in-categories'));
 await assert.rejects(validateModPack((await buildPack({rows:{'assets/skins/blue.bmp':{target:'other.pack:blue'}}})).input()),code('target-namespace'));
 await assert.rejects(validateModPack((await buildPack({files:{'assets/skins/a.bmp':skin,'assets/skins/b.bmp':skin,'notices/LICENSE.txt':notice},rows:{'assets/skins/b.bmp':{target:'author.pack:a'}}})).input()),code('duplicate-target'));
 await assert.rejects(validateModPack((await buildPack({files:{'notices/LICENSE.txt':notice}})).input()),e=>e instanceof ModPackError);
 await assert.rejects(validateModPack((await buildPack({edit:m=>{m.files.find(r=>r.type==='notice').target=m.id+':notice';}})).input()),code('metadata-target'));
 await assert.rejects(validateModPack((await buildPack({edit:m=>{m.files[0].behaviorFamily='ball';}})).input()),code('unsupported-behavior'));
 await assert.rejects(validateModPack((await buildPack({edit:m=>{m.notices=['notices/OTHER.txt'];}})).input()),code('notice-not-listed'));
 const many=Object.fromEntries(Array.from({length:MOD_FILE_TYPES.music.perPack+1},(_,i)=>['assets/music/t'+i+'.wav',tone(0.01,200+i)]));
 await assert.rejects(validateModPack((await buildPack({files:{...many,'notices/LICENSE.txt':notice}})).input()),code('type-count'));
});
test('listed and supplied files must agree exactly: missing, unlisted, size and hash',async()=>{
 const pack=await full();let input=pack.input();input.files.delete('preview.png');await assert.rejects(validateModPack(input),code('file-count'));
 input=pack.input();input.files.set('assets/skins/extra.bmp',skinBmp());await assert.rejects(validateModPack(input),code('file-count'));
 input=pack.input();input.files.set('notices/LICENSE.txt',enc.encode('short'));await assert.rejects(validateModPack(input),code('declared-size'));
 input=pack.input();input.files.get('assets/skins/blue.bmp')[1000]^=1;await assert.rejects(validateModPack(input),code('file-hash'));
 input=pack.input();input.files.get('notices/LICENSE.txt')[0]^=1;await assert.rejects(validateModPack(input),code('file-hash'));
});
test('decoded content is checked, not its name: skin, music, preview, notice, nested archive, LFS pointer',async()=>{
 const bad=async(files,expected,rows={})=>assert.rejects(validateModPack((await buildPack({files:{...files,'notices/LICENSE.txt':notice},rows})).input()),code(expected));
 const small=skinBmp().slice(0,MOD_SKIN_BYTES-3),wide=skinBmp();new DataView(wide.buffer).setInt32(18,801,true);const top=skinBmp();new DataView(top.buffer).setInt32(22,-600,true);const rle=skinBmp();new DataView(rle.buffer).setUint32(30,1,true);const pal=skinBmp();new DataView(pal.buffer).setUint16(28,8,true);
 for(const bytes of [small,wide,top,rle,pal,new Uint8Array(MOD_SKIN_BYTES)])await bad({'assets/skins/a.bmp':bytes},'invalid-skin');
 const riff=tone(0.01);riff[20]=3;await bad({'assets/music/a.wav':riff},'invalid-music');await bad({'assets/music/a.wav':enc.encode('RIFF....WAVEfmt this is not audio at all, only a header that looks like one')},'invalid-music');
 const good=png();for(const change of [b=>{b[0]=0;},b=>{new DataView(b.buffer).setUint32(16,5000);},b=>{b[25]=7;},b=>b.subarray(0,b.length-12)]){const b=good.slice();await bad({'assets/skins/a.bmp':skinBmp(),'preview.png':change(b)??b},'invalid-preview');}
 await bad({'assets/skins/a.bmp':skinBmp(),'preview.png':enc.encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>   ')},'invalid-preview');
 await assert.rejects(validateModPack((await buildPack({files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':Uint8Array.of(0x41,0,0x42)}})).input()),code('invalid-notice'));
 await assert.rejects(validateModPack((await buildPack({files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':zipSync({'x.txt':notice},{level:0})}})).input()),code('nested-archive'));
 await assert.rejects(validateModPack((await buildPack({files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':enc.encode('version https://git-lfs.github.com/spec/v1\noid sha256:'+'a'.repeat(64)+'\nsize 5\n')}})).input()),code('lfs-pointer'));
});
test('limits may only be tightened and are enforced before bytes are copied',async()=>{
 assert.throws(()=>modPackLimits({files:MOD_PACK_LIMITS.files+1}),code('limits'));assert.throws(()=>modPackLimits({unknown:1}),code('limits'));assert.throws(()=>modPackLimits({files:0}),code('limits'));
 const pack=await full();
 await assert.rejects(validateModPack({...pack.input(),limits:modPackLimits({files:2})}),code('file-count'));
 await assert.rejects(validateModPack({...pack.input(),limits:modPackLimits({fileBytes:1024})}),code('file-size'));
 await assert.rejects(validateModPack({...pack.input(),limits:modPackLimits({expandedBytes:MOD_SKIN_BYTES})}),code('expanded-size'));
 await assert.rejects(validateModPack({...pack.input(),limits:modPackLimits({decodedBytes:16})}),code('decoded-size'));
 const resizable=new Uint8Array(new ArrayBuffer(pack.manifestBytes.length,{maxByteLength:pack.manifestBytes.length*2}));resizable.set(pack.manifestBytes);
 await assert.rejects(validateModPack({...pack.input(),manifestBytes:resizable}),code('manifest-size'));
});
test('one validation at a time in a realm',async()=>{const pack=await full(),{admitModWork}=await import('../../web/petz/browser-mod-pack.js');let release;const first=admitModWork(()=>new Promise(r=>release=r));await assert.rejects(admitModWork(async()=>1),code('busy'));release(1);assert.equal(await first,1);assert.equal(await admitModWork(async()=>2),2);assert(pack);});

test('archive: a built .petzmod decodes to the exact manifest and members',async()=>{
 const pack=await full(),archive=await buildArchive(pack),got=await decodeModArchive(archive.file(),{expectedSha256:archive.sha256});
 assert.deepEqual(got.manifestBytes,pack.manifestBytes);assert.deepEqual([...got.files.keys()].sort(),[...pack.files.keys()].sort());
 assert.equal((await validateModPack({manifestBytes:got.manifestBytes,files:got.files,expectedManifestSha256:pack.manifestSha256,engineVersion:ENGINE})).key,pack.key);
});
test('archive: wrong hash, compression, traversal, case aliases, bombs, truncation, encryption flags and size',async()=>{
 const pack=await buildPack(),archive=await buildArchive(pack),raw=archive.bytes,file=bytes=>new File([bytes],'x.petzmod');
 await assert.rejects(decodeModArchive(archive.file(),{expectedSha256:'0'.repeat(64)}),code('archive-hash'));
 const flipped=raw.slice();flipped[flipped.length-40]^=1;await assert.rejects(decodeModArchive(file(flipped),{expectedSha256:archive.sha256}),code('archive-hash'));
 await assert.rejects(decodeModArchive((await buildArchive(pack,{level:6})).file()),code('archive')); //DEFLATE members are not accepted
 for(const extra of [{'../evil.bmp':skinBmp()},{'/abs.bmp':skinBmp()},{'assets/skins/BLUE.bmp':skinBmp()},{'MANIFEST.json':enc.encode('{}')},{'a/b\\c.bmp':skinBmp()}])await assert.rejects(decodeModArchive((await buildArchive(pack,{extra})).file()),code('archive'),Object.keys(extra)[0]);
 // A member whose directory entry claims far more than the limits is refused before extraction.
 const lying=raw.slice(),v=new DataView(lying.buffer),cd=v.getUint32(lying.length-6,true);v.setUint32(cd+24,0x7fffffff,true);v.setUint32(cd+20,0x7fffffff,true);await assert.rejects(decodeModArchive(file(lying)),code('archive'));
 await assert.rejects(decodeModArchive(file(raw.subarray(0,raw.length-9))),code('archive'));
 const encrypted=raw.slice();encrypted[6]|=1;await assert.rejects(decodeModArchive(file(encrypted)),code('archive'));
 const prefixed=new Uint8Array(raw.length+4);prefixed.set(raw,4);await assert.rejects(decodeModArchive(file(prefixed)),code('archive'));
 await assert.rejects(decodeModArchive(file(new Uint8Array(8))),code('archive-size'));
 await assert.rejects(decodeModArchive(archive.file(),{limits:modPackLimits({archiveBytes:1024})}),code('archive-size'));
 await assert.rejects(decodeModArchive(archive.file(),{limits:modPackLimits({files:1})}),code('archive'));
 await assert.rejects(decodeModArchive(archive.file(),{limits:modPackLimits({expandedBytes:4096})}),code('archive'));
 await assert.rejects(decodeModArchive({size:100}),code('archive'));
 // An unlisted archive member reaches validation and is refused there.
 const extra=await decodeModArchive((await buildArchive(pack,{extra:{'assets/skins/unlisted.bmp':skinBmp()}})).file());
 await assert.rejects(validateModPack({manifestBytes:extra.manifestBytes,files:extra.files,expectedManifestSha256:pack.manifestSha256,engineVersion:ENGINE}),code('file-count'));
 assert.equal(await sha256(canonical(pack.manifest)),pack.manifestSha256);
});
