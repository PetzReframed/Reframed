import test from 'node:test';
import assert from 'node:assert/strict';
import {createExtraTools,inspectExtra,isExtraKind,renderExtra} from '../src/editor-extras.js';
import {checkLocalFile,identifyLocalFile} from '../../web/petz/browser-local-files-types.js';
import {readEditorPlayscene} from '../../web/petz/browser-playscene-file.js';
import {encodePhotoPng} from '../../web/shared/browser-photo-encoding.js';
import {playsceneBmp,playsceneWave} from '../../tests/petz/playscene-fixture.mjs';

function fixture(){
 const drafts=new Map(),uploads=new Map();
 const skin=playsceneBmp(800,600),original=skin.slice();
 const stage=asset=>{
  const assetId='draft-'+(drafts.size+1);
  drafts.set(assetId,asset);
  return {assetId};
 };
 const get=(id,kind)=>{
  const item=drafts.get(id);
  assert.ok(item);
  if(kind)assert.equal(item.kind,kind);
  return item;
 };
 const tools=createExtraTools({skin:async()=>skin,stage,get,upload:id=>uploads.get(id).slice()});
 return {...tools,get,stage,drafts,skin,original,upload(bytes){
  const id='upload-'+(uploads.size+1);
  uploads.set(id,bytes);
  return {uploadId:id};
 }};
}

test('a Case sheet can be recolored and patched without changing either template or parent',async()=>{
 const f=fixture(),base=await f.call('inspect_skin',{}),from=base.colors[0].color;
 const result=await f.call('create_skin',{name:'Ocean',colors:[{from,to:'#01bace'}]});
 const skin=f.get(result.assetId,'skin');
 assert.equal(result.name,'Ocean.bmp');
 assert.equal(checkLocalFile('skinz',skin.name,skin.bytes).info.width,800);
 assert.deepEqual(f.skin,f.original);
 const info=await f.call('inspect_skin',{assetId:result.assetId});
 assert.ok(info.colors.find(row=>row.color==='#01bace'));
 assert.ok(!info.colors.find(row=>row.color===from));
 const large=info.frames.find(frame=>frame.part==='SizeBA');
 const copy=skin.bytes.slice(),png=encodePhotoPng(playsceneBmp(4,3).subarray(14));
 const next=await f.call('create_skin',{name:'Patched',assetId:result.assetId,
  patches:[{x:large.left,y:large.top,picture:f.upload(png)}]});
 const picture=renderExtra(f.get(next.assetId),{frame:large.frame});
 assert.deepEqual([picture.width,picture.height],[307,232]);
 assert.deepEqual([...picture.rgba.slice(0,4)],[104,103,102,255]);
 assert.deepEqual(skin.bytes,copy);
 assert.throws(()=>renderExtra(skin,{frame:999}),/inspect_skin/);
});

test('a whole skin upload accepts top-down BMPs and rejects bad dimensions and clipped patches',async()=>{
 const f=fixture();
 const made=await f.call('create_skin',{name:'Sheet',...f.upload(playsceneBmp(800,-600))});
 assert.deepEqual([...renderExtra(f.get(made.assetId)).rgba.slice(0,4)],[80,79,78,255]);
 const upload=f.upload(playsceneBmp(4,4));
 await assert.rejects(f.call('create_skin',{name:'Wrong',...upload}),/800 by 600/);
 await assert.rejects(f.call('create_skin',{name:'Wrong',patches:[{x:799,y:0,picture:upload}]}),/1 by 600/);
 await assert.rejects(f.call('create_skin',{name:'Default',...upload}),/new name/);
 await assert.rejects(f.call('create_skin',{name:'Wrong',colors:[{from:'#fff',to:'#123456'}]}),/colors/);
 assert.equal(f.drafts.size,1);
});

