import assert from 'node:assert/strict';
import test from 'node:test';
import {localFilesDocument,shownText} from '../../tests/shared/local-files-window-dom.mjs';
import {editorDrafts} from '../src/editor-drafts.js';

function fixture(){
 const {doc,add}=localFilesDocument();
 const parent=add('sidebar'),count=add('count','span'),previews=[],selections=[];
 const drafts=editorDrafts(parent,count,()=>previews.push(drafts.value),()=>selections.push(drafts.recycled));
 drafts.setTarget('reframed');
 let serial=0;
 function stage(kind,name){
  const assetId='draft-'+(++serial);
  drafts.add({assetId,kind,name,bytes:new Uint8Array(2048)});
  drafts.select(assetId);
  return assetId;
 }
 const row=id=>parent.querySelector('[data-asset-id='+id+']');
 const folder=id=>parent.querySelector('[data-local-files-folder='+id+']');
 const home=()=>parent.querySelector('[data-file-home]').click();
 return {doc,parent,count,previews,selections,drafts,stage,row,folder,home};
}

test('Drafts use File Manager columns and keep revisions distinct by ID',()=>{
 const {doc,parent,count,previews,drafts,stage,row}=fixture();
 const first=stage('toy','Roller.toy'),next=stage('toy','Roller.toy');
 const header=parent.querySelector('[data-local-files-header]');
 assert.deepEqual(header.querySelectorAll('[data-column]').map(shownText),['Name','Type','Size']);
 assert.equal(count.textContent,'2 items');
 assert.equal(row(first).querySelector('[data-column=type]').textContent,'Toy');
 assert.equal(row(first).querySelector('[data-column=size]').textContent,'2 KB');
 assert.notEqual(shownText(row(first)),shownText(row(next)));
 drafts.focus();
 assert.equal(doc.activeElement,row(next));
 assert.deepEqual(previews,[]);
 row(first).click();
 assert.deepEqual(previews,[first]);
 assert.equal(row(first).getAttribute('aria-selected'),'true');
 assert.equal(row(next).getAttribute('aria-selected'),'false');
 drafts.select('');
 assert.equal(drafts.value,'');
 assert.equal(row(first).getAttribute('aria-selected'),'false');
 drafts.remove(first);
 assert.equal(row(first),null);
 assert.equal(count.textContent,'1 item');
});

test('File Manager paths and the reopened draft use the matching category',()=>{
 const {drafts,stage,folder,row,home}=fixture();
 const texture=stage('texture','Spots.bmp'),item=stage('clothes','Hat.clo');
 drafts.setTarget('reframed','clothes');
 assert.equal(folder('clothes').getAttribute('aria-selected'),'true');
 assert.equal(row(texture).hidden,true);
 assert.equal(drafts.value,item);
 assert.equal(drafts.location('clothes'),'File Manager → Clothes → Editor');
 assert.equal(drafts.location('wallpaper'),'File Manager → Wallpapers → Editor');
 home();assert.equal(row(texture).hidden,false);
});

test('Opening another folder clears the preview and keyboard selection skips hidden rows',()=>{
 const {drafts,stage,row,folder,home,previews}=fixture();
 const first=stage('toy','Roller.toy'),texture=stage('texture','Spots.bmp'),last=stage('toy','Star.toy');
 folder('toyz').click();
 assert.equal(row(texture).hidden,true);
 assert.equal(drafts.value,last);
 row(last).fire('keydown',{key:'ArrowUp'});
 assert.equal(drafts.value,first);
 folder('petz').click();
 assert.equal(drafts.value,'');
 assert.deepEqual(previews,[first,'']);
 assert.equal(row(first).hidden,true);
 assert.equal(row(first).getAttribute('aria-selected'),'false');
 home();
 assert.equal(row(texture).hidden,false);
 assert.equal(row(first).hidden,false);
 assert.equal(drafts.value,'');
});

