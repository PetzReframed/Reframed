import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserNativePopupLook,customRowSize,gotoRowSize,placeCustomMenu,pictureLeft,ditherBlack,CLASSIC_MENU_METRICS as M,CLASSIC_MENU_COLORS as C} from '../../web/petz/browser-native-popup-look.js';
// Values come from WinMenu in Petz 5.exe (pinned by tests/petz/test_browser_native_popup_look.py)
// and the Windows Classic metrics at 96 DPI (SM_CYMENU 19, SM_CXMENUCHECK 13).
globalThis.ImageData??=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
function dom(scale=1){
 class Element{constructor(tag){this.tag=tag;this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.events={};this.attributes={};}
  setAttribute(n,v){this.attributes[n]=v;}appendChild(x){this.children.push(x);x.parent=this;return x;}remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
  addEventListener(n,f){(this.events[n]??=[]).push(f);}fire(n){for(const f of this.events[n]??[])f({});}contains(x){return x===this||this.children.some(c=>c.contains(x));}
  get textContent(){return this.text??this.children.map(c=>c.textContent).join('');}set textContent(v){this.text=v;}
  get offsetWidth(){return 6*(this.text??'').length;}getBoundingClientRect(){return{width:this.offsetWidth*scale};}getContext(){const c=this;return{putImageData(image){c.image=image;}};}}
 const doc={createElement:t=>new Element(t)},container=new Element('div');container.clientWidth=1024;container.clientHeight=768;return{doc,container};
}
const bitmap=(width,height,rgb=[0,0,0])=>({width,height,data:Uint8ClampedArray.from({length:width*height*4},(_,i)=>i%4===3?255:rgb[i%4])});
const px=v=>Number.parseInt(v,10);

test('Pick A Pet shows a saved portrait backdrop as transparent and leaves the breed preview intact',()=>{
 const {doc,container}=dom(),picture=bitmap(3,3,[0,0,128]);
 picture.data.set([0,20,128,255],16);
 const look=createBrowserNativePopupLook({doc,readBitmap:()=>picture}),panel=look.panel('custom',container,0,0);
 container.appendChild(panel);
 for(const [id,itemData] of [[3000,4],[3001,0]])panel.appendChild(look.row({id,itemData,text:'Cat',state:0,type:0,checkedBitmap:'shared'}));
 look.layout(panel);
 assert.equal(panel.dataset.nativePopupLayout,'1');look.layout(panel);assert.equal(panel.dataset.nativePopupLayout,'2');
 for(const [row,alpha] of [[panel.children[0],0],[panel.children[1],255]]){
  row.fire('pointerenter');const shot=row.children.find(c=>c.dataset.menuPicture).image;
  assert.equal(shot.data[3],alpha);assert.deepEqual([...shot.data.slice(16,20)],[0,20,128,255]);
 }
 assert.equal(picture.data[3],255);
});

test('406b00 row sizes and the 407fd0 placement of the custom menu',()=>{
 assert.deepEqual(customRowSize(60,null,false),{width:13+10+60,height:19});
 assert.deepEqual(customRowSize(60,{width:100,height:80},false),{width:83,height:19});
 assert.deepEqual(customRowSize(60,{width:100,height:80},true),{width:100+13,height:19+80});
 assert.deepEqual(customRowSize(120,{width:100,height:80},true),{width:120+13,height:99});
 assert.deepEqual(gotoRowSize(70),{width:70+0x29+12,height:0x1d});
 assert.deepEqual(placeCustomMenu({x:1000,y:700,width:100,height:200,right:1024,bottom:768}),{x:1024-108,y:768-208,width:108,height:208});
 assert.deepEqual(placeCustomMenu({x:-5,y:-30,width:10,height:10,right:1024,bottom:768}),{x:0,y:-4,width:18,height:18});
 assert.equal(pictureLeft(113,100),6);assert.equal(pictureLeft(90,100),0);
 assert.deepEqual([[0,0],[1,0],[0,1],[1,1]].map(([x,y])=>ditherBlack(x,y)),[true,false,false,true]);
});

