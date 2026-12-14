import test from 'node:test';
import assert from 'node:assert/strict';
import {createFileManagerFolders} from '../../web/shared/browser-file-manager-folders.js';

function fixture(){
 const values=new Map();
 const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const open=(game='petz')=>createFileManagerFolders({storage,game});
 return {values,storage,open};
}

test('a duplicate folder prevents the entire selection from moving',()=>{
 const {open}=fixture(),songs=open().category('songz');
 const source=songs.create('','Source'),target=songs.create('','Target');
 const sub=songs.create(source,'Music');
 songs.create(target,'Music');songs.assign('track',source);
 assert.throws(()=>songs.moveMany([sub],['track'],target),{code:'duplicate'});
 for(const category of [songs,open().category('songz')]){
  assert.equal(category.folder('track'),source);
  assert.equal(category.list().find(folder=>folder.id===sub).parent,source);
 }
});

test('folder moves retain stable file keys and stay within one game and category',()=>{
 const {open,values}=fixture(),tree=open(),a=tree.category('songz'),b=tree.category('skinz');
 const first=a.create('','First'),child=a.create(first,'Child'),other=a.create('','Other');
 const separate=b.create('','First');
 a.assign('key',child);b.assign('key',separate);
 a.rename(child,' Renamed ');a.move(child,other);a.remove(first);
 assert.deepEqual(open().category('songz').list(),[{id:child,parent:other,name:'Renamed'},{id:other,parent:'',name:'Other'}]);
 assert.equal(open().category('songz').folder('key'),child);
 assert.throws(()=>a.move(other,child),{code:'cycle'});
 assert.throws(()=>a.move(child,separate),{code:'missing'});
 assert.throws(()=>a.assign('key',separate),{code:'missing'});
 assert.throws(()=>a.remove(other),{code:'not-empty'});
 assert.throws(()=>a.remove(child),{code:'not-empty'});
 a.assign('key','');a.remove(child);
 assert.equal(b.folder('key'),separate);
 for(const game of ['oddballz','babyz']){
  const f=open(game).category('songz');
  assert.deepEqual(f.list(),[]);f.create('','First');
 }
 assert.deepEqual([...values.keys()],['petz-port.file-manager-folders','oddballz.file-manager-folders','babyz:file-manager-folders']);
});

test('rename, replacement and reconciliation update only the listed category',()=>{
 const {open}=fixture(),tree=open(),a=tree.category('area'),b=tree.category('songz');
 const left=a.create('','Left'),right=a.create('','Right'),other=b.create('','Other');
 a.assign('old',left);a.assign('new',right);b.assign('old',other);
 a.renameFile('old','new');
 assert.equal(a.folder('old'),'');assert.equal(a.folder('new'),left);
 a.renameFile('root','new');assert.equal(a.folder('new'),'');
 a.assign('removed',left);a.assign('current',right);
 assert.throws(()=>a.reconcile(null),{code:'name'});
 assert.equal(a.folder('removed'),left);
 a.reconcile(['current']);
 assert.equal(a.folder('removed'),'');assert.equal(a.folder('current'),right);
 a.removeFile('current');
 assert.equal(open().category('area').folder('current'),'');
 assert.equal(open().category('songz').folder('old'),other);
});

test('invalid labels, sibling conflicts and deep subtree moves preserve the previous tree',()=>{
 const {open}=fixture(),f=open().category('palettes');
 for(const name of ['','  ','.','..','bad/part','bad\\part','bad:part','x'.repeat(81)])
  assert.throws(()=>f.create('',name),{code:'name'});
 const base=f.create('','Café'),child=f.create(base,'Nested');
 assert.throws(()=>f.create('','CAFE\u0301'),{code:'duplicate'});
 let parent='';
 for(let i=0;i<15;i++)parent=f.create(parent,'Branch');
 assert.throws(()=>f.move(base,parent),{code:'limit'});
 assert.equal(f.list()[0].parent,'');
 assert.equal(f.list()[1].id,child);
 assert.deepEqual(open().category('palettes').list(),f.list());
});

test('corrupt settings, stale windows and failed writes never publish a partial change',()=>{
 const {open,values,storage}=fixture(),key='petz-port.file-manager-folders';
 const f=open().category('area'),stale=open().category('area'),id=f.create('','Folder');
 assert.throws(()=>stale.create('','Other'),{code:'storage'});
 storage.setItem=()=>{throw Error('quota');};
 assert.throws(()=>f.assign('key',id),{code:'storage'});
 assert.equal(f.folder('key'),'');assert.equal(open().category('area').folder('key'),'');
 const saved=JSON.parse(values.get(key));
 for(const bad of ['{',JSON.stringify({...saved,version:2}),JSON.stringify({...saved,files:[['key','unknown']]}),
  JSON.stringify({...saved,folders:[{...saved.folders[0],parent:id}]})]){
  values.set(key,bad);
  const restored=open().category('area');
  assert.deepEqual(restored.list(),[]);assert.equal(restored.folder('key'),'');
 }
});