test('Songz accepts generated notes, rests and normalized WAV uploads',async()=>{
 const f=fixture(),made=await f.call('create_music',{name:'Loop',notes:[{pitch:69,beats:1},{pitch:-1,beats:1}]});
 const {name,bytes}=f.get(made.assetId,'music');
 assert.deepEqual(checkLocalFile('songz',name,bytes).info,{channels:1,rate:22050,bits:16,seconds:1});
 assert.ok(bytes.subarray(44,44+22050).some(Boolean));
 assert.ok(!bytes.subarray(44+22050).some(Boolean));
 const clip=playsceneWave({bits:16,extraChunks:[['LIST',new Uint8Array(20)]]});
 for(const input of [f.upload(clip),{wavBase64:Buffer.from(clip).toString('base64')}]){
  const song=await f.call('create_music',{name:'Tune',...input});
  const asset=f.get(song.assetId);
  assert.ok(asset.bytes.length<clip.length);
  assert.equal(inspectExtra(asset).bits,16);
 }
 const invalid=[{}, {wavBase64:'xxxx'}, {...f.upload(clip),notes:[{pitch:69,beats:1}]},
  {notes:[{pitch:129,beats:1}]},{notes:[{pitch:0,beats:-1}]},{tempo:30,notes:Array(4).fill({pitch:60,beats:16})}];
 for(const args of invalid)await assert.rejects(f.call('create_music',{name:'Invalid',...args}));
 assert.equal(f.drafts.size,3);
});

test('a custom playscene carries its editable media, surfaces, animated paths and one copy of a shared song',async()=>{
 const f=fixture(),backdrop=f.upload(playsceneBmp(96,64));
 const {assetId:textureId}=f.stage({kind:'texture',name:'Sprite.bmp',bytes:playsceneBmp(16,12,8)});
 const {assetId:sound}=await f.call('create_music',{name:'Room',...f.upload(playsceneWave())});
 const points=[[40,300],[300,320],[240,360]],sounds=[sound],frames=[{textureId},f.upload(playsceneBmp(16,12))];
 const draft=await f.call('create_playscene',{name:'Garden',backdrop,icon:f.upload(playsceneBmp(32,32)),
  horizon:[[0,220],[450,235],[1024,255]],floor:{growable:true,rollable:true,sounds},
  ledges:[[150,150,300,200]],mouseholes:[[200,200,222,224]],below:[{points,bounciness:70}],
  above:[{points:[[40,140],[300,120],[240,100]],hangable:true}],
  interactions:[{points,rect:[30,300,46,312],frames,show:2,sounds}],
  paths:[{points,frames,direction:1,colorKey:-2}],ambience:[{sounds,rate:40}]});
 const asset=f.get(draft.assetId,'playscene');
 assert.ok(isExtraKind(asset.kind));
 const file=identifyLocalFile(asset.name,asset.bytes);
 assert.equal(file.folder,'area');
 assert.equal(file.name,'Garden.env');
 const scene=readEditorPlayscene(file.bytes);
 assert.deepEqual(scene.objects,{ledges:1,mouseholes:1,below:1,above:1,interactions:1,paths:1});
 assert.equal(scene.sounds.length,1);
 assert.equal(scene.pictures,5);
 assert.deepEqual(scene.icon,{width:32,height:32,bits:24});
 const inspected=await f.call('inspect_playscene',{assetId:draft.assetId});
 assert.deepEqual(inspected,draft.info);
 assert.equal(renderExtra(asset).width,96);
 assert.equal(renderExtra(asset,{frame:1}).height,12);
 assert.throws(()=>renderExtra(asset,{frame:5}),/inspect_playscene/);
});

test('invalid scene geometry, mismatched media and path names are rejected before staging',async()=>{
 const f=fixture(),backdrop=f.upload(playsceneBmp(64,64));
 const invalid=[{name:'../room'},{horizon:[[0,0],[370,160],[240,130],[1024,100]]},
  {mouseholes:[[50,110,49,125]]},{ledges:[[20,750,40,782]]},{floor:{growable:2}},
  {interactions:[{points:[[0,0],[20,50],[60,60]],frames:[backdrop]}]},
  {icon:backdrop},{backdrop:{uploadId:backdrop.uploadId,textureId:'draft-1'}},
  {backdrop:f.upload(playsceneBmp(1,1)),mode:1},{backdrop:f.upload(new Uint8Array(32))}];
 for(const args of invalid)await assert.rejects(f.call('create_playscene',{name:'Room',backdrop,...args}));
 assert.equal(f.drafts.size,0);
});