test('Go To rows: icon cell, highlight band, raised icon box, text and the disabled forms (407540)',()=>{
 const {doc,container}=dom(),icon=bitmap(24,24,[10,20,30]),look=createBrowserNativePopupLook({doc,readBitmap:h=>h==='icon'?icon:null});
 const panel=look.panel('track',container,30,40);container.appendChild(panel);
 const rows=[{id:11000,text:'Adoption Center',type:0x100,state:0,checkedBitmap:'icon'},{id:0x2afc,type:0x800},{id:0x2b5d,text:'Family Room',type:0x100,state:3,checkedBitmap:'icon'},{id:0x2b00,text:'Custom Scenes',type:0x100,state:0,checkedBitmap:'icon',children:'custom'}];
 for(const row of rows)panel.appendChild(row.type&0x800?look.separator():look.row(row));
 look.layout(panel);
 const width=6*'Adoption Center'.length+0x29+12;
 assert.deepEqual([panel.style.borderWidth,panel.style.padding,panel.style.borderColor,panel.style.boxShadow],['1px','2px',`${C.light} ${C.darkShadow} ${C.darkShadow} ${C.light}`,`inset -1px -1px ${C.shadow},inset 1px 1px ${C.hilight}`]);assert.equal(panel.style.background,C.menu);assert.equal(panel.style.width,`${width}px`);
 assert.deepEqual(panel.children.map(r=>r.style.height),['29px','9px','29px','29px']);assert.ok(panel.children.every(r=>r.style.width===`${width}px`));
 const [first,separator,disabled,submenu]=panel.children,part=(row,key)=>row.children.find(c=>c.dataset[key]);
 const iconCanvas=part(first,'menuIcon');assert.deepEqual([iconCanvas.style.left,iconCanvas.style.top,iconCanvas.style.width,iconCanvas.style.imageRendering],['3px','2px','24px','pixelated']);assert.equal(iconCanvas.image.data,icon.data);
 assert.deepEqual([first.textContent,first.style.paddingLeft,first.style.paddingTop,first.style.lineHeight,first.style.paddingBottom,first.style.color],['Adoption Center','33px','8px','13px','8px',C.menuText]);assert.match(first.style.font,/Tahoma/);
 assert.match(separator.style.backgroundImage,new RegExp(`${C.shadow}.*${C.hilight}`));assert.equal(separator.style.backgroundPosition,'1px 4px,1px 5px');
 assert.deepEqual([disabled.style.color,disabled.style.textShadow],[C.shadow,`1px 1px 0 ${C.hilight}`]);
 const arrow=part(submenu,'menuArrow');assert.deepEqual([arrow.style.left,arrow.style.top,arrow.children.map(c=>c.style.height)],[`${width-13-1+5}px`,'11px',['7px','5px','3px','1px']]);
 first.fire('pointerenter');
 assert.equal(first.dataset.menuHighlight,'true');assert.equal(first.style.background,C.menu,'the icon cell keeps COLOR_MENU');
 const shown=first.children.filter(c=>c.style.display==='block');
 const band=shown.find(c=>c.style.left==='30px');assert.deepEqual([band.style.width,band.style.background],[`${width-30}px`,C.highlight]);
 const light=shown.find(c=>c.style.borderTop),dark=shown.find(c=>c.style.borderRight);
 assert.deepEqual([light.style.left,light.style.top,light.style.width,light.style.height,light.style.borderTop],['1px','0px','28px','28px',`1px solid ${C.highlightText}`]);
 assert.deepEqual([dark.style.left,dark.style.width,dark.style.height,dark.style.borderBottom],['1px','29px','29px',`1px solid ${C.highlight}`]);
 assert.equal(first.style.color,C.highlightText);
 disabled.fire('pointerenter');assert.equal(first.dataset.menuHighlight,'false');
 const dither=part(disabled,'menuDither');assert.deepEqual([dither.style.left,dither.style.width,dither.style.height],['29px',`${width-29}px`,'29px']);assert.equal(dither.image.data[3],255);assert.equal(dither.image.data[7],0);
 assert.deepEqual([disabled.style.color,disabled.style.textShadow],[C.highlightText,'none']);
});

test('Pick a Pet fills every background pixel around the species silhouette even on the highlighted row',()=>{
 const {doc,container}=dom(),species=bitmap(13,13,[255,255,255]);
 species.data.set([0,0,0,255],4*84);
 const look=createBrowserNativePopupLook({doc,readBitmap:()=>species}),panel=look.panel('custom',container,0,0);
 container.appendChild(panel);
 for(const itemData of [4,6])panel.appendChild(look.row({id:3000+itemData,itemData,text:'Mixed Breed',state:0,type:0,uncheckedBitmap:'species'}));
 look.layout(panel);
 for(const selected of [-1,0,1]){
  look.select(panel,selected);
  for(const [i,row]of panel.children.entries()){
   const icon=row.children.find(c=>c.dataset.menuIcon),fill=i?[240,158,183,255]:[130,202,255,255];
   for(let n=0;n<169;n++)assert.deepEqual([...icon.image.data.slice(n*4,n*4+4)],n===84?[0,0,0,255]:fill);
  }
 }
 assert.deepEqual([...species.data.slice(0,4)],[255,255,255,255]);
});

