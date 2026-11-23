// Options > Draw name tags on Oddballz and the Photo dialog's Name tags box (port additions, web/oddballz/name-tags.js):
// the option (off by default, kept, told at once), the menu row that ticks it, the creature's tag above its head key
// ball, and a photo with and without its tag. The drawing itself is tests/shared/browser-name-tags.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ODDBALLZ_NAME_TAGS_KEY,createOddballzNameTagsSetting,oddballzCreatureName,oddballzHeadTop,oddballzNameTags,oddballzPhotoTag,tagOddballzPhoto} from '../../web/oddballz/name-tags.js';
import {ODDBALLZ_MENU,bindOddballzMenubar,bindOddballzNameTags,oddballzNameTagsOf} from '../../web/oddballz/app.js';
import {captureOddballzPhoto,oddballzPhotoPng,renderOddballzPhoto} from '../../web/oddballz/camera.js';
import {oddballzPreferenceStorage} from '../../web/oddballz/storage.js';
import {createOddballzDrawState} from '../../web/oddballz/draw.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {BROWSER_NAME_TAG_ROOM} from '../../web/shared/browser-name-tags.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {listeners,menuElement} from './oddballz-menubar-fixture.mjs';

const colours={index:c=>c,lookup:Uint8Array.of(9)};
const tile={width:3,height:2,stride:4,pixels:Uint8Array.of(14,15,16,0, 11,12,13,0)};
// A hatched creature made by the port's own code, of one ball, which is its head key ball: centre (5, 5) of its
// rectangle, radius 3. A shelf toy touches it (the fixture of oddballz-photo-background-transparent.test.mjs). The
// egg that is out is tray 1, slot 0.
function catWorld({name='Zib'}={}){
 const catRect={left:100,top:90,right:111,bottom:100},drawing={...colours,tables:createOddballzSpanTables(),textures:()=>null};
 const model=emptyOddballzLnzModel();model.irises=[-1,-1];model.eyes=[-1,-1];model.colours[0]=180;model.outlines[0]=180;model.keyBalls.head=0;
 const being={model,ballz:{balls:1,added:0},rect:catRect,state:new Int16Array(128),drawState:createOddballzDrawState(),scene:drawing,
  pose:{positions:Int16Array.of(5,5,0),radii:[3],bounds:{left:0,top:0},zRange:0}};
 const cat={type:8,shown:1,rect:catRect,being,sm:{state:21},attachedType:0,field94b3:17};
 const toy={type:17,shown:1,holder:null,rect:{left:104,top:94,right:108,bottom:98},
  player:{current:0,strip:{frames:[{width:4,height:4,stride:4,pixels:new Uint8Array(16).fill(182)}]}}};
 const eggNames=new Map(name?[['1/0',name]]:[]);
 return{cat,toy,retail:true,shell:{},scene:{colours,drawing,tile,creatureProfiles:{eggNames}},list:[cat,toy],crate:{out:[{tray:1,slot:0}]},whiskerPhase:7,random:createOddballzRandom(5),
  event(){},resolveSprite:type=>type===17?toy:null};
}

test('the option is off by default, kept under Oddballz\'s own name and told to its listeners at once',()=>{
 const values=new Map(),win={localStorage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}};
 const setting=createOddballzNameTagsSetting(oddballzPreferenceStorage(win)),heard=[],stop=setting.subscribe(value=>heard.push(value));
 assert.equal(ODDBALLZ_NAME_TAGS_KEY,'name-tags');assert.equal(setting.enabled,false);assert.deepEqual([...values],[],'reading keeps nothing');
 setting.set(true);setting.set(true);assert.equal(setting.enabled,true);assert.deepEqual(heard,[true]);
 assert.deepEqual([...values],[['oddballz.name-tags','true']]);
 assert.equal(createOddballzNameTagsSetting(oddballzPreferenceStorage(win)).enabled,true,'a later start reads the choice');
 setting.set(false);assert.deepEqual(heard,[true,false]);assert.equal(values.get('oddballz.name-tags'),'false');
 stop();setting.set(true);assert.deepEqual(heard,[true,false]);
 // Anything but a kept "true" is off; a page without storage keeps the choice for the visit.
 for(const kept of ['false','yes','',null])assert.equal(createOddballzNameTagsSetting({getItem:()=>kept,setItem(){}}).enabled,false);
 const visit=createOddballzNameTagsSetting(null);visit.set(true);assert.equal(visit.enabled,true);
 // One setting for a page, on the page's own storage.
 const doc={};assert.equal(oddballzNameTagsOf(doc,win),oddballzNameTagsOf(doc,win));assert.equal(oddballzNameTagsOf(doc,win).enabled,true);
});

