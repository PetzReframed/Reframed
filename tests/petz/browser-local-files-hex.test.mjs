import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';
import {TEST_PETS} from './test-pets.js';

async function fixture(hexAllowed){
 const {doc,add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container),writes=[];
 const pets=[TEST_PETS.maleCat,TEST_PETS.femaleCat,TEST_PETS.secondFemaleCat].map(({name,breed})=>({name,breed,file:name+'.pet',kind:'cat',size:100,place:'case'}));
 const owner={
  snapshot:async()=>({pets,failed:[],folders:[],mounted:[],hex:{options:{enablePaletteSwaps:true,defaultPalette:'Blue',unlockPalette:false,texturedIrises:false,enableTransparency:false},palettes:['Blue','Green'],pets:[{name:pets[0].file.toLowerCase(),options:{}},{name:pets[1].file,options:{defaultPalette:'Missing'}}]}}),
  hexApply:async(name,options)=>{writes.push({name,options});},
 };
 const panel=createBrowserLocalFilesPanel({container,hexAllowed,game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 await panel.open();
 const field=key=>view.one('[data-pet-hex='+key+']');
 const set=(key,value)=>{const select=field(key);select.value=value;select.fire('change');};
 return {doc,view,panel,owner,writes,pets,field,set};
}

test('a host can restrict Hex Options while leaving ordinary pet selection available',async()=>{
 const {panel,pets,view}=await fixture(()=>false);
 const file=pets[0].file;view.row(file).click();
 assert.equal(view.row(file).getAttribute('aria-selected'),'true');
 assert.equal(view.one('[data-local-files-details]'),null);
 panel.close();
});

test('Petz rows expand for eligible files only and keep file shortcuts out of the palette controls',async()=>{
 const {doc,view,panel,pets,field}=await fixture(),[first,second,other]=pets;
 const row=()=>view.row(first.file);
 assert.equal(row().getAttribute('aria-expanded'),'false');
 row().focus();row().click();
 const details=view.one('[data-local-files-details]');
 assert.equal(row().getAttribute('aria-controls'),details.id);assert.equal(row().getAttribute('aria-expanded'),'true');
 assert.equal(row().getAttribute('aria-pressed'),'true');assert.equal(doc.activeElement,row());
 assert.equal(row().parentElement.children[row().parentElement.children.indexOf(row())+1],details);
 assert.equal(details.querySelectorAll('select').length,5);
 const palette=field('defaultPalette');assert.equal(palette.children[0].textContent,'Inherit From Pet, Breed Or Default');
 palette.focus();for(const key of ['ArrowDown','Home','Delete','Enter'])assert.equal(palette.fire('keydown',{key}).defaultPrevented,false);
 assert.equal(doc.activeElement,palette);assert.equal(view.question(),null);
 row().focus();row().fire('keydown',{key:' '});assert.equal(row().getAttribute('aria-expanded'),'false');
 view.row(second.file).click();assert.equal(field('defaultPalette').children.at(-1).textContent,'Missing (Unavailable)');
 view.row(other.file).click();assert.equal(view.one('[data-local-files-details]'),null);assert.equal(view.row(other.file).getAttribute('aria-expanded'),null);
 panel.close();
});

test('a pet can inherit each choice, force the game palette, and remove its last override',async()=>{
 const {view,panel,pets,writes,field,set}=await fixture(),[first,second]=pets;
 view.row(first.file).click();
 set('defaultPalette','');set('enablePaletteSwaps','false');
 assert.equal(field('defaultPalette').disabled,true);
 set('enablePaletteSwaps',field('enablePaletteSwaps').children[0].value);
 assert.equal(field('defaultPalette').disabled,false);
 set('defaultPalette',field('defaultPalette').children[0].value);
 assert.deepEqual(writes.map(row=>row.options),[{defaultPalette:''},{defaultPalette:'',enablePaletteSwaps:false},{defaultPalette:''},{}]);
 assert.ok(writes.every(row=>row.name===first.file));
 view.row(second.file).click();set('texturedIrises','true');
 assert.deepEqual(writes.at(-1),{name:second.file,options:{defaultPalette:'Missing',texturedIrises:true}});
 panel.close();
});

test('sound folder changes use the saved pet key or breed container and preserve other assignments',async()=>{
 const {panel,pets,view,owner}=await fixture();
 const snapshot=await owner.snapshot(),key='1'.repeat(32),name='Voices.pzsound';
 snapshot.hex.pets[0].key=key;
 const file=pets[0].breed+'.cat';
 snapshot.folders=[{id:'catz',originals:[{name:file,size:220}]}];
 snapshot.petSounds={folders:[name],pets:{},breeds:{}};
 owner.snapshot=async()=>snapshot;
 owner.setPetSounds=async updates=>Object.assign(snapshot.petSounds,updates);
 panel.close();await panel.open();
 const select=async(group,value)=>{
  const field=view.one('[data-sound-folder='+group+']');
  assert.equal(field.children[1].textContent,'Voices');
  field.value=value;field.fire('change');await localFilesIdle(view);
 };
 view.row(pets[0].file).click();await select('pets',name);
 assert.equal(snapshot.petSounds.pets[key],name);
 view.folder('catz').click();view.row(file).click();await select('breeds',name);
 assert.equal(snapshot.petSounds.breeds['Catz/'+file],name);
 view.folder('petz').click();view.row(pets[0].file).click();await select('pets','');
 assert.deepEqual(snapshot.petSounds.pets,{});
 assert.equal(snapshot.petSounds.breeds['Catz/'+file],name);
 panel.close();
});
