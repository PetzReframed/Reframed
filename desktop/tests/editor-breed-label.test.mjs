import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {identityStrings,inspectCustomBreedFile,readBreedModule} from '../../web/petz/custom-breed-file.js';
import {createAssetTools,renderAsset,reopenBreed} from '../src/editor-assets.js';

function resources(bytes){
 const rows=readBreedModule(bytes).resources;
 const data=row=>bytes.subarray(row.offset,row.offset+row.size);
 return {
  strings:identityStrings(data(rows.find(r=>r.type==='6'&&r.name==='63'))),
  pictures:new Map(rows.filter(r=>r.type==='BMP').map(r=>[r.name,data(r)]))
 };
}

test('a breed keeps its adoption label and picture through reopening and a later coat edit',async t=>{
 const root=process.env.PETZ_GAME_DIR;
 if(!root){t.skip('Set PETZ_GAME_DIR to an original Petz 5 installation.');return;}
 const name='Persian.cat',source=new Uint8Array(readFileSync(join(root,'Resource','Catz',name)));
 const original=resources(source),drafts=new Map(),base={kind:'cat',templateId:'template'};
 const context={
  templates:async()=>[{id:base.templateId,name}],template:async()=>source,
  get:id=>drafts.get(id),stage(asset){
   const assetId='draft-'+drafts.size;
   drafts.set(assetId,asset);
   return {assetId};
  }
 };
 const {call}=createAssetTools(context);
 const stock=await call('inspect_asset',base),resource=original.strings.get(1000).toUpperCase();
 const check=(info,{breedName,breedId,breedDisplayName})=>{
  assert.deepEqual([info.breedName,info.breedId,info.breedDisplayName],[breedName,breedId,breedDisplayName]);
  const {resource:key,width,height}=info.breedPicture;
  assert.deepEqual([key,width,height],[resource,105,89]);
 };
 const identity={breedName:'Longhair',breedId:21021,breedDisplayName:'Silver Longhair'};
 const tile=await call('extract_bitmap',{...base,resource,name:'Portrait'});
 const {pixels,colorTable}=await call('inspect_texture',{assetId:tile.assetId});
 const first=Buffer.from(pixels,'base64')[0];
 const color=colorTable.find((value,i)=>i!==253&&i!==243&&value!==colorTable[first]);
 const patch=await call('edit_texture',{assetId:tile.assetId,rows:['x'],colors:{x:color}});
 const breedPicture={textureId:patch.assetId};
 const edited=await call('edit_asset',{...base,...identity,breedPicture});
 check(edited,identity);
 const asset=drafts.get(edited.assetId),after=resources(asset.bytes);
 const info=inspectCustomBreedFile(asset.name,asset.bytes);
 assert.deepEqual([info.breedName,info.id,info.listedName],[identity.breedName,identity.breedId,identity.breedDisplayName]);
 for(const id of [1000,1002])assert.equal(after.strings.get(id),original.strings.get(id));
 assert.ok(original.pictures.size>1);
 for(const [key,bytes] of original.pictures)if(key!==resource)assert.deepEqual(after.pictures.get(key),bytes);
 const portrait=renderAsset(asset);
 assert.equal(portrait.source,'portrait');
 assert.deepEqual(portrait.rgba.slice(0,4),renderAsset(drafts.get(patch.assetId)).rgba.slice(0,4));
 const reopened=context.stage(await reopenBreed(context,asset.name,asset.bytes));
 const selector={kind:base.kind,...reopened};
 const summary=await call('inspect_asset',selector);
 check(summary,identity);
 const {resource:body,section}=summary.definitions.find(row=>row.section==='ballz info');
 const {rows}=await call('inspect_asset',{...selector,resource:body,section});
 const changes=[{resource:body,section,row:0,field:'color',value:rows[0].color===23?43:23}];
 const recolored=await call('edit_asset',{...selector,changes});
 check(recolored,identity);
 assert.deepEqual(renderAsset(drafts.get(recolored.assetId)).rgba,portrait.rgba);

 const label=await call('edit_asset',{...base,breedDisplayName:identity.breedDisplayName});
 assert.equal(label.name,'Persian Custom.cat');
 const standalone=inspectCustomBreedFile(label.name,drafts.get(label.assetId).bytes);
 assert.equal(standalone.replaces,null);
 assert.notEqual(standalone.id,stock.breedId);
 assert.deepEqual([standalone.breedName,standalone.listedName],['Persian Custom',identity.breedDisplayName]);
 await assert.rejects(call('edit_asset',{...base,breedName:'Persian',breedId:21022}),/built-in game breed/);
 await assert.rejects(call('edit_asset',{...base,breedName:'Unique Cat',breedId:stock.breedId}),/built-in game breed/);
 await assert.rejects(call('edit_asset',{...base,...identity,breedDisplayName:'Persian'}),/built-in game breed/);
 await assert.rejects(call('edit_asset',{...base,...identity,breedDisplayName:'   '}));
 await assert.rejects(call('edit_asset',{...base,breedPicture,bitmaps:[{resource,...breedPicture}]}));
});
