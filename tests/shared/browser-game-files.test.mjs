// The parts both games share for File > Back Up...'s downloads (web/shared/browser-game-files.js): the choice of the
// game a download is made for, kept in the storage a game hands in and shown as one classic drop-down, and a set of
// files for a game: one ZIP of stored members, never two files under one name, what is left out (named, then
// counted), and the window's lines in the game's own sentences. The games' own choices and files are
// tests/petz/browser-export-target.test.mjs, tests/petz/browser-files-for-petz5.test.mjs,
// tests/oddballz/oddballz-backup-page.test.mjs and tests/oddballz/oddballz-original-files.test.mjs.
import test from 'node:test';import assert from 'node:assert/strict';
import {readBrowserExportChoice,writeBrowserExportChoice,createBrowserExportChoiceSelect,createBrowserGameFiles,browserGameFilesLines} from '../../web/shared/browser-game-files.js';
import {crc32} from '../../web/shared/browser-file-backup.js';

const storage=()=>{const kept=new Map();return{kept,getItem:key=>kept.get(key)??null,setItem:(key,value)=>{kept.set(key,String(value));},removeItem:key=>{kept.delete(key);}};};
// A choice of this test's own: its key, three targets (the first the default) and the prefix of their words.
const CHOICE=Object.freeze({key:'game-files.check',targets:Object.freeze(['own','first','second']),texts:'check.'});

test('a choice is its first target unless another was kept, and only another is kept',()=>{
 const s=storage();
 assert.equal(readBrowserExportChoice(s,CHOICE),'own');assert.equal(readBrowserExportChoice(null,CHOICE),'own');assert.equal(readBrowserExportChoice({getItem(){throw Error('blocked');}},CHOICE),'own');
 writeBrowserExportChoice(s,'second',CHOICE);assert.deepEqual([...s.kept],[['game-files.check','second']]);assert.equal(readBrowserExportChoice(s,CHOICE),'second');
 writeBrowserExportChoice(s,'third',CHOICE);assert.equal(readBrowserExportChoice(s,CHOICE),'second','a target the choice does not have changes nothing');
 s.kept.set(CHOICE.key,'third');assert.equal(readBrowserExportChoice(s,CHOICE),'own','a kept value that is no target reads as the default');
 writeBrowserExportChoice(s,'own',CHOICE);assert.equal(s.kept.size,0,'the default keeps no key');
 assert.doesNotThrow(()=>writeBrowserExportChoice({setItem(){throw Error('full');},removeItem(){throw Error('full');}},'first',CHOICE),'a storage that refuses keeps the choice for the visit');
});

test('both windows show the choice as one classic drop-down after "Make files for:", each target in the game\'s own words',()=>{
 const s=storage(),seen=[],doc={createElement:tag=>({tag,style:{},dataset:{},children:[],listeners:{},textContent:'',value:'',append(...c){this.children.push(...c);},addEventListener(type,fn){this.listeners[type]=fn;}})};
 writeBrowserExportChoice(s,'first',CHOICE);
 const {element,select}=createBrowserExportChoiceSelect(doc,{t:key=>'<'+key+'>',storage:s,choice:CHOICE,onChange:value=>seen.push(value)});
 assert.deepEqual([element.tag,element.dataset.exportTarget,element.textContent,element.children[0]===select,select.tag,select.className],['label','true','<exportTarget.label> ',true,'select','nd-combo']);
 assert.deepEqual(select.children.map(o=>[o.tag,o.value,o.textContent]),[['option','own','<check.own>'],['option','first','<check.first>'],['option','second','<check.second>']]);
 assert.equal(select.value,'first','it opens on the kept choice');
 select.value='own';select.listeners.change();assert.deepEqual([seen,s.kept.size],[['own'],0]);
 select.value='second';select.listeners.change();assert.deepEqual([seen,[...s.kept]],[['own','second'],[['game-files.check','second']]]);
});

// The members of a ZIP of stored files, by its local headers.
async function members(file){
 const data=new Uint8Array(await file.arrayBuffer()),view=new DataView(data.buffer),out=new Map();let at=0;
 while(view.getUint32(at,true)===0x04034b50){const size=view.getUint32(at+18,true),name=view.getUint16(at+26,true),extra=view.getUint16(at+28,true),from=at+30+name+extra;assert.equal(view.getUint16(at+8,true),0,'stored');out.set(new TextDecoder().decode(data.subarray(at+30,at+30+name)),data.slice(from,from+size));at=from+size;}
 return out;
}

test('a set of files is one ZIP of its members, never two under one name, with what was left out named first and then counted',async()=>{
 const encode=text=>new TextEncoder().encode(text),one=encode('one'),two=encode('two'),files=await createBrowserGameFiles('a game');
 files.add('Folder/One.txt',{bytes:one});files.add('Other/Two.txt',{blob:new Blob([two]),size:two.length,crc:crc32(two)});
 assert.throws(()=>files.add('FOLDER/one.TXT',{bytes:two}),{message:'Two files for a game are named FOLDER/one.TXT.'},'names are compared as Windows compares them');
 files.leave('kinds',2);files.name('reason','A file','its detail');files.leave('others');files.leave('kinds');files.leave('none',0);files.name('plain','Another');
 const made=files.finish('game-files');
 assert.match(made.file.name,/^game-files-\d{8}T\d{6}\.\d{3}Z\.zip$/);assert.deepEqual([made.file.type,made.file.lastModified],['application/zip',0]);
 const found=await members(made.file);
 assert.deepEqual([...found.keys()],['Folder/One.txt','Other/Two.txt'],'no backup.json: Restore does not take it');
 assert.deepEqual(Buffer.from(found.get('Folder/One.txt')),Buffer.from(one));assert.deepEqual(Buffer.from(found.get('Other/Two.txt')),Buffer.from(two));
 assert.deepEqual(made.leftOut,[{code:'reason',name:'A file',detail:'its detail'},{code:'plain',name:'Another',detail:''},{code:'kinds',count:3},{code:'others',count:1}]);
 // Nothing put in: no file, and what was left out is still said.
 const none=await createBrowserGameFiles('a game');none.leave('kinds');
 assert.deepEqual(none.finish('game-files'),{file:null,leftOut:[{code:'kinds',count:1}]});
});

test('the window\'s lines are the game\'s sentences: the files left out by name, what a file went without, then the kinds',()=>{
 const t=(key,values={})=>key+JSON.stringify(values);
 assert.deepEqual(browserGameFilesLines({leftOut:[{code:'kinds',count:2},{code:'reason',name:'A file',detail:'why'}],lost:[{code:'went',name:'B file'}]},t,'game.'),[
  'game.left.pet'+JSON.stringify({name:'A file',reason:'game.pet.reason'+JSON.stringify({detail:'why'})}),
  'game.lost.went'+JSON.stringify({name:'B file'}),
  'game.left.kinds'+JSON.stringify({count:2})]);
 assert.deepEqual(browserGameFilesLines({leftOut:[]},t,'game.'),[],'nothing left out and nothing lost: no line');
});