test('Pick A Pet rows: species icon AND, sex box, top-aligned disabled text and the picture of the selected row (406db0)',()=>{
 const {doc,container}=dom(),species=bitmap(13,13,[255,255,255]),picture=bitmap(100,80,[1,2,3]);species.data.set([0,0,0,255],0);
 const look=createBrowserNativePopupLook({doc,readBitmap:h=>({species,picture})[h]??null});
 const panel=look.panel('custom',container,500,300);container.appendChild(panel);
 const rows=[{id:3000,text:'Bulldog',type:0,state:0,uncheckedBitmap:'species',checkedBitmap:'picture',itemData:0},{id:3004,text:'Present',type:0,state:3,uncheckedBitmap:'species',checkedBitmap:'picture',itemData:4|2}];
 for(const row of rows)panel.appendChild(look.row(row));look.layout(panel);
 const base=13+10+6*'Present'.length;
 assert.deepEqual([panel.style.borderWidth,panel.style.padding],['1px','3px']);assert.equal(panel.style.width,`${base}px`);assert.deepEqual(panel.children.map(r=>r.style.height),['19px','19px']);
 const [bulldog,present]=panel.children,part=(row,key)=>row.children.find(c=>c.dataset[key]);
 const icon=part(bulldog,'menuIcon');assert.deepEqual([icon.style.left,icon.style.top],['0px','3px']);assert.deepEqual([...icon.image.data.slice(0,8)],[0,0,0,255,0xff,0xe3,0x9c,255],'Adoption fills the breed icon box');
 assert.deepEqual([bulldog.style.paddingLeft,bulldog.style.paddingTop],['16px','3px']);assert.match(bulldog.style.font,/Microsoft Sans Serif/);
 assert.deepEqual([present.style.paddingTop,present.style.color],['0px',C.shadow],'DrawStateA text is not centred');
 const sex=part(present,'menuSex');assert.deepEqual([sex.style.left,sex.style.top,sex.style.width,sex.style.height,sex.style.background,sex.dataset.menuSex],['0px','2px','14px','15px',C.female,'female']);
 assert.equal(part(present,'menuIcon').image.width,14,'the disabled icon is embossed one pixel down and right');
 bulldog.fire('pointerenter');
 const width=Math.max(base,100+13);
 assert.equal(panel.style.width,`${width}px`);assert.deepEqual(panel.children.map(r=>r.style.height),['99px','19px']);assert.equal(bulldog.style.background,C.highlight);
 const shot=part(bulldog,'menuPicture');assert.deepEqual([shot.style.left,shot.style.top,shot.style.width,shot.style.height],[`${pictureLeft(width,100)}px`,'19px','100px','80px']);
 assert.deepEqual([...part(bulldog,'menuIcon').image.data.slice(0,8)],[0,0,0,255,0xff,0xe3,0x9c,255],'selection keeps the breed fill');
 assert.deepEqual([panel.style.left,panel.style.top],['500px','300px']);
 panel.fire('pointerleave');assert.deepEqual(panel.children.map(r=>r.style.height),['19px','19px']);assert.equal(part(bulldog,'menuPicture').style.display,'none');
});

test('popup labels retain logical widths inside a scaled native workspace',()=>{
 const widths=[];for(const scale of [1,.365234375,.5]){const {doc,container}=dom(scale),look=createBrowserNativePopupLook({doc,readBitmap:()=>null}),panel=look.panel('track',container,0,0);container.appendChild(panel);panel.appendChild(look.row({id:11000,text:'Adoption Center',type:0x100,state:0}));look.layout(panel);widths.push(panel.style.width);}
 assert.equal(widths[0],widths[1]);assert.equal(widths[0],widths[2]);
});

test('plain native checked rows expose and draw MFS_CHECKED without changing unchecked or bitmap rows',()=>{const{doc,container}=dom(),look=createBrowserNativePopupLook({doc,readBitmap:()=>bitmap(13,13,[0,0,0])}),panel=look.panel('custom',container,0,0);container.appendChild(panel);for(const source of[{id:1,text:'Current',state:8,type:0},{id:2,text:'Other',state:0,type:0},{id:3,text:'Unavailable',state:11,type:0},{id:3000,text:'Pet',state:8,type:0,uncheckedBitmap:'species'}])panel.appendChild(look.row(source));look.layout(panel);const[checked,plain,disabled,pet]=panel.children,mark=r=>r.children.find(e=>e.dataset.menuCheck);assert.equal(checked.attributes.role,'menuitemcheckbox');assert.equal(checked.attributes['aria-checked'],'true');assert.equal(mark(checked).attributes['aria-hidden'],'true');assert.equal(mark(checked).children.length,14);assert.equal(mark(checked).style.left,'5px');assert.equal(plain.attributes.role,'menuitem');assert.equal(mark(plain),undefined);assert.equal(disabled.disabled,true);assert.equal(disabled.attributes['aria-checked'],'true');assert.equal(disabled.style.color,C.shadow);checked.fire('pointerenter');assert.equal(checked.style.color,C.highlightText);assert.equal(mark(checked).children[0].style.background,'currentColor');assert.equal(pet.attributes.role,'menuitem');assert.equal(mark(pet),undefined);});

