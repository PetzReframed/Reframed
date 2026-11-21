import test from 'node:test';
import assert from 'node:assert/strict';
import {bindOddballzPhotoLibrary} from '../../web/oddballz/photo-library.js';

function fixture(createPanel,getGallery){
 const control=()=>({
  listeners:new Map(),open:false,hidden:true,
  addEventListener(type,fn){this.listeners.set(type,fn);},
  fire(type){return this.listeners.get(type)?.();},
  showModal(){this.open=true;},close(){this.open=false;this.fire('close');},focus(){this.focused=true;}
 });
 const dialog=control(),opener=control(),status=control(),close=control();
 const nodes={'oddballz-photos':dialog,'oddballz-photos-open':opener,
  'oddballz-photos-status':status,'oddballz-photos-close':close};
 const win={localStorage:new Map()};
 win.localStorage.setItem=(key,val)=>win.localStorage.set(key,val);win.localStorage.getItem=key=>win.localStorage.get(key);
 const refresh=bindOddballzPhotoLibrary({getElementById:key=>nodes[key]},win,k=>k,getGallery,createPanel);
 return{dialog,opener,status,close,win,refresh};
}

test('Oddballz opens the shared photo-only Picture Gallery on demand and retains its own preferences',async()=>{
 let options,opens=0,reads=0,refreshes=0,closes=0;
 const gallery={remove:()=>({ok:true})};
 const f=fixture(opts=>{options=opts;return{open(){opens++;},close(){closes++;},refresh(){refreshes++;}};},()=>{reads++;return gallery;});
 await f.refresh();assert.equal(reads,0);
 await f.opener.fire('click');
 assert.equal(f.dialog.open,true);assert.equal(opens,1);assert.equal(reads,1);
 assert.equal(options.gallery,gallery);assert.equal(options.remove,gallery.remove);
 assert.equal(options.container,f.dialog);assert.equal(options.photoAlbum,true);assert.equal(f.close.hidden,true);
 options.preferences.set('petz-port.gallery-sort','oldest');assert.equal(options.preferences.get('petz-port.gallery-sort'),'oldest');
 assert.equal(f.win.localStorage.has('petz-port.gallery-sort'),false);
 await f.refresh();assert.equal(refreshes,1);
 options.onClose();assert.equal(f.dialog.open,false);assert.equal(f.opener.focused,true);assert.equal(closes,1);
 await f.refresh();assert.equal(refreshes,1);
});

test('the Photo dialog’s Gallery button opens the same gallery and gets the focus back when it closes',async()=>{
 let options,opens=0;const gallery={remove(){}},button={focus(){this.focused=true;}};
 const f=fixture(opts=>{options=opts;return{open(){opens++;},close(){},refresh(){}};},()=>gallery);
 await f.refresh.open(button);
 assert.equal(f.dialog.open,true);assert.equal(opens,1);assert.equal(options.gallery,gallery);assert.equal(options.photoAlbum,true);
 await f.refresh.open(button);assert.equal(opens,1,'an open gallery is not opened twice');
 options.onClose();assert.equal(f.dialog.open,false);assert.equal(button.focused,true);assert.equal(f.opener.focused,undefined);
 await f.opener.fire('click');f.dialog.close();assert.equal(f.opener.focused,true,'the menu row takes the focus after its own opening');
});

test('reopening before the native close event retires the previous gallery panel',async()=>{
 const panels=[];
 const f=fixture(options=>{
  const row={closes:0,refreshes:0,options};panels.push(row);
  return {open(){},close(){row.closes++;options.onClose();},refresh(){row.refreshes++;}};
 },()=>({}));
 await f.opener.fire('click');
 // HTMLDialogElement clears open immediately and queues its close event.
 f.dialog.close=()=>{f.dialog.open=false;};
 f.dialog.close();
 await f.opener.fire('click');
 f.dialog.fire('close');
 assert.equal(panels.length,2);
 assert.equal(panels[0].closes,1);
 panels[0].options.onClose();
 assert.equal(f.dialog.open,true);
 await f.refresh();
 assert.deepEqual(panels.map(panel=>panel.refreshes),[0,1]);
 f.dialog.close();f.dialog.fire('close');
 assert.deepEqual(panels.map(panel=>panel.closes),[1,1]);
});

test('an album closed during loading stays closed and a failed gallery open can be retried',async()=>{
 const pending=Promise.withResolvers();let opens=0,attempt=0;
 const f=fixture(()=>({open(){opens++;},close(){}}),()=>{
  attempt++;
  if(attempt===1)return pending.promise;
  if(attempt===2)throw Error('offline');
  return {};
 });
 const first=f.opener.fire('click');f.close.fire('click');pending.resolve({});await first;assert.equal(opens,0);
 await f.opener.fire('click');assert.equal(f.status.textContent,'pictureGallery.failed');assert.equal(f.close.hidden,false);
 f.close.fire('click');await f.opener.fire('click');assert.equal(opens,1);
});