test('the creature\'s name is the name Egg Info keeps for the egg that is out',()=>{
 const w=catWorld();assert.equal(oddballzCreatureName(w),'Zib');
 w.scene.creatureProfiles.eggNames.set('2/3','Other');w.crate.out[0]={tray:2,slot:3};assert.equal(oddballzCreatureName(w),'Other');
 w.crate.out[0]={tray:2,slot:4};assert.equal(oddballzCreatureName(w),'','an egg nobody named');
 w.crate.out=[];assert.equal(oddballzCreatureName(w),'');
 assert.equal(oddballzCreatureName({crate:{out:[{tray:1,slot:0}]},scene:{}}),'','no saved profiles');
});

test('the tag\'s point is the top of the head key ball where the stage draws it, and follows the creature',()=>{
 const w=catWorld();
 // Rectangle corner (100, 90) + ball centre (5, 5) - pose bounds (0, 0), up by the radius 3.
 assert.deepEqual(oddballzHeadTop(w.cat.being),{x:105,y:92});
 assert.deepEqual(oddballzNameTags(w),[{name:'Zib',x:105,y:92}]);
 w.cat.being.pose.bounds={left:2,top:-1};assert.deepEqual(oddballzNameTags(w),[{name:'Zib',x:103,y:93}]);
 w.cat.being.pose={positions:Int16Array.of(8,20,0),radii:[6],bounds:{left:0,top:0}};
 w.cat.rect.left=40;w.cat.rect.top=30;assert.deepEqual(oddballzNameTags(w),[{name:'Zib',x:48,y:44}],'another pose at another place');
 // A photo draws the creature at a corner of its own.
 assert.deepEqual(oddballzHeadTop(w.cat.being,{x:5,y:7}),{x:13,y:21});
 // A body without a pose, or a model without a head key ball, has no point.
 w.cat.being.model.keyBalls.head=-1;assert.equal(oddballzHeadTop(w.cat.being),null);assert.deepEqual(oddballzNameTags(w),[]);
 w.cat.being.model.keyBalls.head=0;w.cat.being.pose=null;assert.equal(oddballzHeadTop(w.cat.being),null);assert.deepEqual(oddballzNameTags(w),[]);
});

test('a tag only for a named creature the stage is drawing: not in its egg, not hidden, not in the dark',()=>{
 assert.deepEqual(oddballzNameTags(catWorld({name:''})),[],'no name, no tag');
 const hidden=catWorld();hidden.cat.shown=0;assert.deepEqual(oddballzNameTags(hidden),[]);
 const egg=catWorld();egg.cat.sm.state=0x54;assert.deepEqual(oddballzNameTags(egg),[],'in its egg');
 const none=catWorld();none.cat.being=null;assert.deepEqual(oddballzNameTags(none),[]);
 const away=catWorld();away.crate.out=[];assert.deepEqual(oddballzNameTags(away),[]);
 // Lights off: the stage draws only an owner the dark still shows (+67).
 const dark=catWorld();dark.lightsOn=false;assert.deepEqual(oddballzNameTags(dark),[]);
 dark.cat.field67=1;assert.equal(oddballzNameTags(dark).length,1);
 // Held by something (a state of its own), it keeps its tag.
 const held=catWorld();held.cat.sm.state=0x23;held.cat.holder={};assert.equal(oddballzNameTags(held).length,1);
});