test('touch menu eligibility excludes authored pet, area and paint rows and follows menu rebuilding',()=>{
 const {doc,container}=dom(),look=createBrowserNativePopupLook({doc}),panel=look.panel('track',container,0,0);container.appendChild(panel);
 panel.appendChild(look.row({id:1,text:'Track',type:0,state:8}));panel.appendChild(look.separator());look.layout(panel);assert.equal(panel.dataset.nativePlainMenu,'true');
 for(const source of[{id:3000,text:'Pet',type:0,state:0},{id:11000,text:'Area',type:0x100,state:0},{id:1,text:'Paint',type:0,state:0,paintColor:1}]){
  const row=look.row(source);panel.appendChild(row);look.layout(panel);assert.equal(panel.dataset.nativePlainMenu,'false');row.remove();look.layout(panel);assert.equal(panel.dataset.nativePlainMenu,'true');
 }
});

test('paint-only menus receive their own mobile target while preserving original rows and mixed menu geometry',()=>{
 const {doc,container}=dom(),look=createBrowserNativePopupLook({doc}),panel=look.panel('track',container,0,0);container.appendChild(panel);
 for(let i=0;i<18;i++)panel.appendChild(look.row({id:100+i,text:`Colour ${i+1}`,type:0x100,state:0,paintColor:i}));
 panel.appendChild(look.row({customPaint:true,text:'Custom Color...',type:0,state:0}));
 look.layout(panel);assert.equal(panel.dataset.nativePaintMenu,'true');assert.equal(panel.dataset.nativePlainMenu,'false');assert.ok(panel.children.every(row=>row.style.height==='18px'),'desktop/native measurement stays authored');
 const pet=look.row({id:3000,text:'Pet',type:0,state:0});panel.appendChild(pet);look.layout(panel);assert.equal(panel.dataset.nativePaintMenu,'false');assert.equal(panel.dataset.nativePlainMenu,'false');pet.remove();look.layout(panel);assert.equal(panel.dataset.nativePaintMenu,'true');
});

test('Pick A Pet uses saved capture coverage for navy fur touching the portrait edge',()=>{
 const {doc,container}=dom(),picture=bitmap(3,3,[0,0,128]);
 const look=createBrowserNativePopupLook({doc,readBitmap:()=>picture,readPetPortraitCoverage:handle=>handle==='pet'?Uint8Array.of(1,0):null});
 const panel=look.panel('custom',container,0,0);
 container.appendChild(panel);
 const row=look.row({id:3000,itemData:4,text:'Cat',state:0,type:0,checkedBitmap:'pet'});
 panel.appendChild(row);
 look.layout(panel);
 row.fire('pointerenter');
 const pixels=row.children.find(c=>c.dataset.menuPicture).image.data;
 assert.deepEqual([...pixels.slice(0,8)],[0,0,128,255,0,0,128,0]);
});

test('a selected Pick A Pet row receives restored coverage without another hover',async()=>{
 for(const keptOpen of [true,false]){
  let finish;const pending=new Promise(resolve=>finish=resolve);
  const {doc,container}=dom(),picture=bitmap(3,3,[0,0,128]),mask=Uint8Array.of(1,0);
  const look=createBrowserNativePopupLook({doc,readBitmap:()=>picture,pendingPetPortraitCoverage:()=>pending});
  const panel=look.panel('custom',container,0,0),row=look.row({id:3000,itemData:4,text:'Cat',state:0,type:0,checkedBitmap:{}});
  container.appendChild(panel);panel.appendChild(row);look.layout(panel);row.fire('pointerenter');
  const canvas=row.children.find(c=>c.dataset.menuPicture);assert.equal(canvas.image.data[3],0);
  if(!keptOpen)panel.remove();
  finish(mask);await pending;
  assert.equal(canvas.image.data[3],keptOpen?255:0);
  assert.equal(canvas.image.data[7],0);
 }
});
