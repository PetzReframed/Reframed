import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserGeneralOptionsExtension,browserGeneralOptionsLayout,BROWSER_GENERAL_OPTIONS_CAMERA} from '../web/browser-general-options-extension.js';
import {createBrowserPhotoFormatSettings,createBrowserPhotoFormatExtension,browserPhotoDialogLayout,BROWSER_PHOTO_FORMAT_KEY,BROWSER_PHOTO_FORMAT_CONTROL} from '../web/browser-photo-format-settings.js';
import {resetBrowserGame} from '../web/browser-game-reset.js';
const doc={createElement:tag=>({tag,style:{},dataset:{},children:[],listeners:{},setAttribute(k,v){this[k]=v;},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;}})},all=n=>n.children.flatMap(c=>[c,...all(c)]),i18n={t:k=>k};
const stored=(entries=[])=>{const values=new Map(entries),writes=[];return{values,writes,storage:{getItem:k=>values.get(k),setItem:(k,v)=>{writes.push([k,v]);values.set(k,v);}}};};
test('PNG without a stored choice; a stored choice, BMP included, is kept and only a choice is written',()=>{
 const fresh=stored(),setting=createBrowserPhotoFormatSettings({storage:fresh.storage});assert.equal(setting.format,'png');assert.deepEqual(fresh.writes,[],'showing the default writes nothing');
 for(const format of ['bmp','gif','png']){const kept=stored([[BROWSER_PHOTO_FORMAT_KEY,format]]);assert.equal(createBrowserPhotoFormatSettings({storage:kept.storage}).format,format);assert.deepEqual(kept.writes,[]);}
 for(const value of ['BMP','jpeg','',null])assert.equal(createBrowserPhotoFormatSettings({storage:stored([[BROWSER_PHOTO_FORMAT_KEY,value]]).storage}).format,'png');
 assert.equal(createBrowserPhotoFormatSettings().format,'png');assert.equal(createBrowserPhotoFormatSettings({storage:{getItem(){throw Error('denied');}}}).format,'png');
 setting.set('bmp');assert.deepEqual(fresh.writes,[[BROWSER_PHOTO_FORMAT_KEY,'bmp']]);assert.equal(createBrowserPhotoFormatSettings({storage:fresh.storage}).format,'bmp');
});
test('the Petz Photo dialog Format select shows the format, keeps a change at once and honors visibility/disabled policy',()=>{
 const s=stored(),photoFormat=createBrowserPhotoFormatSettings({storage:s.storage}),units={x:n=>n*1.5,y:n=>n*1.625},node=createBrowserPhotoFormatExtension({photoFormat,i18n})(doc,{units}),select=all(node).find(x=>x.tag==='select'),label=all(node).find(x=>x.tag==='label');
 assert.equal(node.dataset.nativeDialogClient,'true');assert.equal(node.dataset.portPhotoFormat,'true');assert.equal(select['aria-label'],'photo.format');assert.equal(all(node).find(x=>x.tag==='span').textContent,'photo.format');
 assert.deepEqual(select.children.map(x=>[x.value,x.textContent]),[['bmp','photo.format.bmp'],['gif','photo.format.gif'],['png','photo.format.png']]);assert.equal(select.value,'png');assert.deepEqual(node.focusable(),[select]);
 // Between Postcards (y 106..121) and Include Background In Photo (y 143), from the check boxes' left edge to the Take buttons' right edge.
 assert.deepEqual([label.style.left,label.style.top,label.style.width,label.style.height],['22.5px','203.125px','250.5px','22.75px']);
 assert.deepEqual(s.writes,[],'opening the dialog stores nothing');
 select.value='bmp';select.listeners.change();assert.equal(photoFormat.format,'bmp');assert.deepEqual(s.writes,[[BROWSER_PHOTO_FORMAT_KEY,'bmp']]);
 photoFormat.set('gif');assert.equal(select.value,'gif','follows a change made elsewhere');
 node.finish(2,null,{commandId:2});assert.equal(photoFormat.format,'gif','Cancel discards the photo, not the choice');photoFormat.set('png');assert.equal(select.value,'gif','no listener after teardown');
 select.value='jpeg';select.listeners.change();assert.equal(photoFormat.format,'png');assert.equal(select.value,'png');
 for(const key of [BROWSER_PHOTO_FORMAT_CONTROL,'photo'])assert.equal(createBrowserPhotoFormatExtension({photoFormat,i18n,uiConfiguration:{hidden:[key]}})(doc),null);
 assert.equal(createBrowserPhotoFormatExtension({photoFormat:null,i18n})(doc),null);assert.equal(BROWSER_PHOTO_FORMAT_CONTROL,'photo.format');
 const locked=createBrowserPhotoFormatExtension({photoFormat,i18n,uiConfiguration:{disabled:[BROWSER_PHOTO_FORMAT_CONTROL]}})(doc),box=all(locked).find(x=>x.tag==='select');assert.equal(box.disabled,true);assert.deepEqual(locked.focusable(),[]);box.value='gif';box.listeners.change();assert.equal(photoFormat.format,'png');assert.equal(box.value,'png');
 assert.notEqual(createBrowserPhotoFormatExtension({photoFormat,i18n,uiConfiguration:{hidden:['menu.options.general_options']}})(doc),null,'no longer part of General Options');
});
test('General Options has no Format control and no Camera Options: both boxes and their group are hidden and the gap is closed',()=>{
 const photoFormat=createBrowserPhotoFormatSettings();assert.equal(createBrowserGeneralOptionsExtension({photoFormat,i18n})(doc),null);
 const node=createBrowserGeneralOptionsExtension({photoFormat,i18n,language:{locale:'en',set(){},subscribe(){return()=>{};}}})(doc);assert.deepEqual(all(node).filter(x=>x.tag==='select').map(x=>x['aria-label']),['general.language.label']);
 const ids=[0x3fa,0x402,0x3ff,0x400,0x473,1,2,9],template={controls:[...ids.map(id=>({id,style:0x50010003})),...['Help','Camera Options','Startup','Warnings and Confirmations'].map(title=>({id:65535,title,style:0x50000007}))]},layout=browserGeneralOptionsLayout(template),byId=id=>layout.controls.find(x=>x.id===id),group=title=>layout.controls.find(x=>x.title===title),shown=c=>Boolean(c.style&0x10000000);
 assert.deepEqual(BROWSER_GENERAL_OPTIONS_CAMERA,[0x3fa,0x402]);assert.deepEqual(layout.controls.map(c=>c.id),template.controls.map(c=>c.id),'the native controls stay, hidden');
 for(const c of [byId(0x3fa),byId(0x402),group('Camera Options')])assert.equal(shown(c),false);
 assert.equal(layout.height,317);assert.equal(group('Startup').y,137,'Startup takes the place the Camera Options group had');assert.ok(byId(0x3ff).y>group('Startup').y&&byId(0x400).y+12<=group('Startup').y+group('Startup').height);
 assert.equal(group('Warnings and Confirmations').y,180);assert.ok(byId(0x473).y>180&&byId(0x473).y<207);assert.ok(byId(1).y+byId(1).height<layout.height);
 const language=all(createBrowserGeneralOptionsExtension({i18n,language:{locale:'en',set(){},subscribe(){return()=>{};}}})(doc)).find(x=>x.dataset?.optionsGroup==='language'&&x.className==='nd-group');assert.equal(language.style.top,'215px','Language follows Warnings and Confirmations');
});
test('the Petz Photo dialog shows its Auto Save box without the General Options note; nothing else in the template changes',()=>{
 const template={title:'Petz Photo',controls:[{id:0x41b,title:' &Auto Save Photos  (Turn this Off in General Options)',style:0x50010003,x:15,y:160},{id:0x41f,title:' &Include Background  In Photo',style:0x50010003}]},out=browserPhotoDialogLayout(template,{t:k=>k==='photo.autoSave'?' &Auto Save Photos':k});
 assert.deepEqual(out.controls[0],{...template.controls[0],title:' &Auto Save Photos'});assert.equal(out.controls[1],template.controls[1]);assert.equal(template.controls[0].title.includes('General Options'),true,'the parsed template is not changed');
});
test('the Case camera options tab shows only while a Case runs input with Auto Save on, follows its camera button and asks for the dialog',async()=>{
 const {createNativeCameraOptions,createBrowserCameraOptions,BROWSER_CAMERA_OPTIONS_CONTROL}=await import('../web/browser-camera-options.js'),{createNativeRuntimeMemory}=await import('../web/native-runtime-memory.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),block=n=>{const r=heap.hostServices.allocateNativePetConstruction(n);heap.bytes(r).fill(0);return r;},shell=block(0x600),actor=block(0x4000),d={flag29:0,field38:5};
 const setRect=r=>{const v=new DataView(heap.bytes(actor,0x3c94,16).buffer,heap.bytes(actor,0x3c94,16).byteOffset,16);r.forEach((x,i)=>v.setInt32(i*4,x,true));};setRect([85,440,110,463]);
 const world={getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>d},events=[],options=createNativeCameraOptions(world,{place:(rect,a)=>events.push(['place',rect,a===actor]),hide:()=>events.push(['hide'])});
 options.input(actor);options.endUpdate();assert.deepEqual(events,[],'Auto Save off: no tab');
 heap.bytes(shell,0x3e4,1)[0]=1;options.input(actor);options.endUpdate();options.input(actor);options.endUpdate();assert.deepEqual(events,[['place',[85,440,110,463],true]],'placed once while unchanged');
 setRect([300,500,325,523]);options.input(actor);options.endUpdate();assert.deepEqual(events.at(-1),['place',[300,500,325,523],true]);
 options.endUpdate();assert.deepEqual(events.at(-1),['hide'],'no Case ran input');options.endUpdate();assert.equal(events.filter(e=>e[0]==='hide').length,1);
 options.input(actor);options.endUpdate();heap.bytes(shell,0x3e4,1)[0]=0;options.input(actor);options.endUpdate();assert.deepEqual(events.at(-1),['hide'],'Auto Save turned off');
 options.request();assert.deepEqual([d.flag29,d.field38,world.browserPhotoDialogRequested],[1,0,true]);
 assert.equal(BROWSER_CAMERA_OPTIONS_CONTROL,'photo.options');for(const config of [{hidden:['photo.options']},{disabled:['photo']}])assert.equal(createBrowserCameraOptions({},{uiConfiguration:config,client:()=>null,overlay(){},i18n}),null);
});
test('the Case camera options tab is shaded as the game picture: the level 43e770 applied, as a table filter on the tab, with the frame',async()=>{
 const {createNativeCameraOptions,createBrowserCameraOptions}=await import('../web/browser-camera-options.js'),{NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS}=await import('../web/native-surface-brightness.js'),{createNativeRuntimeMemory}=await import('../web/native-runtime-memory.js');
 const bits=v=>{const d=new DataView(new ArrayBuffer(4));d.setFloat32(0,v,true);return d.getInt32(0,true);},seen=[],native=createNativeCameraOptions({},{shade:index=>seen.push(index)});
 assert.equal(native.level(),8);for(const v of [1,.75,.75,.13,2,1])native.shade(bits(v));assert.deepEqual(seen,[6,1,8],'only changes; a level 43e770 leaves alone (-1) is not one');assert.equal(native.level(),8);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),block=n=>{const r=heap.hostServices.allocateNativePetConstruction(n);heap.bytes(r).fill(0);return r;},shell=block(0x600),actor=block(0x4000);heap.bytes(shell,0x3e4,1)[0]=1;
 const made=[],node=tag=>({tag,ownerDocument:page,style:{},dataset:{},children:[],attributes:{},setAttribute(k,v){this.attributes[k]=v;},appendChild(c){this.children.push(c);return c;},addEventListener(){}}),page={createElement:node,createElementNS:(ns,tag)=>{const n=node(tag);n.ns=ns;made.push(n);return n;}},host=node('div');
 const records=[],world={getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>({})},options=createBrowserCameraOptions(world,{client:()=>host,overlay:r=>records.push(r),i18n}),root=()=>host.children[0],tab=()=>root().children[0].children[0];
 options.shade(bits(.5));assert.deepEqual(records,[],'no tab yet: nothing to shade');options.input(actor);options.endUpdate();
 assert.equal(records.length,1);assert.equal(records[0].hidden,false);assert.deepEqual(records[0].styles,[[tab(),'filter','url(#petz-camera-shade-4)']],'placed already dark');
 const filter=made.find(n=>n.tag==='filter');assert.equal(filter.attributes.id,'petz-camera-shade-4');assert.equal(filter.attributes['color-interpolation-filters'],'sRGB');
 const funcs=made.filter(n=>n.tag.startsWith('feFunc'));assert.deepEqual(funcs.map(n=>n.tag),['feFuncR','feFuncG','feFuncB']);assert.deepEqual(funcs[0].attributes.tableValues.split(' ').map(v=>Math.round(v*255)),Array.from(NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS[4]),'the game\'s byte transform');
 options.shade(bits(.5));assert.equal(records.length,1,'same level: no record');options.shade(bits(.75));assert.deepEqual(records[1].styles,[[tab(),'filter','url(#petz-camera-shade-6)']]);assert.equal(records[1].hidden,false);assert.equal(records[1].actor,actor,'still on its Case');assert.equal(records[1].element,root());
 options.shade(bits(1));assert.deepEqual(records[2].styles,[[tab(),'filter','']],'full brightness is no filter');options.shade(bits(.5));assert.equal(made.filter(n=>n.tag==='filter').length,2,'a filter is made once');
 options.endUpdate();assert.equal(records.at(-1).hidden,true);const count=records.length;options.shade(bits(1));assert.equal(records.length,count+1);assert.equal(records.at(-1).hidden,true,'a hidden tab keeps its shade current and stays hidden');assert.equal(records.at(-1).actor,null);
});
test('Reset rooms removes photo preference only after successful Close without touching pet storage',async()=>{
 for(const accepted of [false,true]){const values=new Map([[BROWSER_PHOTO_FORMAT_KEY,'png'],['petz-native.pet-heads.v1','keep']]);let release,reloads=0;const result=resetBrowserGame({scope:'rooms',storage:{get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k),removeItem:k=>values.delete(k)},indexedDB:{open(){assert.fail('pet storage touched');}},close:()=>new Promise(r=>release=r),reload:()=>reloads++});assert.equal(values.get(BROWSER_PHOTO_FORMAT_KEY),'png');release(accepted);assert.equal(await result,accepted);assert.equal(values.has(BROWSER_PHOTO_FORMAT_KEY),!accepted);assert.equal(values.get('petz-native.pet-heads.v1'),'keep');assert.equal(reloads,Number(accepted));}
});
