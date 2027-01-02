import test from 'node:test';import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {identifyLocalFile,preparePetFolders,checkLocalFile,localFileName,LocalFileError,LOCAL_FILE_FOLDERS,LOCAL_FILE_LIMITS,LOCAL_FILE_KINDS,localFilesOff,localFileOffKey,localFileKept,loadLocalBreedTools,localFileNeedsBreedTools,localFolderNeedsBreedTools} from '../../web/petz/browser-local-files-types.js';
import {browserLocalFileBackupEntries,browserLocalFileBackupPath,localFileKey,setBrowserLocalFilesActive,BROWSER_LOCAL_FILES_ACTIVE_KEY,BROWSER_LOCAL_FILES_OFF_KEY,readBrowserLocalFilesOff,writeBrowserLocalFilesOff,setBrowserLocalBreedsActive,BROWSER_LOCAL_BREEDS_ACTIVE_KEY,loadBrowserLocalBreedFiles} from '../../web/petz/browser-local-files-store.js';
import {makeHexedBreed,paletteBitmap,CHECK_PALETTE} from './custom-breed-fixture.mjs';
import {createBrowserLocalFilesRuntime,listLocalFilesFolder} from '../../web/petz/browser-local-files-runtime.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeSoundWavePlayback} from '../../web/petz/native-sound-wave-playback.js';
import {createNativeWaveFileLoading} from '../../web/petz/native-wave-file-loading.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserNativeReadFilePlatform} from '../../web/petz/browser-native-read-file-platform.js';
import {createBrowserAcmPlatform} from '../../web/petz/browser-acm-platform.js';
import {MOD_FILE_TYPES} from '../../web/petz/browser-mod-content-types.js';
import {skinBmp,png,wav,refused} from './local-files-fixture.mjs';
import {buildEditorPlayscene,fullEditorPlayscene,playsceneBmp,playsceneIcon} from './playscene-fixture.mjs';
import {browserLocalFileRefusal,BROWSER_LOCAL_FILE_REFUSALS} from '../../web/petz/browser-local-files-panel.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {unzipSync} from '../../web/vendor/fflate.js';
import {encodeBackupArchive,crc32} from '../../web/shared/browser-file-backup.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,browserRestoreNotice} from '../../web/petz/browser-player-backup.js';
import {gameFile,gameFilesAvailable} from './game-files.mjs';
import {ADOPTION_NAMES} from './test-pets.js';
// The durable store is real IndexedDB in tests/petz/check_browser_local_files.py; here: what a file is and where it
// goes, the names, the start-up mount over the real virtual filesystem with a recording store, and backup entries.
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const code=(work,expected,detail)=>assert.throws(work,error=>{assert.ok(error instanceof LocalFileError,String(error));assert.equal(error.code,expected);if(detail!==undefined)assert.equal(error.detail,detail);return true;});
const SKINZ='C:\\Petz\\Skinz',SONGZ='C:\\Petz\\Resource\\Songz';
const header=bytes=>{const d=new DataView(bytes.buffer,bytes.byteOffset);return{riff:d.getUint32(4,true),fmt:d.getUint32(16,true),tag:d.getUint16(20,true),channels:d.getUint16(22,true),rate:d.getUint32(24,true),byteRate:d.getUint32(28,true),align:d.getUint16(32,true),bits:d.getUint16(34,true),data:d.getUint32(40,true)};};

// A breed made from the shipped Calico by the fixture (never a downloaded file): its own name and breed number.
let calico;const CALICO=()=>calico??=gameFile('Resource/Catz/Calico.cat'),shipped=gameFilesAvailable,hexed=(name='Hexcat',id=21001)=>makeHexedBreed(CALICO(),{parentName:'Calico',name,id});
test('a breed or palette file is decided by the breed loader\'s own modules, which are fetched when one is first met',async()=>{
 const module=refused()['Mystery.cat'],colours=paletteBitmap(CHECK_PALETTE);
 assert.equal(localFileNeedsBreedTools('Mystery.cat',module),true);assert.equal(localFileNeedsBreedTools('Rex.DOG',module),true);assert.equal(localFileNeedsBreedTools('HexPal.bmp',colours),true);
 for(const [name,bytes]of [['tool.exe',module],['s.bmp',skinBmp()],['a.wav',wav({seconds:0.05})]])assert.equal(localFileNeedsBreedTools(name,bytes),false,name);
 for(const name of ['Ball.toy','Hat.clo','Pig.pig','Bunny.bunny'])assert.equal(localFileNeedsBreedTools(name,module),true,name);
 assert.deepEqual(LOCAL_FILE_FOLDERS.filter(f=>localFolderNeedsBreedTools(f.id)).map(f=>f.id),['catz','dogz','pigz','bunnyz','horsez','palettes','toyz','clothes']);
 code(()=>identifyLocalFile('Mystery.cat',module),'breed-tools');code(()=>identifyLocalFile('HexPal.bmp',colours),'breed-tools');
 assert.equal(identifyLocalFile('s.bmp',skinBmp()).kind,'skin','nothing else waits for them');
 const tools=await loadLocalBreedTools();assert.equal(await loadLocalBreedTools(),tools);assert.equal(typeof tools.inspect,'function');
});
test('a palette is an 8-bit bitmap with 256 colours and goes to Palettes; it is never taken for a Case skin',()=>{
 const colours=paletteBitmap(CHECK_PALETTE),found=identifyLocalFile('C:\\fakepath\\HexPal.BMP',colours);
 assert.deepEqual([found.kind,found.folder,found.name,found.converted,found.info.palette],['palette','palettes','HexPal.bmp',false,'HexPal']);assert.equal(found.bytes,colours);
 assert.equal(checkLocalFile('palettes','HexPal.bmp',colours).kind,'palette');code(()=>checkLocalFile('skinz','HexPal.bmp',colours),'stored','kind');
 code(()=>identifyLocalFile('cut.bmp',colours.subarray(0,900)),'breed:palette-size','900');
 const few=colours.slice();new DataView(few.buffer).setUint32(46,16,true);code(()=>identifyLocalFile('few.bmp',few),'breed:palette-colours','16');
 const {t}=createBrowserI18n();assert.equal(browserLocalFileRefusal(new LocalFileError('breed:palette-format'),t),t('customBreeds.refused.palette-format'));
 assert.equal(identifyLocalFile('s.bmp',skinBmp()).kind,'skin');code(()=>identifyLocalFile('small.bmp',skinBmp([1,2,3],{width:64,height:64})),'skin-size');
});
test('a breed file goes to its species\' folder under the breed\'s own name; a stored name and a rename must be that name',{skip:!shipped&&'needs the imported game files'},()=>{
 const bytes=hexed(),found=identifyLocalFile('Hexcat.cat',bytes);
 assert.deepEqual([found.kind,found.folder,found.name,found.converted,found.renamed],['cat','catz','Hexcat.cat',false,undefined]);assert.equal(found.bytes,bytes);
 assert.deepEqual([found.info.breedName,found.info.id,found.info.parent,found.info.replaces,found.info.palette],['Hexcat',21001,'Calico.cat',null,null]);
 // Given under another name, the file is taken under the breed's; the store and a rename accept only that name.
 const other=identifyLocalFile('Greeny.cat',bytes);assert.deepEqual([other.name,other.renamed,other.folder],['Hexcat.cat',true,'catz']);
 assert.equal(checkLocalFile('catz','Hexcat.cat',bytes).kind,'cat');code(()=>checkLocalFile('catz','Greeny.cat',bytes),'breed:name-mismatch','Hexcat');code(()=>checkLocalFile('dogz','Hexcat.cat',bytes),'stored','kind');
 code(()=>identifyLocalFile('Hexcat.dog',bytes),'breed:species');
 // The breed loader's refusals pass through with its codes: the game's own file, a number that is taken, a pig's child.
 const calico=CALICO();code(()=>identifyLocalFile('Calico.cat',calico),'breed:unchanged','Calico.cat');
 code(()=>identifyLocalFile('Hexcat.cat',hexed('Hexcat',1001)),'breed:id-taken');
 const {t}=createBrowserI18n();assert.match(browserLocalFileRefusal(new LocalFileError('breed:name-mismatch','Hexcat'),t),/calls itself Hexcat/);
 assert.match(browserLocalFileRefusal(new LocalFileError('breed:parent-special','Pig.dog'),t),/species must match.*Pig\.dog/);
});
test('the start hands the stored breed and palette files to the breed loader and mounts none of them',{skip:!shipped&&'needs the imported game files'},async()=>{
 const breed=hexed(),colours=paletteBitmap(CHECK_PALETTE),files=[await stored('catz','Hexcat.cat',breed),await stored('palettes','HexPal.bmp',colours),await stored('palettes','Other.bmp',colours),await stored('songz','Rain.wav',song('Rain.wav'))];
 const asked=[],open=async()=>({loadFiles:async(options={})=>{asked.push(options.folders??null);return{files:files.filter(f=>!options.folders||options.folders.includes(f.folder)),damaged:[]};},records:async()=>({rows:files.map(({bytes,...row})=>row),damaged:[]}),read:async key=>files.find(f=>f.key===key)??null,close(){}});
 // A palette that is switched off is left out; a breed's box only switches off the offer, so its file is handed over.
 const handed=await loadBrowserLocalBreedFiles({open,off:['palettes\\other.bmp','catz\\hexcat.cat']});
 assert.deepEqual(handed.map(f=>f.fileName),['Hexcat.cat','HexPal.bmp']);assert.equal(handed[0].bytes,breed);assert.deepEqual(asked,[['catz','dogz','pigz','bunnyz','horsez','palettes']]);
 // The loader put the breed in its folder before the mount: the window does not take it for one of the game's own.
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Resource\\Catz\\Calico.cat',bytes:Uint8Array.of(1)},{path:'C:\\Petz\\Resource\\Catz\\Hexcat.cat',bytes:breed}],directories:['C:\\Petz',SKINZ,SONGZ],currentDirectory:'C:\\Petz'});
 const breeds=()=>({mounted:[{fileName:'Hexcat.cat',replaces:null,palette:'HexPal',paletteFound:true}],failed:[],palettes:['HexPal']});
 const report=await createBrowserLocalFilesRuntime({filesystem:fs,open,off:['palettes\\other.bmp','catz\\hexcat.cat'],breeds}).start();
 assert.deepEqual(report.mounted.map(m=>m.name).sort(),['HexPal.bmp','Hexcat.cat','Rain.wav']);assert.deepEqual(report.hidden.map(h=>h.name),['Other.bmp']);assert.deepEqual(report.failed,[]);
 assert.deepEqual(report.folders.find(f=>f.id==='catz').originals.map(o=>o.name),['Calico.cat']);assert.equal(fs.fileExists('C:\\Petz\\Resource\\palettes\\HexPal.bmp'),false,'a palette is the loader\'s, not a file of the game');
 // Without the breed loader (its key was not set at this start) the files are not this game's yet.
 const late=await createBrowserLocalFilesRuntime({filesystem:fs,open}).start();assert.deepEqual(late.mounted.map(m=>m.name),['Rain.wav']);
});
test('the breed loader\'s start-up key follows the breed and palette files of the store',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 setBrowserLocalBreedsActive(storage,[{folder:'songz'},{folder:'skinz'}]);assert.equal(values.has(BROWSER_LOCAL_BREEDS_ACTIVE_KEY),false);
 setBrowserLocalBreedsActive(storage,[{folder:'songz'},{folder:'catz'},{folder:'palettes'}]);assert.equal(values.get(BROWSER_LOCAL_BREEDS_ACTIVE_KEY),'2');assert.equal(BROWSER_LOCAL_BREEDS_ACTIVE_KEY,'petz-custom-breeds.active');
 setBrowserLocalBreedsActive(storage,[]);assert.equal(values.has(BROWSER_LOCAL_BREEDS_ACTIVE_KEY),false);
});