test('A new draft opens its folder without triggering a player preview',()=>{
 const {drafts,stage,row,folder,previews}=fixture();
 folder('petz').click();
 const toy=stage('toy','Star.toy');
 assert.equal(row(toy).hidden,false);
 const texture=stage('texture','Spots.bmp');
 assert.equal(row(texture).hidden,false);
 assert.equal(row(toy).hidden,true);
 assert.equal(drafts.value,texture);
 assert.deepEqual(previews,[]);
 drafts.remove(texture);
 assert.equal(drafts.value,'');
});

test('The Recycle Bin keeps discarded copies out of draft counts, previews and active IDs',()=>{
 const {parent,count,drafts,stage,row,folder,home,previews,selections}=fixture();
 const active=stage('toy','Roller.toy');
 const items=['a','b'].map(id=>({id,kind:'toy',name:'Roller.toy',size:2048,expires:Date.now()+60000}));
 drafts.setRecycled(items);
 const [first,last]=parent.querySelectorAll('[data-recycle-id]');
 assert.equal(count.textContent,'1 item');
 assert.equal(folder('toyz').textContent,'Toyz (1)');
 assert.equal(folder('recycle').textContent,'Recycle Bin (2)');
 assert.ok(first.hidden&&last.hidden);
 folder('recycle').click();
 assert.equal(row(active).hidden,true);
 assert.equal(count.textContent,'2 items');
 assert.equal(first.hidden,false);
 assert.equal(first.dataset.assetId,undefined);
 assert.equal(first.querySelector('[data-column=size]').textContent,'2 KB');
 assert.match(shownText(drafts.element),/permanently deleted after 3 days/);
 first.click();
 assert.equal(drafts.recycled,'a');
 first.fire('keydown',{key:'ArrowDown'});
 assert.equal(drafts.recycled,'b');
 assert.equal(drafts.value,'');
 assert.deepEqual(previews,['']);
 drafts.setRecycled(items.slice(0,1));
 assert.equal(selections.at(-1),undefined);
 assert.equal(drafts.recycled,undefined);
 assert.equal(last.isConnected,false);
 first.click();
 home();
 assert.equal(drafts.recycled,undefined);
 assert.equal(row(active).hidden,false);
 assert.equal(first.hidden,true);
 assert.deepEqual(previews,['']);
});

test('A recovered draft becomes the active copy and leaves the bin',()=>{
 const {parent,drafts,folder,stage,row,previews}=fixture();
 drafts.setRecycled([{id:'a',kind:'texture',name:'Spots.bmp',size:8,expires:Date.now()+60000}]);
 folder('recycle').click();
 parent.querySelector('[data-recycle-id]').click();
 const restored=stage('texture','Spots.bmp');
 drafts.setRecycled([]);
 assert.equal(drafts.value,restored);
 assert.equal(drafts.recycled,undefined);
 assert.equal(row(restored).hidden,false);
 assert.equal(parent.querySelector('[data-recycle-id]'),null);
 assert.deepEqual(previews,['']);
});

test('Breeds expands into the four species, counts their drafts and reopens a saved breed',()=>{
 const {drafts,stage,row,folder,count,home}=fixture();
 const species=['catz','dogz','pigz','bunnyz'];
 assert.ok(species.every(id=>folder(id).hidden));
 const cat=stage('cat','Spotted.cat'),dog=stage('dog','Spotted.dog'),toy=stage('toy','Roller.toy');
 assert.equal(drafts.folder,'');
 assert.equal(row(toy).hidden,false);
 assert.equal(folder('breeds').textContent,'Breeds (2)');
 assert.ok(species.every(id=>!folder(id).hidden));
 folder('breeds').click();
 assert.ok(species.every(id=>!folder(id).hidden));
 assert.equal(count.textContent,'2 items');
 assert.equal(row(toy).hidden,true);
 folder('catz').click();
 assert.equal(row(cat).hidden,false);
 assert.equal(row(dog).hidden,true);
 assert.equal(drafts.location('cat'),'File Manager → Breeds → Catz → Editor');
 home();
 assert.ok(species.every(id=>folder(id).hidden));
 drafts.select(toy);
 drafts.setTarget('reframed','dog');
 assert.equal(drafts.value,'');
 assert.equal(row(toy).getAttribute('aria-selected'),'false');
 assert.equal(folder('dogz').hidden,false);
 assert.equal(row(dog).hidden,false);
 assert.equal(row(cat).hidden,true);
 drafts.setTarget('petz4');
 assert.equal(folder('wallpapers').textContent,'Wallpapers');
});

