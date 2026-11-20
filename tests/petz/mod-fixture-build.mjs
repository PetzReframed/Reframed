// Writes the synthetic Mods fixtures of check_browser_mods.py: a static catalog (index, project records, packages),
// local packages for Import Package..., and a plain skin picture. Authored bytes only (mod-pack-fixture.mjs).
//   node tests/petz/mod-fixture-build.mjs <new folder>
import fs from 'node:fs/promises';import path from 'node:path';
import {zipSync} from '../../web/vendor/fflate.js';
import {buildPack,buildArchive,buildCatalog,skinBmp,tone,png} from './mod-pack-fixture.mjs';
import {modContentPath} from '../../web/petz/browser-mod-runtime.js';
const out=path.resolve(process.argv[2]??'');if(!process.argv[2])throw Error('Usage: node tests/petz/mod-fixture-build.mjs <new folder>');
const enc=new TextEncoder(),notice=enc.encode('Authored synthetic test data for Petz 5 Reframed checks. MIT.');
const write=async(name,bytes)=>{const file=path.join(out,name);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,bytes,{flag:'wx'});};
await fs.mkdir(out,{recursive:false});
// Run the Editor's downloaded room through the same local pack format as any other importer.
if(process.argv[3]==='--editor-room'){
 const path='assets/playscenes/fixturegallery.env';
 const pack=await buildPack({id:'test.editor-room',name:'Gallery Room',
  files:{[path]:new Uint8Array(await fs.readFile(process.argv[4])),'notices/ROOM.txt':enc.encode('Private browser test. The embedded Editor sounds are from the local Petz installation.')},
  edit:manifest=>{manifest.license='LicenseRef-PrivateTest';}});
 await write('gallery.petzmod',(await buildArchive(pack)).bytes);
 process.exit(0);
}
// Tiny authored music archives for the isolated build-upgrade panel check.
const earlier='git-'+'4'.repeat(40);
for(const [id,engine,requires] of [['prior.one',earlier],['prior.two',earlier],['needs.prior','*','prior.one'],['still.compatible','*']]){
 const pack=await buildPack({id,engine,files:{'assets/music/t.wav':tone(.05),'notices/LICENSE.txt':notice},
  dependencies:requires?[{id:requires,version:'1.0.0',optional:false}]:[]});
 await write('upgrade/'+id+'.petzmod',(await buildArchive(pack)).bytes);
}
if(process.argv[3]==='--engine-recovery-only')process.exit(0);
const packs={
 night:await buildPack({id:'overnight.night-skin',name:'Night Case',description:'A dark Case skin made for the Mods check.',files:{'assets/skins/night.bmp':skinBmp([20,30,90]),'preview.png':png(48,36,[20,30,90]),'notices/LICENSE.txt':notice}}),
 night2:await buildPack({id:'overnight.night-skin',version:'1.1.0',name:'Night Case',description:'A darker Case skin made for the Mods check.',files:{'assets/skins/night.bmp':skinBmp([10,10,40]),'preview.png':png(48,36,[10,10,40]),'notices/LICENSE.txt':notice}}),
 chime:await buildPack({id:'overnight.chime-tracks',name:'Chime Tracks',description:'One short tone for the Music Box.',files:{'assets/music/chime.wav':tone(1.5,660),'notices/LICENSE.txt':notice}}),
 day:await buildPack({id:'overnight.day-bundle',name:'Day Bundle',description:'A bright Case skin that needs Chime Tracks.',files:{'assets/skins/day.bmp':skinBmp([230,200,90]),'notices/LICENSE.txt':notice},dependencies:[{id:'overnight.chime-tracks',version:'1.0.0',optional:false}]}),
 toy:await buildPack({id:'overnight.toy-box',name:'Toy Box',description:'A toy pack; toys are not supported yet.',files:{'assets/toyz/ball.toy':enc.encode('inert synthetic bytes, not a toy'),'notices/LICENSE.txt':notice},rows:{'assets/toyz/ball.toy':{type:'toyz'}}}),
 broken:await buildPack({id:'overnight.broken',name:'Broken Download',description:'Its package does not match the catalog hash.',files:{'assets/skins/broken.bmp':skinBmp([90,90,90]),'notices/LICENSE.txt':notice}}),
 friend:await buildPack({id:'friend.local-skin',name:'Friend Skin',description:'A skin shared as a file.',files:{'assets/skins/friend.bmp':skinBmp([60,160,80]),'notices/LICENSE.txt':notice}}),
};
const catalog=await buildCatalog([{pack:packs.night},{pack:packs.night2},{pack:packs.chime},{pack:packs.day},{pack:packs.toy,installable:false},{pack:packs.broken}]);
// The broken release: the bytes served differ from the hash its record gives.
const record=JSON.parse(new TextDecoder().decode(catalog.get('projects/overnight.broken.json'))),served=catalog.get(record.releases[0].package).slice();served[served.length-300]^=1;catalog.set(record.releases[0].package,served);
for(const [name,bytes]of catalog)await write('catalog/v1/'+name,bytes);
await write('local/friend.local-skin-1.0.0.petzmod',(await buildArchive(packs.friend)).bytes);
// Hostile local packages: a path that leaves the pack, and a skin whose bytes are not the picture its manifest hashes.
await write('local/traversal.petzmod',zipSync({'manifest.json':packs.friend.manifestBytes,'../escape.bmp':skinBmp()},{level:0,mtime:new Date(1980,0,1)}));
await write('local/swapped.petzmod',zipSync({'manifest.json':packs.friend.manifestBytes,'assets/skins/friend.bmp':skinBmp([1,2,3]),'notices/LICENSE.txt':notice},{level:0,mtime:new Date(1980,0,1)}));
await write('local/plain-skin.bmp',skinBmp([128,128,128]));
const paths={};for(const [name,pack]of Object.entries(packs)){paths[name]={key:pack.key,name:pack.manifest.name.en,files:[]};for(const row of pack.manifest.files)if(row.target)paths[name].files.push({type:row.type,label:row.target.slice(pack.id.length+1),path:row.type==='toyz'?null:await modContentPath(pack.key,row),sha256:row.sha256});}
await write('fixtures.json',enc.encode(JSON.stringify({packs:paths},null,1)));
console.log(JSON.stringify({out,files:catalog.size}));