test('a Case skin is recognised by its bytes and goes to Skinz under its own name',()=>{
 const bytes=skinBmp(),found=identifyLocalFile('C:\\fakepath\\My Skin.BMP',bytes);
 assert.deepEqual([found.kind,found.folder,found.name,found.converted],['skin','skinz','My Skin.bmp',false]);assert.equal(found.bytes,bytes);
 assert.equal(identifyLocalFile('skin.wav',bytes).name,'skin.bmp','the name ending follows the content');
 assert.equal(identifyLocalFile('padded.bmp',skinBmp([1,2,3],{trailing:512})).kind,'skin');
 MOD_FILE_TYPES.skins.check(found.bytes);
});
test('a picture that is not a Case skin is refused with its size',()=>{
 code(()=>identifyLocalFile('small.bmp',skinBmp([1,2,3],{width:64,height:64})),'skin-size','64 x 64, 24-bit');
 code(()=>identifyLocalFile('deep.bmp',skinBmp([1,2,3],{bits:32})),'skin-size','800 x 600, 32-bit');
 const packed=skinBmp();new DataView(packed.buffer).setUint32(30,1,true);code(()=>identifyLocalFile('rle.bmp',packed),'skin-format');
 code(()=>identifyLocalFile('cut.bmp',skinBmp().subarray(0,1000)),'skin-format');
 code(()=>identifyLocalFile('tiny.bmp',Uint8Array.of(0x42,0x4d,0)),'skin-format');
});
test('an 800 x 600 PNG becomes the skin bitmap; another PNG is refused',()=>{
 const found=identifyLocalFile('Meadow.png',png(800,600,[60,170,80]));
 assert.deepEqual([found.kind,found.name,found.converted,found.bytes.length],['skin','Meadow.bmp',true,54+800*600*3]);
 assert.deepEqual([...found.bytes.subarray(54,57)],[80,170,60],'blue, green, red');
 checkLocalFile('skinz','Meadow.bmp',found.bytes);
 code(()=>identifyLocalFile('icon.png',png(32,32)),'skin-size','32 x 32');
 const damaged=png(800,600);damaged[60]^=255;code(()=>identifyLocalFile('bad.png',damaged),'png-unreadable','corrupt');
});
test('music is rewritten with the header of the game\'s own songs, whatever chunks the file had',()=>{
 const source=wav({hertz:330,seconds:0.25,extra:true}),found=identifyLocalFile('Rain Song.WAV',source);
 assert.deepEqual([found.kind,found.folder,found.name,found.converted],['music','songz','Rain Song.wav',true]);
 const frames=Math.round(22050*0.25);assert.deepEqual(header(found.bytes),{riff:36+frames,fmt:16,tag:1,channels:1,rate:22050,byteRate:22050,align:1,bits:8,data:frames});
 assert.equal(found.bytes.length,44+frames);assert.deepEqual(found.bytes.subarray(44),source.subarray(source.length-frames));
 assert.equal(found.info.seconds,frames/22050);
 const plain=wav({bits:16,seconds:0.1}),same=identifyLocalFile('a.wav',plain);assert.equal(same.converted,false,'a file that already has that header is kept byte for byte');assert.deepEqual(same.bytes,plain);
 const stereo=identifyLocalFile('s.wav',wav({rate:44100,channels:2,bits:16,seconds:0.1}));assert.deepEqual([header(stereo.bytes).align,header(stereo.bytes).byteRate],[4,176400]);
});
test('a data chunk that claims more than the file holds, or ends inside a frame, gives whole frames only',()=>{
 const lying=identifyLocalFile('a.wav',wav({bits:16,seconds:0.1,claim:0xfffffff0}));assert.equal(header(lying.bytes).data,Math.round(2205)*2);
 const odd=identifyLocalFile('b.wav',wav({bits:16,channels:2,seconds:0.1,oddTail:3}));assert.equal(header(odd.bytes).data%4,0);assert.equal(odd.bytes.length,44+header(odd.bytes).data);
});
test('the original WaveFile::Load reads a rewritten file from the game folder as plain PCM',()=>{
 for(const options of [{},{bits:16},{rate:44100,channels:2,bits:16},{extra:true,oddTail:1},{rate:8000},{rate:48000,channels:2}]){
  const {bytes}=identifyLocalFile('t.wav',wav({seconds:0.05,...options})),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeWaveFileLoadingStackBytes:(_w,n)=>new Uint8Array(n).fill(0xa5)};
  const fs=createBrowserRuntimeFilesystem({files:[{path:SONGZ+'\\tune.wav',bytes}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'}),platform=createBrowserNativeReadFilePlatform({filesystem:fs,fallback:{getLastError:()=>0}});Object.assign(world,platform.hostServices,createBrowserAcmPlatform(heap).hostServices);
  const waves=createNativeSoundWavePlayback(world),waveFile=waves.construct(world.allocateNativePetConstruction(0x128));
  assert.equal(createNativeWaveFileLoading(world).load(waveFile,SONGZ+'\\tune.wav'),1);assert.equal(waveFile.field11c,header(bytes).data);assert.deepEqual(heap.bytes(waveFile.field118).subarray(0,waveFile.field11c),bytes.subarray(44));
  const format=heap.bytes(waveFile.field0),f=new DataView(format.buffer,format.byteOffset);assert.deepEqual([f.getUint16(0,true),f.getUint16(2,true),f.getUint32(4,true),f.getUint16(14,true)],[1,header(bytes).channels,header(bytes).rate,header(bytes).bits]);
  assert.equal(platform.diagnostics().openFiles,0);
 }
});
test('audio the game cannot play is refused with the reason',()=>{
 code(()=>identifyLocalFile('f.wav',wav({tag:3,bits:16})),'wave-compressed','float');
 code(()=>identifyLocalFile('a.wav',wav({tag:2,bits:16})),'wave-compressed','ADPCM');
 code(()=>identifyLocalFile('q.wav',wav({channels:6,bits:16,seconds:0.01})),'wave-channels','6');
 code(()=>identifyLocalFile('d.wav',wav({bits:24,seconds:0.01})),'wave-bits','24');
 code(()=>identifyLocalFile('r.wav',wav({rate:96000,bits:16,seconds:0.01})),'wave-rate','96000');
 code(()=>identifyLocalFile('z.wav',wav({seconds:0})),'wave-empty');
 code(()=>identifyLocalFile('l.wav',wav({rate:8000,seconds:601})),'wave-long','11');
 code(()=>identifyLocalFile('g.wav',wav({rate:48000,channels:2,seconds:176})),'wave-large','65');assert.equal(identifyLocalFile('g.wav',wav({rate:48000,channels:2,seconds:174})).kind,'music');
 const cut=wav({seconds:0.1}).subarray(0,30);code(()=>identifyLocalFile('c.wav',cut),'wave-damaged','format');
 const noData=wav({seconds:0.1}).subarray(0,36);code(()=>identifyLocalFile('n.wav',noData),'wave-damaged','data');
 const many=new Uint8Array(12+70*8);many.set(wav({seconds:0}).subarray(0,12));for(let i=0;i<70;i++)many.set([106,117,110,107],12+i*8);code(()=>identifyLocalFile('m.wav',many),'wave-damaged','chunks');
});
test('a playscene made in the Editor is read whole and goes to Playscenes under its own name',()=>{
 const bytes=fullEditorPlayscene(),found=identifyLocalFile('C:\\fakepath\\Flower Corner.ENV',bytes);
 assert.deepEqual([found.kind,found.folder,found.name,found.converted],['playscene','area','Flower Corner.env',false]);assert.equal(found.bytes,bytes);
 assert.deepEqual(found.info,{objects:{ledges:1,mouseholes:1,below:1,above:1,interactions:2,paths:2},pictures:6,sounds:5});
 assert.equal(identifyLocalFile('scene.bmp',buildEditorPlayscene()).name,'scene.env','the name ending follows the content');
 // Its name is its name in Go To: 49 characters, ASCII, no dot.
 code(()=>identifyLocalFile('x'.repeat(50)+'.env',bytes),'name','playscene-length');code(()=>identifyLocalFile('My.Scene.env',bytes),'name','playscene');code(()=>identifyLocalFile('Jard\u00edn.env',bytes),'name','playscene');
 code(()=>localFileName('a.b.env','playscene'),'name','playscene');assert.equal(localFileName('x'.repeat(49),'playscene').length,53);
 // What the reader refuses, by the sentence the window has for it.
 code(()=>identifyLocalFile('cut.env',bytes.subarray(0,bytes.length-9)),'playscene-damaged','truncated: sound Loop 05.WAV');
 code(()=>identifyLocalFile('count.env',buildEditorPlayscene({},{ledges:0x7fffffff})),'playscene-damaged','count: ledge');
 code(()=>identifyLocalFile('deep.env',buildEditorPlayscene({backdrop:playsceneBmp(8,8,4)})),'playscene-picture','picture: backdrop depth');
 code(()=>identifyLocalFile('icon.env',buildEditorPlayscene({icon:playsceneIcon(32,32,16)})),'playscene-picture','icon: depth');
 code(()=>identifyLocalFile('quiet.env',buildEditorPlayscene({background:[['Gone.wav'],[],[],[]]})),'playscene-sound','sound-missing: Gone.wav');
 // The folder is external: the Local Files store never holds a playscene.
 code(()=>checkLocalFile('area','Flower Corner.env',bytes),'folder','area');
});
test('breeds, toys, clothes, the game\'s playscenes, pets, programs, archives and unknown files are refused by what they are',()=>{
 const files=refused(),expected={'Mystery.cat':'breed:module','Ball.toy':'item','Hat.clo':'item','Garden.env':'playscene-unsupported','tool.exe':'program','Mine.env':'playscene-damaged','Friend.pet':'pet','pack.zip':'archive','pack.petzmod':'mod-pack','song.mp3':'wave-compressed','notes.txt':'unknown'};
 assert.deepEqual(Object.keys(files).sort(),Object.keys(expected).sort());
 for(const [name,bytes]of Object.entries(files))code(()=>identifyLocalFile(name,bytes),expected[name]);
 code(()=>identifyLocalFile('breed.bmp',files['Mystery.cat']),'program'); //a module under a picture's name is still a module
 code(()=>identifyLocalFile('empty.bmp',new Uint8Array(0)),'empty');code(()=>identifyLocalFile('x.bmp','BM'),'unreadable');
 const huge=new Uint8Array(LOCAL_FILE_LIMITS.fileBytes+1);huge.set([0x42,0x4d]);code(()=>identifyLocalFile('huge.bmp',huge),'too-large','32');
});
test('names: the game\'s ANSI paths, no path parts, bounded, never a mod\'s name',()=>{
 assert.equal(localFileName('..\\..\\Windows\\evil.bmp','skin'),'evil.bmp');assert.equal(localFileName('/etc/Caf\u00e9 au lait.png','skin'),'Caf\u00e9 au lait.bmp');
 assert.equal(localFileName('no-ending','music'),'no-ending.wav');assert.equal(localFileName('a.b.c.WAV','music'),'a.b.c.wav');
 for(const [name,detail]of [['.bmp','empty'],['x'.repeat(101)+'.bmp','length'],[' lead.bmp','characters'],['dot..bmp','characters'],['what?.bmp','characters'],['\u4e2d\u6587.bmp','characters'],['\ud83d\ude00.bmp','characters'],['tab\t.bmp','characters'],['euro\u20ac.bmp','characters'],['mod_abc.bmp','reserved'],['MOD_x.bmp','reserved']])code(()=>localFileName(name,'skin'),'name',detail);
 assert.equal(localFileName('x'.repeat(100)+'.bmp','skin').length,104);
 code(()=>localFileName('a.bmp','breed'),'name');
});
test('a stored file must already be exactly what the window stores, in a folder that takes its kind',()=>{
 const song=identifyLocalFile('a.wav',wav({extra:true,seconds:0.05})).bytes;
 assert.equal(checkLocalFile('songz','a.wav',song).kind,'music');assert.equal(checkLocalFile('skinz','s.bmp',skinBmp()).kind,'skin');
 code(()=>checkLocalFile('songz','a.wav',wav({extra:true,seconds:0.05})),'stored','bytes');
 code(()=>checkLocalFile('skinz','a.wav',song),'stored','kind');code(()=>checkLocalFile('songz','A.WAV',song),'stored','name');code(()=>checkLocalFile('songz','..\\a.wav',song),'stored','name');
 code(()=>checkLocalFile('toyz','a.toy',song),'stored','kind');code(()=>checkLocalFile('catz','a.cat',song),'stored','kind');code(()=>checkLocalFile('nowhere','a.wav',song),'folder');
 code(()=>checkLocalFile('skinz','p.bmp',png(800,600)),'stored','bytes');
});
test('the folder table: every kind has one folder that takes it, the others say why they take nothing',()=>{
 assert.deepEqual(LOCAL_FILE_FOLDERS.map(f=>f.id),['petz','returned','runaway','skinz','splash','songz','sounds','catz','dogz','pigz','bunnyz','horsez','palettes','textures','toyz','clothes','area','wallpapers','hostz']);
 for(const [kind,row]of Object.entries(LOCAL_FILE_KINDS))assert.equal(LOCAL_FILE_FOLDERS.find(f=>f.id===row.folder).accepts,kind);
 // Petz, first: the player's pets, in the game's pet storage (Adopted Petz). Nothing of it is this store's or its backup's,
 // a pet is never a stored kind. Its switch belongs to the roster.
 const petz=LOCAL_FILE_FOLDERS[0];assert.deepEqual([petz.path,petz.accepts,petz.external,petz.pets,petz.switch,petz.offer],['C:\\Petz\\Adopted Petz','pet',true,true,true,undefined]);
 assert.equal(LOCAL_FILE_KINDS.pet,undefined);const pet=ADOPTION_NAMES.adopted+'.pet';assert.deepEqual([...localFilesOff(['petz\\'+pet.toLowerCase()])],['petz\\'+pet.toLowerCase()]);code(()=>checkLocalFile('petz',pet,new Uint8Array(0x400)),'folder','petz');
 for(const folder of LOCAL_FILE_FOLDERS)assert.ok(Boolean(folder.accepts)!==Boolean(folder.unsupported)&&/^C:\\Petz\\/.test(folder.path));
 assert.equal(browserLocalFileBackupPath('songz','a.wav'),'Resource\\Songz\\a.wav');assert.equal(browserLocalFileBackupPath('skinz','s.bmp'),'Skinz\\s.bmp');assert.equal(browserLocalFileBackupPath('splash','Logo.bmp'),'Splash\\Logo.bmp');
 assert.equal(browserLocalFileBackupPath('catz','Hexcat.cat'),'Resource\\Catz\\Hexcat.cat');assert.equal(browserLocalFileBackupPath('dogz','Rex.dog'),'Resource\\Dogz\\Rex.dog');assert.equal(browserLocalFileBackupPath('palettes','HexPal.bmp'),'Resource\\palettes\\HexPal.bmp');
 assert.deepEqual(LOCAL_FILE_FOLDERS.filter(f=>f.prepared).map(f=>f.id),['catz','dogz','pigz','bunnyz','horsez','palettes']);
});

const original=wav({seconds:0.05,hertz:200});
const filesystem=()=>createBrowserRuntimeFilesystem({files:[{path:SONGZ+'\\Blinky.wav',bytes:original},{path:SONGZ+'\\Pop.wav',bytes:original},{path:'C:\\Petz\\Resource\\Catz\\Calico.cat',bytes:Uint8Array.of(1,2,3)}],directories:['C:\\Petz',SKINZ,'C:\\Petz\\Resource\\Toyz'],currentDirectory:'C:\\Petz'});
async function stored(folder,name,bytes){return{key:localFileKey(folder,name),folder,name,id:await sha(bytes),size:bytes.length,stat:{ctime:10,mtime:11},bytes};}
// A store as a start on the page reads it: its records (records), then each file read (read); damaged: records the
// store leaves out, as its records() names them.
function store(files,damaged=[]){const opened=[];return{opened,open:async()=>{const entry={closed:false};opened.push(entry);return{loadFiles:async()=>({files:files.map(f=>({...f})),damaged}),records:async()=>({rows:files.map(({bytes,...row})=>row).sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0),damaged:damaged.map(d=>({...d}))}),read:async key=>{const f=files.find(f=>f.key===key);return f?{...f}:null;},close(){entry.closed=true;}};}};}
const song=name=>identifyLocalFile(name,wav({seconds:0.05,hertz:900,bits:16})).bytes;

test('a texture folder routes BMPs without a voice pack and preserves other destinations',async()=>{
 await loadLocalBreedTools();
 const file={name:'Pattern.BMP'},bytes=paletteBitmap(CHECK_PALETTE);
 const rows=[
  {file,path:['Resource','Textures'],archive:'assets'},
  {file,path:['Resource','Textures','custom'],archive:'assets'},
  {file,path:['textures']},
  {file,path:['textures','nested','set']},
  {file,path:['RESOURCE','TEXTURES'],folder:'palettes'},
  {file,path:['Palettes']},
  {file,path:[]},
  {file,path:['Other','Textures']},
  {file:{name:'Notes.txt'},path:['Textures']}
 ];
 preparePetFolders(rows);
 assert.deepEqual(rows.map(row=>row.folder),['textures','textures','textures','textures','palettes',undefined,undefined,undefined,undefined]);
 assert.deepEqual(rows.slice(0,8).map(({folder})=>identifyLocalFile(file.name,bytes,{folder}).kind),
  ['texture','texture','texture','texture','palette','palette','palette','palette']);
 const withPet=[{file:{name:'Imported.pet'},path:[]},{file,path:['Resource','Textures','custom']}];
 preparePetFolders(withPet);
 assert.deepEqual(withPet.map(row=>[row.file.name,row.folder]),[['Pattern.BMP','textures'],['Imported.pet',undefined]]);
});

test('a short texture palette expands without changing color entries, indices or row padding',()=>{
 const original=paletteBitmap(CHECK_PALETTE,{width:3,height:2});
 const compact=new Uint8Array(66+8),header=new DataView(compact.buffer);
 compact.set(original.subarray(0,66));
 header.setUint32(2,compact.length,true);header.setUint32(10,66,true);header.setUint32(46,3,true);
 compact.set([0,1,2,255,2,1,0,255],66);
 const name='Stripe.bmp',found=identifyLocalFile(name,compact,{folder:'textures'});
 assert.equal(found.converted,true);
 assert.deepEqual(found.bytes.slice(54,66),compact.slice(54,66));
 assert.deepEqual(found.bytes.slice(1078),compact.slice(66));
 assert.deepEqual(checkLocalFile('textures',name,found.bytes).info,{width:3,height:2,bits:8});
 compact[66]=3;
 code(()=>identifyLocalFile(name,compact,{folder:'textures'}),'texture-format');
});

test('Textures distinguishes coat bitmaps from palettes and skins across import, backup and startup',async()=>{
 const bytes=paletteBitmap(CHECK_PALETTE,{width:4,height:2}),name='Coat.bmp';
 await loadLocalBreedTools();
 assert.equal(identifyLocalFile(name,bytes).kind,'palette');
 assert.equal(identifyLocalFile(name,bytes,{folder:'textures'}).kind,'texture');
 assert.equal(checkLocalFile('textures',name,skinBmp()).info.bits,24);
 for(const [offset,value] of [[10,54],[18,0],[22,-2],[30,1],[46,12]]){
  const broken=bytes.slice();new DataView(broken.buffer).setInt32(offset,value,true);
  code(()=>checkLocalFile('textures',name,broken),'texture-format');
 }
 code(()=>checkLocalFile('textures',name,bytes.slice(0,-1)),'texture-format');
 const file=await stored('textures',name,bytes),path=browserLocalFileBackupPath(file.folder,name);
 const restored=await browserLocalFileBackupEntries([{path,id:file.id,size:file.size,...file.stat}],async member=>{
  assert.equal(member,'Local Files/Textures/Coat.bmp');return {bytes};
 });
 assert.equal(restored[0].key,file.key);
 for(const disabled of [false,true]){
  const fs=filesystem(),world={},off=disabled?[file.key]:[];
  const report=await createBrowserLocalFilesRuntime({filesystem:fs,world,open:store([file]).open,off}).start();
  assert.deepEqual(report.failed,[]);
  assert.equal(report.mounted.length,disabled?0:1);
  if(disabled){assert.equal(world.localTexturePath,undefined);continue;}
  const resolved=world.localTexturePath(new TextEncoder().encode('\\art\\textures\\COAT.BMP\0'));
  assert.equal(resolved,'C:\\Petz\\Resource\\Textures\\Coat.bmp');
  assert.deepEqual(fs.fileBytes(resolved),bytes);
  assert.equal(world.localTexturePath('other.bmp'),null);
 }
});

test('at start the player\'s files enter their folders; one named like a game file takes its place',async()=>{
 const fs=filesystem(),mine=song('Blinky.wav'),files=[await stored('skinz','Sunset.bmp',skinBmp()),await stored('songz','blinky.wav',mine),await stored('songz','Rain.wav',song('Rain.wav'))],s=store(files);
 const runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:s.open}),report=await runtime.start();
 assert.deepEqual(fs.fileBytes(SONGZ+'\\Blinky.wav'),mine);assert.deepEqual(fs.fileBytes(SONGZ+'\\Pop.wav'),original);assert.deepEqual(fs.fileBytes(SKINZ+'\\Sunset.bmp'),skinBmp());
 assert.deepEqual(listLocalFilesFolder(fs,SONGZ).map(r=>r.name),['blinky.wav','Pop.wav','Rain.wav'],'the folder lists one file per name');
 assert.deepEqual(report.folders.find(f=>f.id==='songz').originals,[{name:'Blinky.wav',size:original.length},{name:'Pop.wav',size:original.length}],'what the game had before');
 assert.deepEqual(report.folders.find(f=>f.id==='skinz').originals,[]);assert.deepEqual(report.folders.find(f=>f.id==='catz').originals,[{name:'Calico.cat',size:3}]);assert.deepEqual(report.folders.find(f=>f.id==='dogz').originals,[],'a folder the game does not have is empty');
 assert.deepEqual(report.mounted.map(m=>[m.folder,m.name,m.size]),[['skinz','Sunset.bmp',skinBmp().length],['songz','blinky.wav',mine.length],['songz','Rain.wav',mine.length]]);
 assert.deepEqual(report.failed,[]);assert.equal(report.started,true);assert.ok(s.opened.every(o=>o.closed));
 assert.deepEqual(runtime.skins(),[{label:'Sunset',path:SKINZ+'\\Sunset.bmp'}]);
 assert.deepEqual(await runtime.start(),report,'a second call mounts nothing again');assert.equal(s.opened.length,1);
});
test('a stored file that fails a check is left out and named; the others load and the game starts',async()=>{
 const fs=filesystem(),good=await stored('songz','Rain.wav',song('Rain.wav')),hostile=await stored('songz','Evil.wav',wav({seconds:0.05,extra:true})),module={...await stored('songz','Breed.wav',Uint8Array.of(0x4d,0x5a,0,0))},misplaced=await stored('toyz','x.toy',skinBmp());
 const report=await createBrowserLocalFilesRuntime({filesystem:fs,open:store([hostile,good,module,misplaced],[{folder:'skinz',name:'Torn.bmp',code:'stored'}]).open}).start();
 assert.deepEqual(report.mounted.map(m=>m.name),['Rain.wav']);
 assert.deepEqual(report.failed,[{folder:'skinz',name:'Torn.bmp',code:'stored'},{folder:'toyz',name:'x.toy',code:'file'},{folder:'songz',name:'Breed.wav',code:'program'},{folder:'songz',name:'Evil.wav',code:'stored'}],'store errors, catalog items, then lazy files');
 assert.equal(fs.fileExists(SONGZ+'\\Evil.wav'),false);assert.equal(fs.fileExists('C:\\Petz\\Resource\\Toyz\\x.toy'),false);
});
test('a store that cannot be opened leaves the game as it is',async()=>{
 const fs=filesystem(),report=await createBrowserLocalFilesRuntime({filesystem:fs,open:async()=>{throw new LocalFileError('store','blocked');}}).start();
 assert.deepEqual(report.failed,[{folder:'',name:'',code:'store'}]);assert.deepEqual(report.mounted,[]);assert.deepEqual(listLocalFilesFolder(fs,SONGZ).map(r=>r.name),['Blinky.wav','Pop.wav']);
 const other=await createBrowserLocalFilesRuntime({filesystem:filesystem(),open:async()=>{throw Error('boom');}}).start();assert.equal(other.failed[0].code,'store');
});
test('skins and songs enter and leave a running game',async()=>{
 const fs=filesystem(),files=[],s=store(files),runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:s.open});
 assert.equal(runtime.snapshot().started,false,'opened from the window, nothing was mounted at start');
 files.push(await stored('skinz','Sunset.bmp',skinBmp()));assert.deepEqual(await runtime.sync({folder:'skinz',name:'Sunset.bmp'}),{applied:true});
 assert.deepEqual(fs.fileBytes(SKINZ+'\\Sunset.bmp'),skinBmp());assert.deepEqual(runtime.skins().map(x=>x.label),['Sunset']);
 files[0]=await stored('skinz','Sunset.bmp',skinBmp([9,9,9]));await runtime.sync({folder:'skinz',name:'sunset.BMP'});assert.deepEqual(fs.fileBytes(SKINZ+'\\Sunset.bmp'),skinBmp([9,9,9]),'replaced by the player');
 files.length=0;assert.deepEqual(await runtime.sync({folder:'skinz',name:'Sunset.bmp'}),{applied:true});assert.equal(fs.fileExists(SKINZ+'\\Sunset.bmp'),false);assert.deepEqual(runtime.skins(),[]);
 files.push(await stored('songz','Rain.wav',song('Rain.wav')));assert.deepEqual(await runtime.sync({folder:'songz',name:'Rain.wav'}),{applied:true});
 const path=SONGZ+'\\Rain.wav',stock=SONGZ+'\\Blinky.wav',original=fs.fileBytes(stock);
 assert.ok(original);assert.ok(fs.fileExists(path));
 await runtime.switchFiles('songz',['songz\\rain.wav','songz\\blinky.wav']);
 assert.ok(!fs.fileExists(path)&&!fs.fileExists(stock));assert.equal(runtime.snapshot().hidden.length,2);
 await runtime.switchFiles('songz',[]);
 assert.deepEqual(fs.fileBytes(stock),original);assert.deepEqual(fs.fileBytes(path),files[0].bytes);
 assert.deepEqual(runtime.snapshot().hidden,[]);
 assert.deepEqual(await runtime.sync({folder:'catz',name:'a.cat'}),{applied:false});assert.deepEqual(await runtime.sync({}),{applied:false});assert.ok(s.opened.every(o=>o.closed));
});
test('the Playscenes folder lists the game\'s stored playscenes as the player\'s; nothing of it is mounted or synced here',async()=>{
 const AREA='C:\\Petz\\Resource\\Area',scene=fullEditorPlayscene(),module=Uint8Array.of(0x4d,0x5a,0,0);
 const fs=createBrowserRuntimeFilesystem({files:[{path:AREA+'\\Kitchen.env',bytes:module},{path:AREA+'\\Garden.env',bytes:scene},{path:AREA+'\\Stray.env',bytes:scene}],directories:['C:\\Petz',SKINZ],currentDirectory:'C:\\Petz'});
 const playscenes={list:()=>[{name:'Garden.env',id:'a'.repeat(64),path:AREA+'\\Garden.env'}]},misplaced=await stored('area','Other.env',scene);
 const runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:store([misplaced]).open,playscenes}),report=await runtime.start();
 assert.deepEqual(report.playscenes,[{key:'area\\garden.env',folder:'area',name:'Garden.env',id:'a'.repeat(64),size:scene.length}]);
 // The rest of the folder is the game's: its modules, and any file the store does not own.
 assert.deepEqual(report.folders.find(f=>f.id==='area').originals,[{name:'Kitchen.env',size:4},{name:'Stray.env',size:scene.length}]);
 assert.deepEqual(report.failed,[{folder:'area',name:'Other.env',code:'folder'}]);assert.deepEqual(report.mounted,[]);assert.equal(fs.fileExists(AREA+'\\Other.env'),false);
 assert.deepEqual(await runtime.sync({folder:'area',name:'Garden.env'}),{applied:false});
 // Without the game's store owner (a build without playscene storage) the folder is all the game's.
 const bare=createBrowserLocalFilesRuntime({filesystem:fs,open:store([]).open}).snapshot();assert.deepEqual(bare.playscenes,[]);assert.equal(bare.folders.find(f=>f.id==='area').originals.length,3);
});
test('removing a live skin override restores the built-in bytes',async()=>{
 const fs=createBrowserRuntimeFilesystem({files:[{path:SKINZ+'\\Travel.bmp',bytes:skinBmp([5,5,5])}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'}),files=[await stored('skinz','travel.bmp',skinBmp())];
 const runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:store(files).open});
 assert.deepEqual(await runtime.sync({folder:'skinz',name:'travel.bmp'}),{applied:true});assert.deepEqual(fs.fileBytes(SKINZ+'\\Travel.bmp'),skinBmp());
 files.length=0;await runtime.sync({folder:'skinz',name:'travel.bmp'});assert.deepEqual(fs.fileBytes(SKINZ+'\\Travel.bmp'),skinBmp([5,5,5]));
});

test('backup entries: paths stay inside the two folders and every file passes the upload checks again',async()=>{
 const skin=skinBmp(),tune=song('Rain.wav'),files=new Map([[await sha(skin),skin],[await sha(tune),tune]]),row=async(path,bytes,extra={})=>({id:await sha(bytes),path,size:bytes.length,ctime:5,mtime:6,...extra});
 // read(member) as Restore answers it: the bytes the backup holds as that member (here those of the listed entry whose
 // path names it, by content ID), and no Blob of its own.
 const reader=(list,map=files)=>async member=>{const listed=(Array.isArray(list)?list:[]).find(e=>typeof e?.path==='string'&&'Local Files/'+e.path.split('\\').slice(-2).join('/')===member),bytes=listed&&map.get(listed.id);return bytes?{bytes,blob:null}:null;};
 const list=[await row('Skinz\\Sunset.bmp',skin),await row('Resource\\Songz\\Rain.wav',tune)],entries=await browserLocalFileBackupEntries(list,reader(list));
 assert.deepEqual(entries.map(e=>[e.key,e.folder,e.name,e.size,e.stat,e.member]),[['skinz\\sunset.bmp','skinz','Sunset.bmp',skin.length,{mtime:6,ctime:5},'Local Files/Skinz/Sunset.bmp'],['songz\\rain.wav','songz','Rain.wav',tune.length,{mtime:6,ctime:5},'Local Files/Songz/Rain.wav']]);
 assert.ok(entries[0].blob instanceof Blob);assert.deepEqual(new Uint8Array(await entries[0].blob.arrayBuffer()),skin,'an entry keeps a Blob of the bytes, not the bytes');
 const refuses=async(list,message,map=files)=>assert.rejects(browserLocalFileBackupEntries(list,reader(list,map)),error=>{assert.match(error.message,message);return true;});
 await refuses([await row('Skinz\\..\\Adopted Petz\\a.bmp',skin)],/paths must be/);await refuses([await row('Resource\\Toyz\\a.bmp',skin)],/paths must be/);await refuses([await row('Skinz\\sub\\a.bmp',skin)],/paths must be/);
 await refuses([await row('Skinz\\Rain.wav',tune)],/cannot use: Rain\.wav \(stored\)/);await refuses([await row('Skinz\\mod_a.bmp',skin)],/cannot use/);
 await refuses([await row('Skinz\\a.bmp',skin),await row('Skinz\\A.bmp',skin)],/cannot use|duplicate/);await refuses([await row('Skinz\\a.bmp',skin),await row('Skinz\\a.bmp',skin)],/duplicate/);
 await refuses([{...await row('Skinz\\a.bmp',skin),size:1}],/size mismatch/);await refuses([await row('Skinz\\a.bmp',skin,{extra:1})],/malformed/);await refuses([{...await row('Skinz\\a.bmp',skin),ctime:2**40}],/file times/);
 await refuses([{...await row('Skinz\\a.bmp',skin),id:'0'.repeat(64)}],/do not match/);await refuses('nothing',/malformed/);
 const raw=wav({seconds:0.05,extra:true});await refuses([await row('Resource\\Songz\\Raw.wav',raw)],/cannot use: Raw\.wav \(stored\)/,new Map([[await sha(raw),raw]]));
 const swapped=new Map([[await sha(skin),tune]]);await refuses([{...await row('Skinz\\a.bmp',skin),size:tune.length}],/checksum mismatch/,swapped);
 await refuses(Array.from({length:LOCAL_FILE_LIMITS.files+1},()=>({})),/^It has 1001 local files, and this game keeps at most 1000 of them\.$/);
 // Playscenes are in the backup's own playscenes section, never here.
 const scene=fullEditorPlayscene();await refuses([await row('Resource\\Area\\Garden.env',scene)],/paths must be/,new Map([[await sha(scene),scene]]));
});
test('the start-up key follows the number of stored files',()=>{
 const values=new Map(),storage={setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 setBrowserLocalFilesActive(storage,3);assert.equal(values.get(BROWSER_LOCAL_FILES_ACTIVE_KEY),'3');setBrowserLocalFilesActive(storage,0);assert.equal(values.size,0);
 setBrowserLocalFilesActive(null,1);setBrowserLocalFilesActive({setItem(){throw Error('full');}},1);
});

test('the player backup carries local files in their own section and restores them through the upload checks',async()=>{
 const skin=skinBmp(),tune=song('Rain.wav'),calls=[],local=[await stored('skinz','Sunset.bmp',skin),await stored('songz','Rain.wav',tune)];
 const recording=kind=>({async loadFiles(){return[];},async restoreFiles(entries){calls.push([kind,entries.length]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});
 // The local files store as Back Up reads it (its records, then each file read and checked) and Restore writes it.
 const localStore=(files,{room=true}={})=>({async list(){return files.map(({bytes,...row})=>row);},async backupEntry(key){const f=files.find(f=>f.key===key);if(!f)return null;const {bytes,...row}=f;return{...row,blob:new Blob([bytes]),crc:crc32(bytes)};},async fits(entries){calls.push(['fits',entries.map(e=>e.key)]);if(!room)throw new LocalFileError('store-quota','128');return true;},async restoreFiles(entries){calls.push(['local',entries.map(e=>[e.folder,e.name,e.size])]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});
 const stores={pets:recording('pets'),playscenes:recording('playscenes'),photos:recording('photos'),uploads:recording('uploads')};
 const backup=await exportBrowserPlayerBackup({...stores,localFiles:localStore(local)});
 assert.deepEqual([backup.localFiles,backup.localFileBytes],[2,skin.length+tune.length]);
 const members=unzipSync(new Uint8Array(await backup.file.arrayBuffer())),manifest=JSON.parse(new TextDecoder().decode(members['backup.json']));
 assert.deepEqual(Object.keys(members),['backup.json','Local Files/Skinz/Sunset.bmp','Local Files/Songz/Rain.wav']);assert.deepEqual(members['Local Files/Songz/Rain.wav'],tune);
 assert.deepEqual(manifest.localFiles,[{id:await sha(skin),path:'Skinz\\Sunset.bmp',size:skin.length,ctime:10,mtime:11},{id:await sha(tune),path:'Resource\\Songz\\Rain.wav',size:tune.length,ctime:10,mtime:11}]);
 // Restore: checked, found to fit, then added after the other files.
 let closed=0;const result=await restoreBrowserPlayerBackup({...stores,localFiles:localStore([]),file:backup.file,beforeRestore:async()=>{closed=calls.length;return true;}});
 assert.deepEqual(result.localFiles,{imported:2,duplicates:0,kept:0,total:2});
 assert.deepEqual(calls.at(-1),['local',[['skinz','Sunset.bmp',skin.length],['songz','Rain.wav',tune.length]]]);assert.deepEqual(calls[0],['fits',['skinz\\sunset.bmp','songz\\rain.wav']]);assert.equal(closed,1,'the fit is checked before the game closes');
 // No room: nothing is written, the game is not closed.
 calls.length=0;let asked=false;await assert.rejects(restoreBrowserPlayerBackup({...stores,localFiles:localStore([],{room:false}),file:backup.file,beforeRestore:async()=>{asked=true;return true;}}),/no room for the local files/);assert.equal(asked,false);assert.deepEqual(calls.map(c=>c[0]),['fits']);
 // A build or caller without the store refuses the backup rather than dropping the files.
 await assert.rejects(restoreBrowserPlayerBackup({...stores,file:backup.file}),/local files store/);
 // With no local files the backup has no such section and reads as before.
 const plain=await exportBrowserPlayerBackup({...stores,localFiles:localStore([])});assert.equal(plain.localFiles,undefined);
 const plainManifest=JSON.parse(new TextDecoder().decode(unzipSync(new Uint8Array(await plain.file.arrayBuffer()))['backup.json']));assert.deepEqual(Object.keys(plainManifest),['format','version','pets','playscenes','photos','uploads']);
 assert.deepEqual(Object.keys(await restoreBrowserPlayerBackup({...stores,file:plain.file})),['pets','playscenes','photos','uploads']);
 // A damaged stored file stops the backup by name.
 const torn={key:'songz\\torn.wav',folder:'songz',name:'Torn.wav',id:'0'.repeat(64),size:9,stat:{ctime:10,mtime:11}},damaged=localStore(local);
 await assert.rejects(exportBrowserPlayerBackup({...stores,localFiles:{...damaged,async list(){return[...await damaged.list(),torn];},async backupEntry(key){if(key===torn.key)throw new LocalFileError('stored','checksum');return damaged.backupEntry(key);}}}),/damaged: Torn\.wav/);
});
// What Back Up and Restore say when a local file stops them is the page's catalog (i18n), else the English one's; the
// file's name stays as it is, braces too, and an entry the page's catalog leaves out stays English.
test('a local file that stops Back Up or Restore is named in the page\'s words',async()=>{
 const english=createBrowserI18n(),i18n=createBrowserI18n({messages:{'backup.reason.localFileDamaged':'Damaged: {name}','backup.reason.localFileUnreadable':'Not now: {name}','restore.reason.noRoom':'No room here.','restore.reason.localFileCount':'{count} files, {limit} kept.'}});
 const recording=()=>({async loadFiles(){return[];},async restoreFiles(entries){return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}}),stores={pets:recording(),playscenes:recording(),photos:recording()};
 const torn={key:'songz\\torn {name}.wav',folder:'songz',name:'Torn {name}.wav',id:'0'.repeat(64),size:9,stat:{ctime:10,mtime:11}};
 const backUp=async(error,options={})=>{try{await exportBrowserPlayerBackup({...stores,...options,localFiles:{async list(){return[torn];},async backupEntry(){throw error;}}});}catch(reason){return reason.message;}assert.fail('the backup was made');};
 const damaged=new LocalFileError('stored','checksum'),busy=new LocalFileError('store','read');
 assert.equal(await backUp(damaged),'A local file is damaged: Torn {name}.wav. Delete it in File > File Manager..., then back up again.');
 assert.equal(await backUp(busy),'A local file could not be read just now: Torn {name}.wav. Nothing was changed. Back up again.');
 assert.equal(await backUp(busy),english.t('backup.reason.localFileUnreadable',{name:torn.name}));
 assert.equal(await backUp(damaged,{i18n}),'Damaged: Torn {name}.wav');assert.equal(await backUp(busy,{i18n}),'Not now: Torn {name}.wav');
 // No room for the backup's local files: refused before the game closes, in the page's words.
 const tune=song('Rain.wav'),file=await stored('songz','Rain.wav',tune),{bytes,...row}=file;
 const made=await exportBrowserPlayerBackup({...stores,localFiles:{async list(){return[row];},async backupEntry(){return{...row,blob:new Blob([bytes]),crc:crc32(bytes)};}}});
 const full={async fits(){throw new LocalFileError('store-quota','128');},async restoreFiles(){assert.fail('written without room');}};
 const restore=async(options={})=>{try{await restoreBrowserPlayerBackup({...stores,...options,localFiles:full,file:made.file,beforeRestore:()=>assert.fail('closed without room')});}catch(reason){return reason.message;}assert.fail('restored without room');};
 assert.equal(await restore(),'This browser has no room for the local files of this backup. Delete some in File > File Manager..., then restore again.');
 assert.equal(await restore({i18n}),'No room here.');
 // The store's bounds, in the page's words; the size, which the injected catalog leaves out, in English.
 await assert.rejects(browserLocalFileBackupEntries(Array.from({length:LOCAL_FILE_LIMITS.files+1},()=>({})),async()=>null,undefined,i18n),{message:'1001 files, 1000 kept.'});
 await assert.rejects(browserLocalFileBackupEntries([{size:LOCAL_FILE_LIMITS.totalBytes+524288}],async()=>null,undefined,i18n),{message:'Its local files take 1024.5 MB together, and this game keeps at most 1024 MB of them.'});
});
test('a backup whose local files were changed is refused whole',async()=>{
 const tune=song('Rain.wav'),recording=()=>({async loadFiles(){return[];},async restoreFiles(e){return{imported:e.length,duplicates:0,kept:0,total:e.length};}}),stores={pets:recording(),playscenes:recording(),photos:recording()};
 const target={async fits(){return true;},async restoreFiles(){throw Error('must not be written');}};
 const build=async(member,path,bytes)=>new File([encodeBackupArchive('backup.json',{format:'petz-player-backup',version:1,pets:[],playscenes:[],photos:[],localFiles:[{id:await sha(bytes),path,size:bytes.length,ctime:1,mtime:2}]},{[member]:bytes})],'b.zip');
 const refuses=async(member,path,bytes,message)=>assert.rejects(restoreBrowserPlayerBackup({...stores,localFiles:target,file:await build(member,path,bytes)}),message);
 await refuses('Local Files/Songz/Rain.wav','Resource\\Songz\\Rain.wav',wav({seconds:0.05,extra:true}),/cannot use: Rain\.wav/);
 await refuses('Local Files/Songz/Evil.wav','Resource\\Songz\\Evil.wav',refused()['Mystery.cat'],/cannot use: Evil\.wav \(program\)/);
 await refuses('Local Files/Songz/Rain.wav','Resource\\Toyz\\Rain.wav',tune,/paths must be/);
 await refuses('Local Files/Skinz/Rain.wav','Resource\\Songz\\Rain.wav',tune,/do not match/);
 await refuses('Local Files/Songz/Other.wav','Resource\\Songz\\Rain.wav',tune,/do not match/);
 await refuses('Local Files/Songz/sub/Rain.wav','Resource\\Songz\\Rain.wav',tune,/unsafe|unexpected/);
});

test('every refusal code, folder, kind and note of the window has a sentence',()=>{
 const {t}=createBrowserI18n();
 for(const code of BROWSER_LOCAL_FILE_REFUSALS)assert.ok(browserLocalFileRefusal(new LocalFileError(code,'x'),t).length>10,code);
 // A pet file that fails its game's reader names that game (Petz 3 and Petz 4 write one format).
 assert.equal(browserLocalFileRefusal(Object.assign(new LocalFileError('pet-damaged','bad'),{version:'petz3'}),t),'It is a Petz 3 or Petz 4 pet file that is damaged, or that Petz 3 or Petz 4 did not write this way (check: bad).');
 assert.match(browserLocalFileRefusal(Object.assign(new LocalFileError('pet-damaged','bad'),{version:'catz1'}),t),/^It is a Catz 1\.0 pet file/);
 for(const detail of ['empty','length','characters','reserved','playscene','playscene-length'])assert.ok(browserLocalFileRefusal(new LocalFileError('name',detail),t).length>10,detail);
 assert.notEqual(browserLocalFileRefusal(new LocalFileError('name','playscene'),t),browserLocalFileRefusal(new LocalFileError('name','characters'),t));
 assert.equal(browserLocalFileRefusal(new LocalFileError('scene-toys','Garden.env'),t),'There are toys in that playscene, and they would be lost. Go there and take them out first.');
 assert.match(browserLocalFileRefusal(new LocalFileError('playscene-damaged','truncated: horizon'),t),/check: truncated: horizon/);
 assert.equal(browserLocalFileRefusal(new LocalFileError('skin-size','64 x 64, 24-bit'),t),'It is a 64 x 64, 24-bit picture. A Case skin must be an 800 × 600, 24-bit BMP (or an 800 × 600 PNG).');
 assert.equal(browserLocalFileRefusal(Error('boom'),t),t('localFiles.refused.other',{detail:''}));assert.equal(browserLocalFileRefusal(new LocalFileError('never-heard-of'),t),t('localFiles.refused.other',{detail:''}));
 for(const folder of LOCAL_FILE_FOLDERS){assert.ok(t('localFiles.folder.'+folder.id));assert.ok(t('localFiles.type.'+folder.id));assert.ok(folder.accepts?t('localFiles.note.'+folder.id):t('localFiles.unsupported.'+folder.unsupported));}
 // Every code the type checks raise is one the window has a sentence for.
 const raised=new Set(),probes=[...Object.entries(refused()),['a.bmp',skinBmp([1,2,3],{width:64,height:64})],['b.bmp',skinBmp().subarray(0,900)],['c.png',png(8,8)],['d.wav',wav({tag:3,bits:16})],['e.wav',wav({channels:6,bits:16,seconds:0.01})],['f.wav',wav({bits:24,seconds:0.01})],['g.wav',wav({rate:96000,bits:16,seconds:0.01})],['h.wav',wav({seconds:0})],['i.wav',wav({rate:8000,seconds:601})],['j.wav',wav({rate:48000,channels:2,seconds:176})],['k.wav',wav({seconds:0.1}).subarray(0,30)],['empty.bmp',new Uint8Array(0)]];
 for(const [name,bytes]of probes){try{identifyLocalFile(name,bytes);assert.fail(name);}catch(error){assert.ok(error instanceof LocalFileError,name+': '+error);raised.add(error.code);}}
 assert.ok(raised.size>=20,[...raised].join());for(const code of raised)assert.ok(code.startsWith('breed:')?t('customBreeds.refused.'+code.slice(6),{detail:'x'}).length>10:BROWSER_LOCAL_FILE_REFUSALS.has(code),code);
});

test('all breed and closet folders route modules to the appropriate reader before storage',()=>{
 const module=refused()['Mystery.cat'],{t}=createBrowserI18n();
 for(const name of ['Mystery.cat','Rex.DOG','Pig.pig','Bunny.bunny'])code(()=>identifyLocalFile(name,module),'breed:module');
 for(const name of ['Ball.toy','Hat.clo'])assert.throws(()=>identifyLocalFile(name,module),error=>{
  assert.equal(error.code,'item');
  assert.match(browserLocalFileRefusal(error,t),/damaged/i);
  return true;
 });
 for(const id of ['pigz','bunnyz','toyz','clothes']){
  const folder=LOCAL_FILE_FOLDERS.find(f=>f.id===id);
  assert.ok(folder.accepts&&folder.backup&&folder.offer);
  assert.ok(t('localFiles.works.'+id).includes(LOCAL_FILE_KINDS[folder.accepts].extension));
 }
 assert.deepEqual(LOCAL_FILE_FOLDERS.filter(f=>f.pigsBunnies).map(f=>[f.id,f.pigsBunnies]),[['pigz','Pig.pig'],['bunnyz','Bunny.bunny']]);
});
test('the Wallpapers category reads the original singular Wallpaper directory',()=>{
 const filesystem=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Resource\\Wallpaper\\Plain.bmp',bytes:Uint8Array.of(1,2)}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});
 const {folders}=createBrowserLocalFilesRuntime({filesystem,open:store([]).open}).snapshot();
 assert.deepEqual(folders.find(f=>f.id==='wallpapers').originals,[{name:'Plain.bmp',size:2}]);
 code(()=>checkLocalFile('wallpapers','Plain.bmp',Uint8Array.of(1)),'folder','wallpapers');
});
test('the pig and bunny folders list what the game holds: nothing with the switch off, the moved breed file with it on',async()=>{
 const off=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Resource\\Dogz\\Pig.dog',bytes:Uint8Array.of(1,2)},{path:'C:\\Petz\\Resource\\Catz\\Bunny.cat',bytes:Uint8Array.of(1,2,3)}],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz','C:\\Petz\\Resource\\Area'],currentDirectory:'C:\\Petz'});
 const on=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Resource\\Pigz\\Pig.pig',bytes:Uint8Array.of(1,2)},{path:'C:\\Petz\\Resource\\Bunnyz\\Bunny.bunny',bytes:Uint8Array.of(1,2,3)}],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz','C:\\Petz\\Resource\\Area'],currentDirectory:'C:\\Petz'});
 const folders=fs=>Object.fromEntries(createBrowserLocalFilesRuntime({filesystem:fs,open:store([]).open}).snapshot().folders.map(f=>[f.id,f.originals]));
 assert.deepEqual([folders(off).pigz,folders(off).bunnyz,folders(off).dogz,folders(off).catz],[[],[],[{name:'Pig.dog',size:2}],[{name:'Bunny.cat',size:3}]]);
 assert.deepEqual([folders(on).pigz,folders(on).bunnyz,folders(on).dogz,folders(on).catz],[[{name:'Pig.pig',size:2}],[{name:'Bunny.bunny',size:3}],[],[]]);
});

