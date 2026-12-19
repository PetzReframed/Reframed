import assert from 'node:assert/strict';
import test from 'node:test';
import {localFilesDocument,shownText} from '../../tests/shared/local-files-window-dom.mjs';
import {editorDrafts} from '../src/editor-drafts.js';

function fixture(){
 const {doc,add}=localFilesDocument();
 const parent=add('sidebar'),count=add('count','span'),previews=[];
 const drafts=editorDrafts(parent,count,()=>previews.push(drafts.value));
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
 return {doc,parent,count,previews,drafts,stage,row,folder,home};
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

test('Breeds expands into the four species, counts their drafts and reopens a saved breed',()=>{
 const {drafts,stage,row,folder,count,home}=fixture();
 const cat=stage('cat','Spotted.cat'),dog=stage('dog','Spotted.dog'),toy=stage('toy','Roller.toy');
 const species=['catz','dogz','pigz','bunnyz'];
 assert.equal(folder('breeds').textContent,'Breeds (2)');
 assert.ok(species.every(id=>folder(id).hidden));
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
 drafts.setTarget('reframed','dog');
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
