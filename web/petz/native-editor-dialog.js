import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeEditorAreaTable,isNativeEditorIconsTable} from './native-editor-area-construction.js';
import {createNativeEditorObjectState} from './native-editor-object-state.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';
import {createNativeEditorPage} from './native-editor-page.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureBitmap,createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeEditorBackdrop} from './native-editor-backdrop.js';
import {createNativeSmartMessageBox} from './native-smart-message-box.js';
import {createNativeEditorSave} from './native-editor-save.js';
import {createNativeEditorOpen} from './native-editor-open.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeEditorObjects} from './native-editor-objects.js';
import {createNativeEditorAreaState} from './native-editor-area-state.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {createNativeEditorSounds} from './native-editor-sounds.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {createNativeEditorSliders} from './native-editor-sliders.js';
import {createNativeEditorPropertyPages} from './native-editor-property-pages.js';

export const NATIVE_EDITOR_DIALOG=Object.freeze({address:0x10017010});
// Complete17010 wrapper and message routing of15c30. Every page arm of
// initialization11780 (pages 5-8, 11, 16 and 18 in their own modules) and the icon/absent-preview paint136e0 path have native
// defaults. WM_COMMAND reaches Prev/Next, Save10010550, the Advanced checkbox
// and menu, the Goto page menu and the Rollable/Growable checkboxes natively.
// SmartMessageBox401df0 is a yielded intent: procedureAsync resolves it for
// buttons; synchronous menu dispatch reports the continuation explicitly.
// Unrecovered command/page/image children remain explicit boundaries.
export function createNativeEditorDialog(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor dialog requires ${n}.`);},captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),heap=()=>call('getNativeRuntimeMemory');
 const global=n=>world[n]===undefined?fail(n):world[n],memory=a=>nativeRuntimeMemoryFor(a)??fail('shared Editor owner'),ptr=(a,o)=>memory(a).readPointer(a,o),module=a=>a.field0.module;
 const slot=(a,o)=>{const v=createNativeHeapRecordViews(memory(a),a);v.pointers.add(o);return v.record(o,4);};
 const staticBytes=(a,r,n)=>call('getNativeEditorModuleStaticBytes',module(a),r,n),staticPointer=(a,r)=>memory(a).readPointer(staticBytes(a,r,4),0),staticInt=(a,r)=>{const b=staticBytes(a,r,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 function automatic(area,name,n,body){const h=area?memory(area):heap(),bytes=call(name,area,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function removePreview(area){const old=ptr(area,0xd3c);if(!nil(old)){const table=old.execution?.field0??old.field0??memory(area).readPointer(old,0);if(world.invokeNativeEditorDialogVirtual!==undefined)call('invokeNativeEditorDialogVirtual',old,table,0,1);else if(isNativeEditorIconsTable(table))createNativeTextureBitmap(world).destroy(old,1);/*the Editor filmstrip's +0 100056d0: ~Petz5Filmstrip, PetzDelete*/else createNativeActorDeletion(world).invoke(old,table,0,1);memory(area).writePointer(area,0xd3c,null);}}
 function initialize(area,hwnd,wParam,lParam){
  // Four local bytes followed by the caller's return/argument area. The HWND
  // argument at+8 is reused as the returned owned CString cell.
  return automatic(area,'getNativeEditorPageInitializationStackBytes',20,(h,raw)=>{const v=createNativeHeapRecordViews(h,raw);v.pointers.add(8);const local=v.record(0,4),name=v.record(8,4),advanced=staticBytes(area,0x24ed4,1)[0],check=world.checkDlgButton;
   captured(check,'CheckDlgButton',hwnd,0x4f6,advanced);
   if(world.updateNativeEditorSelection10011680===undefined)createNativeEditorObjectState(world).selection(area);else call('updateNativeEditorSelection10011680',area);
   removePreview(area);const page=area.fielddd4;
   // These table entries jump directly to the original shared return.
   if((page>>>0)>20||[2,3,4,12,13,14,15,17].includes(page))return;
   const send=world.sendDlgItemMessageA; //100117d4 loads it for every page arm (pages 7, 8, 11 and 16 use it)
   if(page===1){const path=ptr(area,0xce8);if(h.bytes(path)[0]!==0)call('setDlgItemTextA',hwnd,0x55e,path);const send=world.sendDlgItemMessageA;for(let i=0;i<9;i++)captured(send,'captured SendDlgItemMessageA',hwnd,0x560,0x143,0,h.readPointer(ptr(area,0xfbc),i*4));captured(send,'captured SendDlgItemMessageA',hwnd,0x560,0x14e,area.fieldcec,0);return;}
   // 11aa7/11acb: captured CheckDlgButton; 11c12: SetDlgItemTextA captured
   // once for both page-19 fields; 11c5f: page 20's live name.
   if(page===9||page===10){if(page===9){captured(check,'captured CheckDlgButton',hwnd,0x4d2,Number(area.flagc8c===1));if(area.fielddd4!==11)return;}captured(check,'captured CheckDlgButton',hwnd,0x4e6,Number(area.flagc8d===1));return;}
   if(page===19){const set=world.setDlgItemTextA;captured(set,'captured SetDlgItemTextA',hwnd,0x4f5,ptr(area,0xca8));const author=slot(area,0xcac);if(h.bytes(author.field0)[0]===0)createNativeMenuStrings(world).assignText(author,call('getShlGlobals').field240);captured(set,'captured SetDlgItemTextA',hwnd,0x4bb,author.field0);return;}
   if(page===20)return call('setDlgItemTextA',hwnd,0x4f5,ptr(area,0xdbc));
   if(page===18)return createNativeEditorMedia(world).initializeIconPage(area,hwnd); //10011bea
   if(page===5||page===6)return createNativeEditorMedia(world).initializeSpritePage(area,hwnd); //10011931, 10011998
   // Pages 7, 8, 11 and 16 (10011910, 10011a05, 10011ae9); the mystring of page 16's label is the HWND argument slot.
   if(page===7||page===8||page===11||page===16)return createNativeEditorPropertyPages(world).initialize(area,hwnd,page,send,check,name);
   area.fieldf2c=0;local.field0=-1;call('sendDlgItemMessageA',hwnd,0x563,0x143,0,ptr(area,0xfac));
   const catalog=global('global66a360'),files=createNativeOberonAreaLoading(world),count=()=>{const b=h.bytes(catalog,8,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};let selected=false;
   if(count()>0){for(let i=0;;i++){
    if(world.getNativeEditorUserAreaName4bb460===undefined)files.filename(catalog,name,i);else call('getNativeEditorUserAreaName4bb460',catalog,name,i);
    call('sendDlgItemMessageA',hwnd,0x563,0x143,0,name.field0);
    if(call('stricmp',ptr(area,0xdbc),name.field0)===0)local.field0=i+1;
    if(!nil(name.field0)){call('freeNativePetConstruction',name.field0);name.field0=null;}
    if(i+1>=count())break;
   }if(local.field0>=0)selected=true;}
   call('sendDlgItemMessageA',hwnd,0x563,0x14e,selected?local.field0:0,0);
  });
 }
 function paint(area,hwnd,wParam,lParam){return automatic(area,'getNativeEditorDialogPaintStackBytes',0xc0,(h,raw)=>{const ps=h.bytes(raw,0x78,64),views=createNativeHeapRecordViews(h,raw);views.pointers.add(0x1c);const oldPalette=views.record(0x1c,4);oldPalette.field0=null;
  call('beginPaint',ptr(area,0xf60),ps);const palette=global('global6626a8');if(!nil(palette)){oldPalette.field0=call('selectPalette',h.readPointer(ps,0),palette,0);call('realizePalette',h.readPointer(ps,0));}
  const getItem=world.getDlgItem,control=captured(getItem,'captured GetDlgItem',hwnd,0x136e);if(!nil(control)){
   const film=()=>{const p=staticPointer(area,0x24f44);return p instanceof Uint8Array?createNativeTextureBitmapStorage(p):p;};film().field112=area.fielddd4&65535;
   const frame=film().field112,client=views.record(0x30,16),origin=views.record(0x14,8),bounds=views.record(0x40,16),temporary=views.record(0x68,16),fill=views.record(0x20,16),windowRect=views.record(4,16);origin.field0=0;origin.field4=0;
   call('getClientRect',captured(getItem,'captured GetDlgItem',hwnd,0x136e),h.bytes(raw,0x30,16));
   const out=world.getNativeEditorIconBounds435080===undefined?createNativeFilmstripFrames(world).rectangle(film(),temporary,frame):call('getNativeEditorIconBounds435080',film(),temporary,frame);
   bounds.field0=out.field0;bounds.field8=out.field8;bounds.field4=out.field4;bounds.fieldc=out.fieldc;
   fill.field8=(client.field8-client.field0)|0;fill.fieldc=(client.fieldc-client.field4)|0;fill.field0=0;fill.field4=0;
   createNativeEditorAreaExit(world).enableHiColor(ptr(area,0xf24),0);
   const surface=ptr(area,0xf24),table=surface.field0??h.readPointer(surface,0);invokeNativeFramePublicationVirtual(world,surface,table,0x18,fill,0xe7);
   if(world.drawNativeEditorIcon435540===undefined)createNativeTextureBitmap(world).draw(film(),frame,ptr(area,0xf24),bounds,bounds,0xfd);else call('drawNativeEditorIcon435540',film(),frame,ptr(area,0xf24),bounds,bounds,0xfd);
   call('getWindowRect',captured(getItem,'captured GetDlgItem',ptr(area,0xf60),0x136e),h.bytes(raw,4,16));call('screenToClient',ptr(area,0xf60),h.bytes(raw,0x14,8));
   const dc=call('createCompatibleDC',h.readPointer(ps,0)),oldBitmap=call('selectObject',dc,h.readPointer(ptr(area,0xf24),0x9c));
   call('bitBlt',h.readPointer(ps,0),(windowRect.field0+origin.field0)|0,(windowRect.field4+origin.field4)|0,client.field8,client.fieldc,dc,0,0,0xcc0020);
   call('selectObject',dc,oldBitmap);call('deleteDC',dc);if(!nil(oldPalette.field0))call('selectPalette',h.readPointer(ps,0),oldPalette.field0,0);
  }
  if(!nil(ptr(area,0xd3c)))return world.paintNativeEditorPreview100138f0===undefined?createNativeEditorMedia(world).paintPreview(area,hwnd,raw,ps):call('paintNativeEditorPreview100138f0',area,hwnd,wParam,lParam,raw);
  // Original null-preview branch jumps past SelectPalette restoration.
  call('endPaint',ptr(area,0xf60),ps);
 });}
 function destroyed(area,hwnd){const h=memory(area),v=createNativeHeapRecordViews(h,area),string=o=>{v.pointers.add(o);return v.record(o,4);},read=()=>world.readNativeEditorDialogString491360??createNativeEditorAreaExit(world).readDialogString;
  if(!area.flagf28){const old=ptr(area,0xf60);if(!nil(old)){const page=area.fielddd4;if(page===20)captured(read(),'CString dialog read',string(0xdbc),old,0x4f5);else if(page===19){const reader=read();captured(reader,'captured CString dialog read',string(0xca8),old,0x4f5);captured(reader,'captured CString dialog read',string(0xcac),ptr(area,0xf60),0x4bb);}}}
  if(!nil(staticPointer(area,0x24eb0))){const window=staticPointer(area,0x24ee8);if(hwnd===window){const child=call('getDlgItem',window,staticInt(area,0x24ec0)),procedure=staticPointer(area,0x24eb0);call('setWindowLongA',child,-4,procedure);h.writePointer(staticBytes(area,0x24eb0,4),0,null);}}
 }
 function closePopup(area,raw){const h=memory(area),popup=ptr(area,0xf58);if(nil(popup))return;const rect=h.bytes(raw,24,16),point=h.bytes(raw,16,8);call('getWindowRect',popup,rect);call('getCursorPos',point);if((call('getAsyncKeyState',1)<<16>>16)<0){const p=new DataView(point.buffer,point.byteOffset,8);if(call('ptInRect',rect,p.getInt32(0,true),p.getInt32(4,true)))return;}call('destroyWindow',ptr(area,0xf58));h.writePointer(area,0xf58,null);}
 function* automaticTask(area,name,n,body){const h=area?memory(area):heap(),bytes=call(name,area,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);try{const r=yield* body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const message=(...a)=>world.confirmNativeEditorPrevious401df0!==undefined?call('confirmNativeEditorPrevious401df0',...a):createNativeSmartMessageBox(world).showTask(...a);
 // SetInstData477ab0(g_DataFile,"Playscene Editor Advanced",&10024ed4,1,3).
 function storeAdvanced(area){const key=call('readNativeEditorModulePointer',module(area),0x24154),value=staticBytes(area,0x24ed4,1);if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(world.global6658d0,key,value,1,3);else call('writeNativeShellOption477ab0',world.global6658d0,key,value,1,3);}
 const saveTask=area=>world.finishNativeEditorWizard10010550!==undefined?call('finishNativeEditorWizard10010550',area):createNativeEditorSave(world).saveTask(area);
 function* previousTask(area){let next=area.fielddd4;if(next!==0){if(next===20&&!area.flagce4&&(yield* resolveNativeTaskResultTask(message(ptr(area,0xf60),0x1f54,0x1f55,0x34)))===7)return;const advanced=staticBytes(area,0x24ed4,1)[0],page=area.fielddd4;if(advanced){if(page===11)next=4;}else if(page===16)next=11;if(next===page)next=(page-1)|0;}createNativeEditorPage(world).show(area,next);}
 function* commandTask(area,hwnd,wParam,lParam){
  if((wParam&65535)===61500&&nil(lParam)){yield* resolveNativeTaskResultTask(call('deleteNativeEditorPlaysceneTask',area));return;}
  const id=wParam&65535;if(!nil(lParam)&&id===0x563){if(area.fieldf2c===0){area.fieldf2c=1;if(world.selectNativeEditorScene1000fc80===undefined)createNativeEditorOpen(world).select(area);else call('selectNativeEditorScene1000fc80',area,hwnd,wParam,lParam);area.fieldf2c=(area.fieldf2c-1)|0;}return;}
  if(!nil(lParam)&&id===0x560){const old=area.fieldcec,selected=call('sendDlgItemMessageA',hwnd,0x560,0x147,0,0);area.fieldcec=selected;if(selected!==old){if(world.updateNativeEditorBackdrop1000f300===undefined)createNativeEditorBackdrop(world).update(area,1);else call('updateNativeEditorBackdrop1000f300',area,1);}return;}
  if(!nil(lParam)&&id===0x2710){yield* previousTask(area);return;}
  if(!nil(lParam)&&id===0x2711){const page=area.fielddd4;if(page===20){if((yield* resolveNativeTaskResultTask(saveTask(area)))&255)createNativeEditorPage(world).show(area,0);return;}const advanced=staticBytes(area,0x24ed4,1)[0];let next=page;if(advanced){if(page===4)next=11;}else if(page===11)next=16;if(next===page)next=(page+1)|0;createNativeEditorPage(world).show(area,next);return;}
  // 16952: Advanced checkbox writes 10024ed4 then shares the SetInstData tail.
  if(!nil(lParam)&&id===0x4f6){staticBytes(area,0x24ed4,1)[0]=Number(call('isDlgButtonChecked',hwnd,0x4f6)!==0);storeAdvanced(area);return;}
  // 166b6: IsDlgButtonChecked is captured for both reads; a checked box pushes
  // event 0x36 (Empty, cursor sprite, 0). 10001810 is the verified diagnostic RET.
  if(!nil(lParam)&&id===0x4d2){const checked=world.isDlgButtonChecked;area.flagc8c=Number(captured(checked,'captured IsDlgButtonChecked',hwnd,0x4d2)!==0);if(captured(checked,'captured IsDlgButtonChecked',hwnd,0x4d2)!==0){const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'),empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');if(world.notifyNativeEditorEvent4cefd0===undefined)createNativeAlpoDestruction(world).notify(0x36,empty,cursor,0);else call('notifyNativeEditorEvent4cefd0',0x36,empty,cursor,0);}return;}
  if(!nil(lParam)&&id===0x4e6){area.flagc8d=Number(call('isDlgButtonChecked',hwnd,0x4e6)!==0);return;}
  // 1683e New Area: page 12 builds Sprite_Surface_Below (100041f0), any
  // other page Sprite_Surface_Above; 16733 Remove All is 10014f00 with a zero flag.
  if(!nil(lParam)&&id===0x4ea){if(area.fielddd4===12)createNativeEditorObjects(world).newBelowArea(area);else createNativeEditorObjects(world).newArea(area);return;}
  // 1001663a (16748): New Ledge 0x4d6, on any page.
  if(!nil(lParam)&&id===0x4d6){createNativeEditorObjects(world).newLedge(area);return;}
  // 16789 row 0x4df (167a6): New Mousehole, on any page.
  if(!nil(lParam)&&id===0x4df){createNativeEditorObjects(world).newMousehole(area);return;}
  // 168e9 row 0x4ec: New Path (Sprite_Path 10005820), on any page.
  if(!nil(lParam)&&id===0x4ec){createNativeEditorObjects(world).newPath(area);return;}
  // 16923 row 0x4f3: New Interaction (Sprite_Interaction 10008190), on any page.
  if(!nil(lParam)&&id===0x4f3){createNativeEditorObjects(world).newInteraction(area);return;}
  if(!nil(lParam)&&id===0x4d4){createNativeEditorAreaState(world).clearObjects(area,0);return;}
  // 1001665d row 0x4c5: Browse 10013cb0(hwnd), the page's Load Bitmap button.
  if(!nil(lParam)&&id===0x4c5){yield* createNativeEditorMedia(world).browseTask(area,hwnd);return;}
  // 100167e7 (table 10016f3c): any notification of the footprint (0x4da) or hole (0x4e5) combo is 100130d0(hwnd, id, lParam, 0).
  if(!nil(lParam)&&(id===0x4da||id===0x4e5)){createNativeEditorMedia(world).selectSprite(area,hwnd,id,0);return;}
  // 1001697d (table 10016f60 rows 12..15): page 16's group buttons 0x4f8..0x4fb are 10012f60(hwnd, wParam, lParam).
  if(!nil(lParam)&&id>=0x4f8&&id<=0x4fb){createNativeEditorPropertyPages(world).selectGroup(area,hwnd,wParam);return;}
  // 100168bb row 0x4fc: page 18's Copy From Background (10016990).
  if(id===0x4fc){createNativeEditorMedia(world).copyIconFromBackground(area,hwnd);return;}
  // 165f4 then +2f4 ProcessOutlineMenu: the path's Load Bitmap (100078c0 case 1) and the interaction's (10008ae0
  // case 0) are Browse 10013cb0 on the outline's Editor (+3cbc); every other outline's +2f4 does nothing for them.
  if(nil(lParam)&&(id===0x4e87||id===0x4ee9)){const target=ptr(area,0xf74);if(nil(target))fail('Editor +f74 outline (165f4 dereferences it)');const kind=nativeEditorOutlineKind((target.execution??target).field0??memory(target).readPointer(target,0));if((kind==='path'&&id===0x4ee9)||(kind==='interaction'&&id===0x4e87))yield* createNativeEditorMedia(world).browseTask(memory(target).readPointer(target,0x3cbc),hwnd);return;}
  // Specify... (path 0x4ef5 -> 100078c0 case 13 -> 10007925, interaction 0x4e8e -> 10008ae0 case 7 -> 10008b8a): dialog 0xdd.
  if(nil(lParam)&&(id===0x4e8e||id===0x4ef5)){const target=ptr(area,0xf74);if(nil(target))fail('Editor +f74 outline (165f4 dereferences it)');const kind=nativeEditorOutlineKind((target.execution??target).field0??memory(target).readPointer(target,0));if((kind==='path'&&id===0x4ef5)||(kind==='interaction'&&id===0x4e8e))yield* createNativeEditorMedia(world).chooseColorTask(target,kind);return;}
  // 16613 tests only LOWORD: the name/description (0x4f5, table 16f60 row 9)
  // and author (0x4bb) edits' notifications such as EN_CHANGE reach 16e4d.
  if(!nil(lParam)&&(id===0x4f5||id===0x4bb))return;
  // 1001679f (control ids 0x4d7..0x4e9) has no row for the sound list 0x4dd: its notifications do nothing. Port bug fix
  // (dialog 259's "Double-Click a sound to play!"): its LBN_DBLCLK plays the double-clicked row as Preview Sound does.
  if(!nil(lParam)&&id===0x4dd){if((wParam>>>16)===2)yield* createNativeEditorSounds(world).doubleClickTask(area,hwnd);return;}
  // 1001642e Add / Remove Sounds (dialog 0xd0): the below-horizon area's 0x4e6b and the interaction's 0x4e71.
  if(nil(lParam)&&(id===0x4e6b||id===0x4e71)){yield* createNativeEditorSounds(world).showTask(area);return;}
  // The sound list popup's rows (10015390): 1000 Preview, 1001 Stop Sound, 1003 Remove All (15f50's 1000..1003 arm).
  if(nil(lParam)&&(id===1000||id===1001||id===1003)){yield* createNativeEditorSounds(world).commandTask(area,hwnd,id);return;}
  // 15e80 -> +2e4 HandleOutlineMenu's Play rows (0x2ee0+i, 10004800 and 10008c10): XSoundPlay(name, 1) may wait for its message box.
  if(nil(lParam)&&id>=0x2ee0&&id<0x32c8){const target=ptr(area,0xf74),kind=nil(target)?null:nativeEditorOutlineKind((target.execution??target).field0??memory(target).readPointer(target,0));if(kind==='below'||kind==='interaction'){const list=memory(target).readPointer(target,kind==='below'?0x3cd0:0x3ccc);yield* createNativeEditorSounds(world).playTask(memory(target).readPointer(target,0x3cbc),memory(list).readPointer(list,(id-0x2ee0)*4),1);return;}}
  if(nil(lParam)&&createNativeEditorObjects(world).command(area,id,hwnd,wParam))return;
  // 15f50: below 0x3e8 the menu tree has no row (16e4d), e.g. Contact Soundz' 'NO SOUNDS SELECTED' (10).
  if(nil(lParam)&&id<0x3e8)return;
  if(nil(lParam)){
   // 15eb8: Goto page menu; leaving an unsaved page 20 asks first. The
   // following >0x4e6e switch has no row for these ids.
   if(id>=0x53fc&&id<0x5411){if(area.fielddd4!==20||area.flagce4||(yield* resolveNativeTaskResultTask(message(ptr(area,0xf60),0x1f54,0x1f55,0x34)))===6)createNativeEditorPage(world).show(area,id-0x53fc);return;}
   // 16004/16059: Advanced On/Off; 1604d: Save.
   if(id===0x4e54||id===0x4e55){const on=id===0x4e54?1:0;staticBytes(area,0x24ed4,1)[0]=on;call('checkDlgButton',hwnd,0x4f6,on);storeAdvanced(area);return;}
   if(id===0x4e56){yield* resolveNativeTaskResultTask(saveTask(area));return;}
  }
  // The remaining original WM_COMMAND tree includes file loading, object
  // constructors and confirmation dialogs. It must not become successful UI.
  return call('dispatchNativeEditorCommand10015d81',area,hwnd,wParam,lParam);
 }
 function* dispatchTask(area,hwnd,message,wParam,lParam){return yield* automaticTask(area,'getNativeEditorDialogDispatchStackBytes',40,function*(h,raw){
  switch(message>>>0){
   case 2:destroyed(area,hwnd);break;
   case 15:paint(area,hwnd,wParam,lParam);break;
   case 0x110:initialize(area,hwnd,wParam,lParam);break;
   case 0x111:yield* commandTask(area,hwnd,wParam,lParam);break;
   case 0x112:case 0x215:break; //10001810 is the verified diagnostic RET.
   case 0x114:createNativeEditorPropertyPages(world).scrollBounciness(area,hwnd);break; //10016aea; TB_THUMBPOSITION (4) is only a diagnostic
   case 0x115:createNativeEditorPropertyPages(world).scrollPeriod(area,hwnd);break; //10016bcf
   case 0x116:{const check=world.checkMenuItem;captured(check,'captured CheckMenuItem',wParam,staticBytes(area,0x24ed4,1)[0]?0x4e54:0x4e55,8);captured(check,'captured CheckMenuItem',wParam,staticBytes(area,0x24ed4,1)[0]?0x4e55:0x4e54,0);break;}
   // 16c5f WM_MENUSELECT: five rows open their slider beside the menu (100159c0, native-editor-sliders.js);
   // every other id, including the closing 0xffff, only closes it.
   case 0x11f:if([0x4e6c,0x4e8b,0x4eea,0x4eeb,0x4ef0].includes(wParam&65535))createNativeEditorSliders(world).menuSelect(area,hwnd,wParam,lParam);else closePopup(area,raw);break;
   case 0x212:call('getShlGlobals').flag554=0;closePopup(area,raw);break;
  }
  return 0;
 });}
 function* procedureTask(hwnd,message,wParam,lParam){return yield* automaticTask(null,'getNativeEditorDialogStackBytes',4,function*(){try{const candidate=global('global66a800'),area=isNativeEditorAreaTable(candidate?.field0)?candidate:call('castNativeEditorDialogArea',candidate,0,0x10024698,0x100246b0,0);return yield* dispatchTask(area,hwnd,message,wParam,lParam);}catch(error){if(!Number.isInteger(error?.nativeCode))throw error;const application=global('global6587c0'),code=global('global6696c0');application.field14=code;call('postQuitMessage',0);return 0;}});}
 // Button commands may cross MessageBox; the browser dialog owner awaits them.
 // Browse's GetOpenFileNameA ({kind:'open-file'}) is answered by the page file picker (resolveNativeOpenFile).
 async function procedureAsync(...args){const task=procedureTask(...args);let step=task.next();while(!step.done){const kind=step.value?.kind,resolve=kind==='message-box'?world.resolveNativeMessageBox:kind==='open-file'?world.resolveNativeOpenFile:kind==='dialog'?world.resolveNativeDialog:kind==='editor-playscene-delete'?world.resolveNativeEditorPlaysceneDelete:undefined;if(typeof resolve!=='function')fail(kind==='open-file'?'Open file continuation owner':kind==='dialog'?'DialogBoxParamA continuation owner':'MessageBox continuation owner');let answer;try{answer=await resolve.call(world,step.value);}catch(error){step=task.throw(error);continue;}step=task.next(answer);}return step.value;}
 const procedure=(...a)=>runNativeSynchronousTask(procedureTask(...a)),dispatch=(...a)=>runNativeSynchronousTask(dispatchTask(...a)),previous=area=>runNativeSynchronousTask(previousTask(area));
 return{procedure,procedureTask,procedureAsync,dispatch,initialize,paint,previous};
}