test('the Hosts folder lists the room hosts, which are no files: each box is kept by its host\'s LnZ name',()=>{
 const hostz=LOCAL_FILE_FOLDERS.at(-1);assert.deepEqual([hostz.id,hostz.path,hostz.accepts,hostz.unsupported,hostz.offer,hostz.hosts,hostz.switch,hostz.backup],['hostz','C:\\Petz\\Resource\\Area',undefined,'host',true,true,undefined,undefined]);
 // The playscene files of the folder whose path it shares are not its rows.
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Resource\\Area\\Arabia.env',bytes:Uint8Array.of(1,2)}],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'});
 const folders=createBrowserLocalFilesRuntime({filesystem:fs,open:store([]).open}).snapshot().folders,rows=folders.find(f=>f.id==='hostz').originals;
 assert.deepEqual(rows.map(r=>r.name),['pg-FantCasthost.lnz','bn-FantCasthost.lnz','bd-southhost.lnz','ta-southhost.lnz','mt-arabhost.lnz','si-arabhost.lnz','dh-circhost.lnz','rb-circhost.lnz','ch-westhost.lnz','ac-westhost.lnz','sd-snowhost.lnz','rd-snowhost.lnz']);
 assert.deepEqual(rows[4],{name:'mt-arabhost.lnz',size:0,room:'arabia',breed:'Mutt',species:'dog'});assert.deepEqual(folders.find(f=>f.id==='area').originals,[{name:'Arabia.env',size:2}]);
 assert.equal(localFilesOff(rows.map(r=>localFileOffKey('hostz',r.name))).size,12,'every host has a box the list keeps');code(()=>checkLocalFile('hostz','mt-arabhost.lnz',Uint8Array.of(1)),'folder','hostz');
 const {t}=createBrowserI18n();assert.deepEqual(rows.slice(0,2).map(r=>[t('hosts.room.'+r.room),r.breed]),[['Back Yard','Pig'],['Back Yard','Bunny']]);
 assert.equal(t('localFiles.folder.hostz'),'Hosts');assert.equal(t('localFiles.status.host'),'Game host');assert.ok(t('localFiles.unsupported.host').includes('cannot be added yet'));
 assert.equal(t('localFiles.done.offNow.hostz',{name:'Mutt'}),'Mutt is off: this host no longer visits. Nothing is deleted.');assert.equal(t('localFiles.done.onNow.hostz',{name:'Mutt'}),'Mutt is on again: this host may visit again.');assert.ok(t('localFiles.readonlyHost').length>10);
});
test('a skin is accepted exactly where the Case\'s loader accepts a file: rows either way up, anything after the pixels',()=>{
 const top=skinBmp();new DataView(top.buffer).setInt32(22,-600,true);assert.equal(identifyLocalFile('top-down.bmp',top).kind,'skin');
 const long=new Uint8Array(skinBmp().length+200000);long.set(skinBmp());const found=identifyLocalFile('long.bmp',long);assert.deepEqual([found.kind,found.converted,found.bytes.length],['skin',false,long.length]);checkLocalFile('skinz','long.bmp',long);
 const huge=new Uint8Array(16*1024*1024+1);huge.set(skinBmp());code(()=>identifyLocalFile('huge.bmp',huge),'too-large','16');
 const planes=skinBmp();new DataView(planes.buffer).setUint16(26,2,true);code(()=>identifyLocalFile('planes.bmp',planes),'skin-format','format');
 const offset=skinBmp();new DataView(offset.buffer).setUint32(10,1078,true);code(()=>identifyLocalFile('offset.bmp',offset),'skin-format','format');
 code(()=>identifyLocalFile('cut.bmp',skinBmp().subarray(0,54+800*600*3-1)),'skin-format','size');
});

