import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserGeneralOptionsExtension,browserGeneralOptionsLayout,BROWSER_GENERAL_OPTIONS_CAMERA} from '../../web/petz/browser-general-options-extension.js';
import {createBrowserPhotoFormatSettings,createBrowserPhotoFormatExtension,browserPhotoDialogLayout,BROWSER_PHOTO_FORMAT_KEY,BROWSER_PHOTO_TOYS_KEY,BROWSER_PHOTO_TRANSPARENT_KEY,BROWSER_PHOTO_NAME_TAGS_KEY,BROWSER_PHOTO_FORMAT_CONTROL} from '../../web/petz/browser-photo-format-settings.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {createBrowserKeybindSettings,BROWSER_KEYBIND_DEFAULTS} from '../../web/petz/browser-keybind-settings.js';
const doc={createElement:tag=>({tag,style:{},dataset:{},children:[],listeners:{},setAttribute(k,v){this[k]=v;},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;}})},all=n=>n.children.flatMap(c=>[c,...all(c)]),i18n={t:k=>k};
const stored=(entries=[])=>{const values=new Map(entries),writes=[];return{values,writes,storage:{getItem:k=>values.get(k),setItem:(k,v)=>{writes.push([k,v]);values.set(k,v);}}};};
test('the photo shortcut survives focused controls and hidden extension controls, consumes busy presses, and retires with the dialog',()=>{
 const keybinds=createBrowserKeybindSettings(),photoFormat=createBrowserPhotoFormatSettings(),element=new EventTarget();element.dataset={};let idle=true,captures=0;
 const target={type:'checkbox',closest:selector=>selector==='[data-photo-shortcut]'?element:selector==='input'?target:null};
 const press=(type,code='Space',repeat=false)=>{const event=new Event(type,{cancelable:true});Object.assign(event,{code,repeat});Object.defineProperty(event,'target',{value:target});element.dispatchEvent(event);return event.defaultPrevented;};
 const node=createBrowserPhotoFormatExtension({photoFormat,keybinds,i18n,uiConfiguration:{hidden:['photo']}})(doc);
 node.mount({element,control:()=>null,interactive:()=>idle,activateDefault:()=>captures++});
 for(let n=0;n<8;n++){assert.equal(press('keydown'),true);assert.equal(press('keyup'),true);}
 assert.equal(captures,8);
 assert.equal(press('keydown','Space',true),true);assert.equal(captures,8);
 idle=false;assert.equal(press('keydown'),true);assert.equal(press('keyup'),true);assert.equal(captures,8);
 idle=true;keybinds.apply({...BROWSER_KEYBIND_DEFAULTS,photo:'KeyP'});
 assert.equal(element.dataset.photoShortcut,'KeyP');assert.equal(press('keydown'),false);
 assert.equal(press('keydown','KeyP'),true);assert.equal(captures,9);
 node.finish();assert.equal(element.dataset.photoShortcut,undefined);
 keybinds.apply(BROWSER_KEYBIND_DEFAULTS);assert.equal(element.dataset.photoShortcut,undefined);
 assert.equal(press('keydown'),false);assert.equal(captures,9);
});
test('camera storage is always JPEG XL, including old PNG/BMP/GIF preferences; no format preference is rewritten',()=>{
 const fresh=stored(),setting=createBrowserPhotoFormatSettings({storage:fresh.storage}),seen=[];const unsubscribe=setting.subscribe(format=>seen.push(format));assert.equal(setting.format,'jxl');assert.deepEqual(fresh.writes,[]);
 for(const format of ['jxl','bmp','gif','png','jpeg','',null]){const kept=stored([[BROWSER_PHOTO_FORMAT_KEY,format]]);assert.equal(createBrowserPhotoFormatSettings({storage:kept.storage}).format,'jxl');assert.deepEqual(kept.writes,[]);}
 assert.equal(createBrowserPhotoFormatSettings({storage:{getItem(){throw Error('denied');}}}).format,'jxl');
 assert.equal(setting.set('jxl'),'jxl');for(const format of['png','bmp','gif','jpeg']){assert.throws(()=>setting.set(format),/Unsupported/);assert.equal(setting.format,'jxl');}assert.deepEqual(fresh.writes,[]);assert.deepEqual(seen,[],'unchanged or rejected format requests never notify listeners');unsubscribe();
});
test('the Petz Photo dialog has no Format selector; legacy visibility keys cannot restore it or hide the remaining boxes',()=>{
 const photoFormat=createBrowserPhotoFormatSettings();
 for(const uiConfiguration of[{}, {hidden:[BROWSER_PHOTO_FORMAT_CONTROL]}, {disabled:[BROWSER_PHOTO_FORMAT_CONTROL]}]){
  const node=createBrowserPhotoFormatExtension({photoFormat,i18n,uiConfiguration})(doc);assert.equal(node.dataset.nativeDialogClient,'true');assert.equal(all(node).some(x=>x.tag==='select'),false);assert.ok(all(node).some(x=>x.dataset?.photoControl==='toys'));node.finish();
 }
 assert.equal(createBrowserPhotoFormatExtension({photoFormat,i18n,uiConfiguration:{hidden:['photo']}})(doc),null);
 assert.equal(createBrowserPhotoFormatExtension({photoFormat:null,i18n})(doc),null);
});
test('the Petz Photo dialog\'s Toyz and Transparent boxes and its Gallery button: kept at once, Transparent only without background, each under its deployment key',()=>{
 const s=stored(),photoFormat=createBrowserPhotoFormatSettings({storage:s.storage}),units={x:n=>n*1.5,y:n=>n*1.625};let opened=0;
 assert.deepEqual([photoFormat.toys,photoFormat.transparent],[true,false],'toys in the photo and no transparency unless chosen');
 const node=createBrowserPhotoFormatExtension({photoFormat,i18n,gallery:()=>opened++})(doc,{units}),part=name=>all(node).find(x=>x.dataset?.photoControl===name);
 const [toys,toysText]=part('toys').children,[clear,clearText]=part('transparent').children,button=part('gallery');
 assert.deepEqual([toys.type,toys.checked,toys['aria-label'],toysText.textContent],['checkbox',true,'photo.toys','photo.toys']);assert.deepEqual([clear.type,clear.checked,clear.disabled,clearText.textContent],['checkbox',false,false,'photo.transparent']);
 // Toyz beside Background (y 143), Transparent where Auto Save Photos was (y 160), Gallery where Cancel was (287, 158).
 assert.deepEqual([part('toys').style.left,part('toys').style.top],['135px','232.375px']);assert.deepEqual([part('transparent').style.left,part('transparent').style.top],['22.5px','260px']);
 assert.deepEqual([button.style.left,button.style.top,button.style.width,button.style.height,button.className,button.textContent],['430.5px','256.75px','99px','29.25px','nd-push','photo.gallery']);
 // Gallery stands in the dialog's bottom row, where no control of the template is shown: it keeps its distance from
 // the bottom edge when the dialog is made larger by its size grip. The boxes beside Background stay.
 assert.deepEqual(['toys','transparent','nameTags','gallery'].map(name=>part(name).dataset.windowBottom),[undefined,undefined,undefined,'true']);
 // Name tags (both games' box): on Transparent's row, in Toyz's column (90, 160), unticked at first.
 const [tags,tagsText]=part('nameTags').children;assert.deepEqual([part('nameTags').style.left,part('nameTags').style.top],[part('toys').style.left,part('transparent').style.top]);
 assert.deepEqual([tags.type,tags.checked,tags.disabled,tags['aria-label'],tagsText.textContent,photoFormat.nameTags],['checkbox',false,false,'photo.nameTags','photo.nameTags',false]);
 assert.deepEqual([part('nameTags').style.left,part('nameTags').style.top,part('nameTags').style.width],['135px','260px','135px']);
 assert.ok(parseFloat(part('transparent').style.left)+parseFloat(part('transparent').style.width)<=parseFloat(part('nameTags').style.left),'right of Transparent, not over it');
 assert.deepEqual(node.focusable(),[toys,clear,tags,button]);assert.deepEqual(s.writes,[]);
 toys.checked=false;toys.listeners.change();assert.equal(photoFormat.toys,false);clear.checked=true;clear.listeners.change();assert.equal(photoFormat.transparent,true);
 assert.deepEqual(s.writes,[[BROWSER_PHOTO_TOYS_KEY,'false'],[BROWSER_PHOTO_TRANSPARENT_KEY,'true']]);
 const again=createBrowserPhotoFormatSettings({storage:s.storage});assert.deepEqual([again.toys,again.transparent,again.format],[false,true,'jxl'],'kept for the next start');
 // The dialog's own Background box (0x41f): while it is ticked Transparent is greyed and says why; the choice itself stays.
 const own={checked:'true',listeners:{},getAttribute(k){assert.equal(k,'aria-checked');return this.checked;},addEventListener(k,f){this.listeners[k]=f;}};node.mount({control:id=>id===0x41f?own:null});
 assert.deepEqual([clear.disabled,clear.checked,clearText.className,clear.title],[true,true,'nd-disabled','photo.transparent.why']);assert.deepEqual(node.focusable(),[toys,tags,button]);
 clear.checked=false;clear.listeners.change();assert.equal(photoFormat.transparent,true,'a greyed box changes nothing');assert.equal(clear.checked,true);
 own.checked='false';own.listeners.click();assert.deepEqual([clear.disabled,clearText.className,clear.title],[false,'','']);
 assert.throws(()=>photoFormat.set('png'),/Unsupported/);assert.equal(photoFormat.format,'jxl');assert.equal(clear.disabled,false);
 button.listeners.click();assert.equal(opened,1);
 // store() and snapshot(): the game's worker and the page keep each other's copy by key.
 assert.deepEqual(photoFormat.snapshot(),{[BROWSER_PHOTO_TOYS_KEY]:'false',[BROWSER_PHOTO_TRANSPARENT_KEY]:'true',[BROWSER_PHOTO_NAME_TAGS_KEY]:'false'});photoFormat.store(BROWSER_PHOTO_TOYS_KEY,'true');photoFormat.store(BROWSER_PHOTO_TRANSPARENT_KEY,'false');photoFormat.store(undefined,'jxl');
 assert.deepEqual([photoFormat.toys,photoFormat.transparent,photoFormat.format,toys.checked,clear.checked],[true,false,'jxl',true,false]);
 // Name tags: kept at once under its own key, crosses by store() and snapshot() like the other two, and is read again at the next start.
 const before=s.writes.length;tags.checked=true;tags.listeners.change();assert.equal(photoFormat.nameTags,true);assert.deepEqual(s.writes.slice(before),[[BROWSER_PHOTO_NAME_TAGS_KEY,'true']]);
 assert.equal(BROWSER_PHOTO_NAME_TAGS_KEY,'petz-port.photo-name-tags');assert.equal(photoFormat.snapshot()[BROWSER_PHOTO_NAME_TAGS_KEY],'true');assert.equal(createBrowserPhotoFormatSettings({storage:s.storage}).nameTags,true);
 photoFormat.store(BROWSER_PHOTO_NAME_TAGS_KEY,'false');assert.deepEqual([photoFormat.nameTags,tags.checked,photoFormat.toys,photoFormat.transparent],[false,false,true,false]);
 for(const value of ['yes','',null,'TRUE'])assert.equal(createBrowserPhotoFormatSettings({storage:stored([[BROWSER_PHOTO_NAME_TAGS_KEY,value]]).storage}).nameTags,false,'anything else stored is unticked');
 for(const value of ['yes','',null,'TRUE'])assert.deepEqual([createBrowserPhotoFormatSettings({storage:stored([[BROWSER_PHOTO_TOYS_KEY,value],[BROWSER_PHOTO_TRANSPARENT_KEY,value]]).storage}).toys,createBrowserPhotoFormatSettings({storage:stored([[BROWSER_PHOTO_TRANSPARENT_KEY,value]]).storage}).transparent],[true,false],'anything else stored is the default');
 // Deployment keys: each control alone, the gallery's own keys, and no button without a way to open the gallery.
 const built=config=>{const n=createBrowserPhotoFormatExtension({photoFormat,i18n,gallery:()=>opened++,uiConfiguration:config})(doc,{units});return name=>all(n).find(x=>x.dataset?.photoControl===name);};
 for(const [key,name] of [['photo.toys','toys'],['photo.transparent','transparent'],['photo.name_tags','nameTags'],['photo.gallery','gallery'],['command.61404','gallery'],['menu.file.picture_gallery','gallery']]){const find=built({hidden:[key]});assert.equal(find(name),undefined,key);assert.equal(find('format'),undefined,key);}
 assert.equal(built({disabled:['photo.toys']})('toys').children[0].disabled,true);assert.equal(built({disabled:['photo.transparent']})('transparent').children[0].disabled,true);assert.equal(built({disabled:['photo.name_tags']})('nameTags').children[0].disabled,true);assert.equal(built({disabled:['photo.gallery']})('gallery').disabled,true);assert.equal(built({disabled:['command.61404']})('gallery'),undefined);
 assert.equal(all(createBrowserPhotoFormatExtension({photoFormat,i18n})(doc,{units})).find(x=>x.dataset?.photoControl==='gallery'),undefined);
 const locked=built({disabled:['photo.toys']})('toys').children[0];locked.checked=false;locked.listeners.change();assert.equal(photoFormat.toys,true);
});
test('General Options has no Format control and no Camera Options: both boxes and their group are hidden and the gap is closed',()=>{
 const photoFormat=createBrowserPhotoFormatSettings();assert.equal(createBrowserGeneralOptionsExtension({photoFormat,i18n})(doc),null);
 const node=createBrowserGeneralOptionsExtension({photoFormat,i18n,language:{locale:'en',set(){},subscribe(){return()=>{};}}})(doc);assert.deepEqual(all(node).filter(x=>x.tag==='select').map(x=>x['aria-label']),['general.language.label']);
 const ids=[0x3fa,0x402,0x3ff,0x400,0x473,1,2,9],template={controls:[...ids.map(id=>({id,style:0x50010003})),...['Help','Camera Options','Startup','Warnings and Confirmations'].map(title=>({id:65535,title,style:0x50000007}))]},layout=browserGeneralOptionsLayout(template),byId=id=>layout.controls.find(x=>x.id===id),group=title=>layout.controls.find(x=>x.title===title),shown=c=>Boolean(c.style&0x10000000);
 assert.deepEqual(BROWSER_GENERAL_OPTIONS_CAMERA,[0x3fa,0x402]);assert.deepEqual(layout.controls.map(c=>c.id),template.controls.map(c=>c.id),'the native controls stay, hidden');
 for(const c of [byId(0x3fa),byId(0x402),group('Camera Options')])assert.equal(shown(c),false);
 assert.equal(layout.height,289);assert.equal(group('Startup').y,150,'Startup follows Help: the hidden Camera Options group takes no room');assert.ok(byId(0x3ff).y>group('Startup').y&&byId(0x400).y+12<=group('Startup').y+group('Startup').height);
 assert.equal(group('Warnings and Confirmations').y,193);assert.ok(byId(0x473).y>193&&byId(0x473).y<219);assert.equal(shown(byId(1)),false,'no OK button');assert.ok(byId(2).y+byId(2).height<layout.height);
 const language=all(createBrowserGeneralOptionsExtension({i18n,language:{locale:'en',set(){},subscribe(){return()=>{};}}})(doc)).find(x=>x.dataset?.optionsGroup==='language'&&x.className==='nd-group');assert.equal(language.style.top,'206px','Language in the right column, under Intro');
});
test('the Petz Photo dialog does not show its Auto Save box, Save or Cancel and names its background box Background; nothing else in the template changes',()=>{
 const template={title:'Petz Photo',controls:[{id:0x41b,title:' &Auto Save Photos  (Turn this Off in General Options)',style:0x50010003,x:15,y:160,width:181},{id:0x41f,title:' &Include Background  In Photo',style:0x50010003,x:15,y:143,width:140},{id:1,title:'&Save',style:0x50010000},{id:2,title:'&Cancel',style:0x50010000},{id:0x41c,title:'Take &Another Photo',style:0x50032f01}]},out=browserPhotoDialogLayout(template,{t:k=>k==='photo.background'?' &Background':k});
 assert.deepEqual(out.controls[0],{...template.controls[0],style:0x40010003},'the box stays in the template, not visible');assert.deepEqual(out.controls[1],{...template.controls[1],title:' &Background',width:70});assert.deepEqual([out.controls[2],out.controls[3]],[{...template.controls[2],style:0x40010000},{...template.controls[3],style:0x40010000}]);assert.equal(out.controls[4],template.controls[4]);
 assert.deepEqual([template.controls[0].style,template.controls[1].title],[0x50010003,' &Include Background  In Photo'],'the parsed template is not changed');
});
test('the Case camera\'s zone is placed while a Case runs input and follows its camera button',async()=>{
 const {createNativeCameraOptions}=await import('../../web/petz/browser-camera-options.js'),{createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),block=n=>{const r=heap.hostServices.allocateNativePetConstruction(n);heap.bytes(r).fill(0);return r;},actor=block(0x4000),d={flag29:0,field38:5};
 const setRect=r=>{const v=new DataView(heap.bytes(actor,0x3c94,16).buffer,heap.bytes(actor,0x3c94,16).byteOffset,16);r.forEach((x,i)=>v.setInt32(i*4,x,true));};setRect([85,440,110,463]);
 const world={getNativeApplicationGlobals:()=>d},events=[],options=createNativeCameraOptions(world,{place:(rect,a)=>events.push(['place',rect,a===actor]),hide:()=>events.push(['hide'])});
 options.endUpdate();assert.deepEqual(events,[],'no Case ran input: nothing to hide yet');
 options.input(actor);options.endUpdate();options.input(actor);options.endUpdate();assert.deepEqual(events,[['place',[85,440,110,463],true]],'placed once while unchanged');
 setRect([300,500,325,523]);options.input(actor);options.endUpdate();assert.deepEqual(events.at(-1),['place',[300,500,325,523],true]);
 options.endUpdate();assert.deepEqual(events.at(-1),['hide'],'no Case ran input');options.endUpdate();assert.equal(events.filter(e=>e[0]==='hide').length,1);
 options.input(actor);options.endUpdate();assert.deepEqual(events.at(-1),['place',[300,500,325,523],true],'placed again');assert.equal(d.flag29,0,'placing asks for no photo');
});
test('Reset rooms removes photo preference only after successful Close without touching pet storage',async()=>{
 for(const accepted of [false,true]){const values=new Map([[BROWSER_PHOTO_FORMAT_KEY,'png'],[BROWSER_PHOTO_TOYS_KEY,'false'],[BROWSER_PHOTO_TRANSPARENT_KEY,'true'],[BROWSER_PHOTO_NAME_TAGS_KEY,'true'],['petz-native.pet-heads.v1','keep']]);let release,reloads=0;const result=resetBrowserGame({scope:'rooms',storage:{get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k),removeItem:k=>values.delete(k)},indexedDB:{open(){assert.fail('pet storage touched');}},close:()=>new Promise(r=>release=r),reload:()=>reloads++});assert.equal(values.get(BROWSER_PHOTO_FORMAT_KEY),'png');release(accepted);assert.equal(await result,accepted);for(const key of [BROWSER_PHOTO_FORMAT_KEY,BROWSER_PHOTO_TOYS_KEY,BROWSER_PHOTO_TRANSPARENT_KEY,BROWSER_PHOTO_NAME_TAGS_KEY])assert.equal(values.has(key),!accepted,key);assert.equal(values.get('petz-native.pet-heads.v1'),'keep');assert.equal(reloads,Number(accepted));}
});