test('the Options menu has the row after the original\'s rows; it is ticked while the option is on and a press turns it over',()=>{
 const options=ODDBALLZ_MENU.find(menu=>menu.text==='&Options').rows;
 assert.deepEqual(options.slice(-3,-1),[[0,'','oddballz-name-tags'],[61609,'Draw &name tags on Oddballz','oddballz-name-tags']]); // Backup reminders (61610) follows it
 const html=fs.readFileSync(new URL('../../web/oddballz/index.html',import.meta.url),'utf8');
 assert.match(html,/<button id="oddballz-name-tags" type="button" aria-pressed="false" data-i18n="oddballz\.nameTags" hidden>Draw name tags on Oddballz<\/button>/);
 const t=createBrowserI18n().t;assert.equal(t('oddballz.nameTags'),'Draw name tags on Oddballz');
 // The shared bar on a small document (oddballz-menubar.test.mjs's), with every command's button.
 const nodes=new Map(),sourcesOf=rows=>rows.flatMap(row=>Array.isArray(row)?(row[2]?[row[2]]:[]):sourcesOf(row.rows));
 const doc=Object.assign(listeners(),{activeElement:null,defaultView:listeners(),fullscreenEnabled:false,fullscreenElement:null,getElementById:id=>nodes.get(id)??null,querySelector:()=>null});
 doc.createElement=tag=>menuElement(doc,tag.toUpperCase());
 const add=(id,tag='BUTTON',props={})=>{const node=menuElement(doc,tag,{id,...props});nodes.set(id,node);return node;};
 for(const id of new Set(sourcesOf(ODDBALLZ_MENU)))add(id,'BUTTON',{textContent:id==='oddballz-name-tags'?t('oddballz.nameTags'):id,hidden:id==='oddballz-name-tags'});
 add('odd-restore-colors','DIV');add('oddballz-back','A');add('oddballz-playpen','CANVAS');
 const bar=add('oddballz-menubar','NAV',{hidden:true});bar.parentElement={clientHeight:600};
 bindOddballzMenubar(doc,t);
 const open=()=>{bar.children.find(node=>node.dataset.uiControl==='menu.options').click();return bar.children.find(node=>node.getAttribute('role')==='menu');};
 const row=menu=>menu.children.find(node=>node.dataset.uiCommand==='61609');
 // Until the playpen binds the command its button is not shown, and neither are the row and its separator.
 assert.equal(row(open()),undefined);
 const values=new Map(),setting=createOddballzNameTagsSetting({getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}),control=nodes.get('oddballz-name-tags');
 bindOddballzNameTags(doc,setting);
 assert.deepEqual([control.hidden,control.getAttribute('aria-pressed')],[false,'false']);
 let menu=open(),item=row(menu);
 assert.deepEqual([item.textContent,item.getAttribute('role'),item.getAttribute('aria-checked'),item.disabled],['Draw name tags on Oddballz','menuitem',null,false]);
 assert.equal(menu.children[menu.children.indexOf(item)-1].tagName,'HR','its own separator');
 // Choosing the row presses the button: the option is on and kept, and the menu closes (nothing else opens).
 item.click();
 assert.deepEqual([setting.enabled,control.getAttribute('aria-pressed'),values.get('name-tags')],[true,'true','true']);
 assert.equal(bar.children.some(node=>node.getAttribute('role')==='menu'),false);
 menu=open();item=row(menu);
 assert.deepEqual([item.textContent,item.getAttribute('role'),item.getAttribute('aria-checked')],['✓ Draw name tags on Oddballz','menuitemcheckbox','true']);
 item.click();assert.deepEqual([setting.enabled,control.getAttribute('aria-pressed'),values.get('name-tags')],[false,'false','false']);
 // A change made elsewhere (another listener of the same setting) shows on the button too.
 setting.set(true);assert.equal(control.getAttribute('aria-pressed'),'true');
});

