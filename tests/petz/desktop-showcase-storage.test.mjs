import test from 'node:test';
import assert from 'node:assert/strict';
import {showcaseOptions,showcasePetStore} from '../../web/petz/desktop-showcase-storage.js';

test('Showcase changes its room options and pets only for the current visit',async()=>{
 const original={length:1,key:()=> 'room',getItem:name=>name==='room'?'Kitchen':null};
 const options=showcaseOptions(original);
 options.setItem('room','Screen Saver');
 options.setItem('sound',1);
 options.removeItem('room');
 assert.deepEqual([options.length,options.key(0),options.getItem('room'),original.getItem('room')],[1,'sound',null,'Kitchen']);
 const head={path:'C:\\Petz\\Adopted Petz\\Ace.pet',id:'original',stat:{ctime:1,mtime:1},bytes:Uint8Array.of(1)};
 const store=await showcasePetStore({mountFiles:()=>[head]});
 const updated=store.commit({name:'Ace.pet',bytes:Uint8Array.of(2),stat:head.stat});
 assert.equal(updated.path,head.path);
 store.move({source:head.path,target:'C:\\Petz\\Returned Petz\\Ace.pet'});
 assert.equal(store.mountFiles().length,1);
 assert.equal(store.remove({path:store.mountFiles()[0].path}),true);
 assert.equal(store.mountFiles().length,0);
 assert.deepEqual(head.bytes,Uint8Array.of(1));
});