test('the switched-off list: plain lower-case names of folders that can be switched, bounded; the toys\' tunes stay on',()=>{
 assert.deepEqual(LOCAL_FILE_FOLDERS.filter(f=>f.switch===true).map(f=>f.id),['petz','songz','palettes','textures']);
 // The folders whose boxes switch off the game's offer and never a file (native-content-switch.js).
 assert.deepEqual(LOCAL_FILE_FOLDERS.filter(f=>f.offer===true).map(f=>f.id),['catz','dogz','pigz','bunnyz','horsez','toyz','clothes','area','wallpapers','hostz']);assert.deepEqual([...localFilesOff(['palettes\\hexpal.bmp'])],['palettes\\hexpal.bmp']);assert.ok(LOCAL_FILE_FOLDERS.every(f=>!(f.offer&&f.switch)));
 assert.deepEqual([...localFilesOff(['catz\\calico.cat','toyz\\tennis ball.toy','clothes\\top hat.clo','area\\kitchen.env','pigz\\pig.pig'])],['catz\\calico.cat','toyz\\tennis ball.toy','clothes\\top hat.clo','area\\kitchen.env']);
 assert.deepEqual(['Adoption Center.env','FAMILY ROOM.ENV','Nursery.env','Kitchen.env','My Scene.env'].map(n=>localFileKept('area',n)),['needed','needed','needed',null,null]);
 assert.equal(localFileKept('wallpapers','LOGO.BMP'),'needed');
 assert.deepEqual([...localFilesOff(['wallpapers\\bricks.bmp'])],['wallpapers\\bricks.bmp']);
 assert.equal(localFileOffKey('songz','Pop.WAV'),'songz\\pop.wav');
 assert.deepEqual([...localFilesOff(['songz\\pop.wav','songz\\rainy day.wav','songz\\pop.wav'])],['songz\\pop.wav','songz\\rainy day.wav']);
 for(const bad of [null,'songz\\pop.wav',{},[null,7,{}],['songz'],['songz\\'],['\\pop.wav'],['catz\\Calico.cat'],['skinz\\default.bmp'],['nowhere\\a.wav'],['songz\\Pop.wav'],['songz\\..\\skinz\\default.bmp'],['songz\\a/b.wav'],['songz\\a:b.wav'],['songz\\'+'x'.repeat(200)]])assert.equal(localFilesOff(bad).size,0,JSON.stringify(bad));
 assert.equal(localFilesOff(Array.from({length:5000},(_,i)=>'songz\\song'+i+'.wav')).size,2048);
 assert.deepEqual(['TYenchbx_jingle.wav','tyhbox_tune.WAV','TYenchbx_jingle2.wav','Pop.wav','Blinky.wav'].map(n=>localFileKept('songz',n)),['toy-tune','toy-tune','toy-tune',null,null]);assert.equal(localFileKept('catz','Calico.cat'),null);
 const {t}=createBrowserI18n();assert.ok(t('localFiles.kept.toy-tune',{name:'TYhbox_tune.wav'}).startsWith('TYhbox_tune.wav stays on'));
});
test('the switched-off list is one settings key that Back Up carries; an unreadable value is nothing switched off',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 assert.ok(BROWSER_LOCAL_FILES_OFF_KEY.startsWith('petz-port.'));assert.equal(readBrowserLocalFilesOff(storage).size,0);
 assert.deepEqual([...writeBrowserLocalFilesOff(storage,new Set(['songz\\pop.wav','songz\\blinky.wav','skinz\\default.bmp']))],['songz\\blinky.wav','songz\\pop.wav']);
 assert.deepEqual(JSON.parse(values.get(BROWSER_LOCAL_FILES_OFF_KEY)),{version:1,off:['songz\\blinky.wav','songz\\pop.wav']});assert.deepEqual([...readBrowserLocalFilesOff(storage)],['songz\\blinky.wav','songz\\pop.wav']);
 writeBrowserLocalFilesOff(storage,new Set());assert.equal(values.has(BROWSER_LOCAL_FILES_OFF_KEY),false,'nothing off leaves no key');
 for(const text of ['{','[]','{"version":2,"off":["songz\\\\pop.wav"]}','{"version":1,"off":"songz"}']){values.set(BROWSER_LOCAL_FILES_OFF_KEY,text);assert.equal(readBrowserLocalFilesOff(storage).size,0,text);}
 assert.equal(readBrowserLocalFilesOff(null).size,0);assert.equal(readBrowserLocalFilesOff({getItem(){throw Error('denied');}}).size,0);
});
test('a starting game leaves switched-off songs out of Songz, the game\'s own and the player\'s, and keeps what it needs',async()=>{
 const tune=wav({seconds:0.05,hertz:300}),fs=createBrowserRuntimeFilesystem({files:['Blinky.wav','Pop.wav','Rock.wav','TYhbox_tune.wav'].map(name=>({path:SONGZ+'\\'+name,bytes:tune})),directories:['C:\\Petz',SKINZ],currentDirectory:'C:\\Petz'});
 const files=[await stored('songz','Rain.wav',song('Rain.wav')),await stored('songz','Dawn.wav',song('Dawn.wav')),await stored('songz','rock.wav',song('rock.wav')),await stored('skinz','Sunset.bmp',skinBmp())];
 const off=['songz\\pop.wav','songz\\rain.wav','songz\\tyhbox_tune.wav','songz\\gone.wav','skinz\\sunset.bmp','songz\\rock.wav'];
 const runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:store(files).open,off}),report=await runtime.start();
 assert.deepEqual(listLocalFilesFolder(fs,SONGZ).map(r=>r.name).sort(),['Blinky.wav','Dawn.wav','TYhbox_tune.wav'],'what the Music Box will find');
 assert.equal(fs.fileExists(SONGZ+'\\Pop.wav'),false);assert.equal(fs.fileExists(SONGZ+'\\Rain.wav'),false);assert.equal(fs.fileExists(SONGZ+'\\rock.wav'),false,'off by name: neither the player\'s nor the game\'s Rock');assert.equal(fs.fileExists(SKINZ+'\\Sunset.bmp'),true,'Skinz is not switched');
 assert.deepEqual(report.hidden.map(h=>[h.folder,h.name]).sort(),[['songz','Pop.wav'],['songz','Rain.wav'],['songz','rock.wav']]);
 assert.deepEqual(report.mounted.map(m=>m.name).sort(),['Dawn.wav','Sunset.bmp']);assert.deepEqual(report.failed,[]);
 assert.deepEqual(report.folders.find(f=>f.id==='songz').originals.map(o=>o.name),['Blinky.wav','Pop.wav','Rock.wav','TYhbox_tune.wav'],'the window still lists the game\'s files');
 // Nothing off: the folder is as the game has it.
 const plain=createBrowserRuntimeFilesystem({files:['Blinky.wav','Pop.wav'].map(name=>({path:SONGZ+'\\'+name,bytes:tune})),directories:['C:\\Petz',SKINZ],currentDirectory:'C:\\Petz'}),none=await createBrowserLocalFilesRuntime({filesystem:plain,open:store([]).open}).start();
 assert.deepEqual(none.hidden,[]);assert.deepEqual(listLocalFilesFolder(plain,SONGZ).map(r=>r.name),['Blinky.wav','Pop.wav']);
 // A player's song that is on, named like a game song that is... the same name: it is one name, and it is on.
 const both=createBrowserRuntimeFilesystem({files:[{path:SONGZ+'\\Pop.wav',bytes:tune}],directories:['C:\\Petz',SKINZ],currentDirectory:'C:\\Petz'}),mine=song('Pop.wav');
 await createBrowserLocalFilesRuntime({filesystem:both,open:store([await stored('songz','Pop.wav',mine)]).open,off:[]}).start();assert.deepEqual(both.fileBytes(SONGZ+'\\Pop.wav'),mine);
});
test('a backup carries breed and palette files; one the game cannot use is left out by name and the rest is restored',{skip:!shipped&&'needs the imported game files'},async()=>{
 const breed=hexed(),colours=paletteBitmap(CHECK_PALETTE),tune=song('Rain.wav'),junk=refused()['Mystery.cat'],cut=colours.slice(0,900),files=new Map();
 const row=async(path,bytes)=>{files.set(await sha(bytes),bytes);return{id:await sha(bytes),path,size:bytes.length,ctime:5,mtime:6};};
 const list=[await row('Resource\\Catz\\Hexcat.cat',breed),await row('Resource\\palettes\\HexPal.bmp',colours),await row('Resource\\Catz\\Broken.cat',junk),await row('Resource\\palettes\\cut.bmp',cut),await row('Resource\\Songz\\Rain.wav',tune)];
 const reader=list=>async member=>{const listed=list.find(e=>'Local Files/'+e.path.split('\\').slice(-2).join('/')===member),bytes=listed&&files.get(listed.id);return bytes?{bytes,blob:null}:null;}; //the backup's member of that path
 const entries=await browserLocalFileBackupEntries(list,reader(list));
 assert.deepEqual(entries.map(e=>e.key),['catz\\hexcat.cat','palettes\\hexpal.bmp','songz\\rain.wav']);assert.deepEqual(entries.skipped.map(e=>[e.folder,e.name]),[['catz','Broken.cat'],['palettes','cut.bmp']]);
 // A song that fails its check still refuses the backup whole: only breed and palette files are left out by name.
 const evil=[await row('Resource\\Songz\\Evil.wav',wav({seconds:0.05,extra:true}))];await assert.rejects(browserLocalFileBackupEntries(evil,reader(evil)),/cannot use: Evil\.wav/);
 const recording=()=>({async loadFiles(){return[];},async restoreFiles(e){return{imported:e.length,duplicates:0,kept:0,total:e.length};}}),written=[];
 const target={async fits(){return true;},async restoreFiles(e){written.push(...e.map(x=>x.key));return{imported:e.length,duplicates:0,kept:0,total:e.length};}};
 const members={'Local Files/Catz/Hexcat.cat':breed,'Local Files/palettes/HexPal.bmp':colours,'Local Files/Catz/Broken.cat':junk,'Local Files/palettes/cut.bmp':cut,'Local Files/Songz/Rain.wav':tune};
 const file=new File([encodeBackupArchive('backup.json',{format:'petz-player-backup',version:1,pets:[],playscenes:[],photos:[],localFiles:list},members)],'b.zip');
 const result=await restoreBrowserPlayerBackup({pets:recording(),playscenes:recording(),photos:recording(),localFiles:target,file});
 assert.deepEqual(written,['catz\\hexcat.cat','palettes\\hexpal.bmp','songz\\rain.wav']);assert.deepEqual(result.localFiles,{imported:3,duplicates:0,kept:0,total:3,skipped:['Broken.cat','cut.bmp']});
 assert.match(browserRestoreNotice(result,createBrowserI18n()),/2 breed or palette files were left out: Broken\.cat and cut\.bmp\./);
});