test('The selected game determines the available draft folders',()=>{
 const {drafts,folder}=fixture();
 const visible=id=>folder(id)?.hidden===false;
 for(const target of ['petz4','petz5','reframed']){
  drafts.setTarget(target);
  assert.equal(visible('wallpapers'),target==='petz4');
  assert.equal(visible('skinz'),target!=='petz4');
  assert.equal(visible('area'),target!=='petz4');
  assert.ok(visible('toyz')&&visible('petz'));
 }
});

test('Drafts and Recycle Bin support Ctrl/Shift multi-select, Select All, Delete key and session reset',()=>{
 const {doc,add}=localFilesDocument();
 const parent=add('sidebar'),count=add('count','span');
 let deletes=0,updates=0;
 const drafts=editorDrafts(parent,count,()=>{},()=>updates++,()=>deletes++);
 drafts.setTarget('reframed');
 const ids=['A.toy','B.toy','C.toy'].map((name,i)=>{
  const assetId='draft-'+(i+1);
  drafts.add({assetId,kind:'toy',name,bytes:new Uint8Array(1024)});
  return assetId;
 });
 drafts.select(ids[0]);
 const row=id=>parent.querySelector('[data-asset-id='+id+']');
 row(ids[2]).fire('click',{ctrlKey:true});
 assert.deepEqual(drafts.selectedValues,[ids[0],ids[2]]);
 assert.equal(count.textContent,'3 items · 2 selected');

 row(ids[0]).click();
 row(ids[2]).fire('click',{shiftKey:true});
 assert.deepEqual(drafts.selectedValues,ids);
 assert.equal(drafts.allVisibleSelected,true);

 drafts.clearSelection();
 assert.deepEqual(drafts.selectedValues,[]);
 row(ids[0]).fire('keydown',{key:'a',ctrlKey:true});
 assert.deepEqual(drafts.selectedValues,ids);
 row(ids[0]).fire('keydown',{key:'Delete'});
 assert.equal(deletes,1);

 // Recycle Bin multi-select and session reset keep bins separate.
 drafts.setRecycled(['r1','r2','r3'].map(id=>({id,kind:'toy',name:id+'.toy',size:512,expires:Date.now()+60000})));
 parent.querySelector('[data-local-files-folder=recycle]').click();
 drafts.selectAll();
 assert.deepEqual(drafts.selectedRecycled,['r1','r2','r3']);
 assert.equal(drafts.recycledCount,3);
 assert.equal(count.textContent,'3 items · 3 selected');
 const before=updates;
 parent.querySelector('[data-recycle-id=r2]').fire('click',{ctrlKey:true});
 assert.deepEqual(drafts.selectedRecycled,['r1','r3']);
 assert.ok(updates>before);

 drafts.reset();
 parent.querySelector('[data-file-home]').click();
 assert.equal(parent.querySelector('[data-asset-id]'),null);
 assert.equal(drafts.recycledCount,3);
});

test('Drafts update refreshes an existing row in place while keeping selection and order intact',()=>{
 const {count,drafts,stage,row}=fixture();
 const first=stage('texture','First.bmp');
 const second=stage('texture','Second.bmp');
 drafts.select(first);
 drafts.update({assetId:first,kind:'texture',name:'Renamed.bmp',bytes:new Uint8Array(4096)});
 assert.equal(count.textContent,'2 items');
 assert.equal(drafts.value,first);
 assert.equal(row(first).dataset.localFilesRow,'Renamed.bmp');
 assert.equal(row(first).querySelector('[data-column=size]').textContent,'4 KB');
 assert.equal(row(first).getAttribute('aria-selected'),'true');
 assert.equal(row(second).dataset.localFilesRow,'Second.bmp');
});