test('the playpen draws tags only while the option is on, on a canvas of the page made at the first tag',()=>{
 const app=fs.readFileSync(new URL('../../web/oddballz/app.js',import.meta.url),'utf8');
 // A picture shown calls the tags only behind the option's test; the layer exists only once the option was on.
 assert.match(app,/hand\.draw\(image,cursors\.get\(id\),playpen\.pointer,styles\.get\(id\)\.style\);\r?\n\s*if\(nameTags\.enabled\)showNameTags\(\);\r?\n\s*\};/);
 // The names drawn are also noted on the canvas (data-tags) for the browser checks, and taken off with the tags.
 assert.match(app,/if\(!playpen\|\|!nameTags\.enabled\)\{tagLayer\?\.draw\(\[\]\);delete canvas\.dataset\.tags;return;\}\r?\n\s*const tags=oddballzNameTags\(playpen\.world\);\r?\n\s*\(tagLayer\?\?=createBrowserNameTagLayer\(\{host:box,target:canvas,view:win\}\)\)\.draw\(tags\);/);
 assert.match(app,/const stopNameTags=nameTags\.subscribe\(whilePlaying\(showNameTags\)\);/,'a change of the option shows or hides the tag at once');
 assert.equal(app.match(/showNameTags\(\)/g).length,2,'at a picture shown and at a move of the playpen in its box, nowhere else');
 assert.doesNotMatch(fs.readFileSync(new URL('../../web/oddballz/name-tags.js',import.meta.url),'utf8'),/world\.[a-zA-Z.]+\s*=[^=]|\.pixels\s*\[[^\]]*\]\s*=/,'the tags write nothing of the game');
});

test('Name tags unticked, a photo is exactly the photo it was; ticked, it is taller by the tag\'s room and says where the tag goes',()=>{
 // 21 pixels wide on the stage; the capture rounds its width up to a multiple of 4 (1030:9c8b).
 const plain=renderOddballzPhoto(catWorld()),W=plain.width;
 assert.deepEqual([W,plain.height],[24,20]);assert.equal(plain.tag,undefined);
 for(const options of [{nameTags:false},{nameTags:undefined},{toys:true}]){
  const same=renderOddballzPhoto(catWorld(),options);
  assert.deepEqual([same.width,same.height,[...same.pixels]],[plain.width,plain.height,[...plain.pixels]]);assert.equal(same.tag,undefined);
 }
 // An unnamed creature has no tag: its ticked photo is the plain one too.
 const unnamed=renderOddballzPhoto(catWorld({name:''}),{nameTags:true});
 assert.deepEqual([unnamed.height,[...unnamed.pixels]],[plain.height,[...plain.pixels]]);assert.equal(unnamed.tag,undefined);
 // Named: the head's top is at stage (105, 92) and the photo's corner at (95, 85); the tag needs 19 pixels above the
 // head, so the top moves up to 73: 12 more rows of the plain colour, the creature and the toy as before under them.
 const photo=renderOddballzPhoto(catWorld(),{nameTags:true});
 assert.equal(BROWSER_NAME_TAG_ROOM,19);
 assert.deepEqual([photo.width,photo.height],[W,32]);assert.deepEqual(photo.tag,{name:'Zib',x:10,y:19});
 assert.deepEqual([...photo.pixels.subarray(0,12*W)],Array(12*W).fill(245));
 const drawn=pixels=>[...pixels].map(value=>Number(value!==245));
 assert.deepEqual(drawn(photo.pixels.subarray(12*W)),drawn(plain.pixels));assert.ok(drawn(plain.pixels).includes(1));
 // A photo that already has the room above the head is not made taller.
 const roomy={left:95,top:60,right:116,bottom:105};
 assert.deepEqual(oddballzPhotoTag(catWorld(),{left:100,top:90},roomy),{name:'Zib',x:10,y:32});assert.equal(roomy.top,60);
 // The egg's photo has no tag.
 const frame={width:2,height:2,stride:4,pixels:Uint8Array.of(3,253,0,0,253,4,0,0)};
 const eggWorld={retail:true,scene:{colours,tile,creatureProfiles:{eggNames:new Map([['1/0','Zib']])}},cat:{sm:{state:0x54}},crate:{out:[{tray:1,slot:0}]},event(){},
  resolveSprite:type=>type===14?{rect:{left:4,top:3,right:6,bottom:5},player:{current:0,strip:{frames:[frame]}}}:null};
 const egg=captureOddballzPhoto(eggWorld,{nameTags:true});assert.deepEqual([...egg.pixels],[245,4,3,245]);assert.equal(egg.tag,undefined);
});

test('a Transparent photo with its tag is cut at the same size, and the game\'s clock moves as for a photo without',()=>{
 const tagged=catWorld(),plainWorld=catWorld();
 const photo=captureOddballzPhoto(tagged,{transparent:true,nameTags:true}),plain=captureOddballzPhoto(plainWorld,{transparent:true});
 assert.deepEqual([photo.width,photo.height,photo.clear.length],[plain.width,32,plain.width*32]);assert.deepEqual(photo.tag,{name:'Zib',x:10,y:19});
 assert.deepEqual([...photo.clear.subarray(0,12*plain.width)],Array(12*plain.width).fill(1));assert.deepEqual([...photo.clear.subarray(12*plain.width)],[...plain.clear]);
 assert.deepEqual([tagged.whiskerPhase,tagged.random.state],[plainWorld.whiskerPhase,plainWorld.random.state]);
});

// A canvas whose drawing covers the first pixel wholly in white and nothing else.
function tagCanvas(made){
 const drawn=Uint8ClampedArray.of(255,255,255,255, 0,0,0,0);
 return{createElement(tag){
  const node={tag,getContext:()=>({font:'',save(){},restore(){},measureText:name=>({width:name.length*6}),strokeText(...call){node.calls.push(['stroke',...call]);},fillText(...call){node.calls.push(['fill',...call]);},getImageData:()=>({data:drawn})}),calls:[]};
  made.push(node);return node;}};
}

test('the page lays the tag over the photo\'s colours: the photo is shown and kept from them, and a tag\'s pixel is not a clear one',()=>{
 const palette=new Uint8Array(768);palette.set([10,20,30],3);palette.set([40,50,60],6);
 const made=[],surface={width:2,height:1,pixels:Uint8Array.of(1,2),clear:Uint8Array.of(1,1),tag:{name:'Zib',x:1,y:1}};
 tagOddballzPhoto(tagCanvas(made),surface,palette);
 assert.deepEqual([made.length,made[0].tag,made[0].width,made[0].height],[1,'canvas',2,1]);
 assert.deepEqual(made[0].calls.map(call=>call.slice(0,2)),[['stroke','Zib'],['fill','Zib']]);
 assert.deepEqual([...surface.rgba],[255,255,255,255, 40,50,60,255]);assert.deepEqual([...surface.clear],[0,1]);
 assert.deepEqual([...surface.pixels],[1,2],'the palette indices stay the photo\'s own');
 // The kept file has those colours: the same bytes as a photo whose palette gives them.
 const white=new Uint8Array(768);white.set([255,255,255],0);white.set([40,50,60],6);
 assert.deepEqual(oddballzPhotoPng(surface,palette),oddballzPhotoPng({width:2,height:1,pixels:Uint8Array.of(0,2),clear:Uint8Array.of(0,1)},white));
 // Without a tag nothing is made and the photo is kept from its palette, as before.
 const none=[],untagged={width:2,height:1,pixels:Uint8Array.of(1,2)};
 tagOddballzPhoto(tagCanvas(none),untagged,palette);assert.deepEqual(none,[]);assert.equal(untagged.rgba,undefined);
 assert.deepEqual(oddballzPhotoPng(untagged,palette),oddballzPhotoPng({width:2,height:1,pixels:Uint8Array.of(1,2),rgba:null},palette));
});
