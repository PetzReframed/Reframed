import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INTRO_PAGES,introPageFile,parseIntroPage,loadIntroPages,introPictureDib,createIntroPictureDraw,introHowToOrderLayout,introNextLayout,introPageLayout,createIntroDiscordExtension,INTRO_DISCORD_URL} from '../web/browser-intro-pages.js';
import {createUiAvailability} from '../web/ui-availability.js';
const content=name=>readFileSync(new URL('../web/content/'+name,import.meta.url),'utf8');
test('pages are numbered in the Startup Screens order (Intro string 1013)',()=>{
 assert.deepEqual(INTRO_PAGES,{1:2006,2:2007,3:2000});
 assert.deepEqual(Object.keys(INTRO_PAGES).map(introPageFile),['intro-page-1.md','intro-page-2.md','intro-page-3.md']);
});
test('front matter title is the caption, paragraphs the text lines and image lines the pictures',()=>{
 assert.deepEqual(parseIntroPage('BOM---\r\ntitle:  Custom: caption & more \r\nauthor: ignored\r\n---\r\n\r\nFirst & one\r\n  continues\n![logo](images/logo.png)\n \t\n\n\nSecond\n\n  ![right box]( images/Box_2.final.JPG )  \nThird\n\nFourth\n'.replace('BOM','\uFEFF')),
  {title:'Custom: caption & more',texts:['First & one continues','Second','Third','Fourth'],images:['images/logo.png','images/Box_2.final.JPG']});
 assert.equal(parseIntroPage('---\ntitle: "Quoted"\n---\nBody').title,'Quoted');
 assert.equal(parseIntroPage("---\nTitle: 'Single'\n---\n").title,'Single');
 // A line ending in "\" ends with a line break; a "\" line is an empty line; a "\" paragraph is a blank Static.
 assert.deepEqual(parseIntroPage('\\\nTop\n\nOne.\\\n\\\nTwo  spaces kept\n\n\\\n\nLast').texts,['\nTop','One.\n\nTwo  spaces kept','','Last']);
 // Text around an image is not an image line.
 assert.deepEqual(parseIntroPage('See ![x](images/a.png) here').images,[]);
});
test('a blank or missing title or body keeps the original (null)',()=>{
 assert.deepEqual(parseIntroPage(''),{title:null,texts:null,images:[]});
 assert.deepEqual(parseIntroPage(' \n\n\t\n'),{title:null,texts:null,images:[]});
 assert.deepEqual(parseIntroPage('---\ntitle:   \n---\n\n'),{title:null,texts:null,images:[]});
 assert.deepEqual(parseIntroPage('---\ntitle: Only a title\n---\n'),{title:'Only a title',texts:null,images:[]});
 assert.deepEqual(parseIntroPage('![only](images/a.gif)'),{title:null,texts:null,images:['images/a.gif']});
 assert.deepEqual(parseIntroPage('No front matter\n\ntitle: is text here'),{title:null,texts:['No front matter','title: is text here'],images:[]});
 // An unclosed front matter is ordinary text.
 assert.deepEqual(parseIntroPage('---\ntitle: X\n\nBody'),{title:null,texts:['--- title: X','Body'],images:[]});
});
test('the original pages written as files parse to their shown captions and texts',()=>{
 // The files as first shipped. Template 2006's first line "DAY & NIGHT CYCLES" draws "&" as a hidden mnemonic prefix.
 assert.deepEqual(parseIntroPage('---\ntitle: Welcome to Petz 5\n---\n\nDAY  NIGHT CYCLES - Spend Day and Night playing with your petz in all the scenes.\n\nNEW LITTERZ - Dogz and Catz can now have 1-4 unique Puppyz and Kittenz.\n\nMINI GAMES - Now you can play 5 different mini games with your Petz!\n'),
  {title:'Welcome to Petz 5',texts:['DAY  NIGHT CYCLES - Spend Day and Night playing with your petz in all the scenes.','NEW LITTERZ - Dogz and Catz can now have 1-4 unique Puppyz and Kittenz.','MINI GAMES - Now you can play 5 different mini games with your Petz!'],images:[]});
 assert.deepEqual(parseIntroPage("---\ntitle: Dogz 5 and Catz 5 are Great Gifts!\n---\n\nDogz 5 and Catz 5 make great gifts!\n\nShare the joy of owning the world's first virtual Petz!\n"),
  {title:'Dogz 5 and Catz 5 are Great Gifts!',texts:['Dogz 5 and Catz 5 make great gifts!',"Share the joy of owning the world's first virtual Petz!"],images:[]});
 // Page 3 (How To Order, dialog 2000) ships with its template's Statics, top to bottom; its first two keep their line breaks.
 assert.deepEqual(parseIntroPage(content('intro-page-3.md')),{title:'How To Order',texts:['\nCatz and Dogz make great gifts!',
  'Dogz 5 and Catz 5 are available for Windows\u00ae 98/ME/2000/XP.\n\nThese and other great games are available for purchase online at the Ubi shop, www.ubi.com.',
  'VISA, Mastercard, American Express and Discover cards accepted.',
  '\u00a92002 Ubi Soft Entertainment. Ubi Soft and the Ubi Soft Entertainment logo are registered trademarks.  Petz is a trademark, and Catz and Dogz are registered trademarks of Ubi Soft Entertainment, Inc.  Developed by Studio Mythos. All rights reserved.'],images:[]});
 // The working files (pages 1 and 2 may be edited by the owner) must parse.
 for(const n of [1,2]){const page=parseIntroPage(content(introPageFile(n)));assert.ok(page.title===null||typeof page.title==='string');assert.ok(page.texts===null||page.texts.every(x=>typeof x==='string'));}
});
test('pages and images load uncached; a missing page is left out; a bad image keeps the original picture with a warning',async()=>{
 const files={'/content/intro-page-1.md':'---\ntitle: W\n---\nA\n![a](images/ok.png)\n![b](images/missing.png)\n![c](https://example.com/x.png)\n![d](images/broken.gif)',
  '/content/intro-page-2.md':null,'/content/intro-page-3.md':' \n','/content/images/ok.png':'PNG','/content/images/missing.png':null,'/content/images/broken.gif':'GIF'},seen=[],warnings=[];
 const fetch=async(url,options)=>{seen.push([url,options.cache]);const body=files[url];return body===null?{ok:false,status:404}:{ok:true,status:200,text:async()=>body,blob:async()=>body};};
 const decode=async blob=>{if(blob==='GIF')throw Error('undecodable');return{width:1,height:1,rgba:new Uint8ClampedArray(4)};};
 const pages=await loadIntroPages(fetch,decode,(...a)=>warnings.push(a[0]));
 assert.deepEqual(Object.keys(pages),['2006']);assert.equal(pages[2006].title,'W');assert.deepEqual(pages[2006].texts,['A']);
 assert.deepEqual(pages[2006].pictures.map(p=>p&&p.width),[1,null,null,null]);
 assert.equal(warnings.length,3);assert.ok(warnings.some(w=>w.includes('https://example.com/x.png is not an images/')),warnings);
 assert.ok(seen.every(([,cache])=>cache==='no-store'));assert.ok(!seen.some(([url])=>url.includes('example.com')));
 await assert.rejects(loadIntroPages(async()=>({ok:false,status:500})),/Cannot load intro-page-/);
});
test('a picture shrinks to fit its box keeping its aspect ratio, and transparency shows the face colour',()=>{
 const solid=(width,height,[r,g,b,a])=>({width,height,rgba:Uint8ClampedArray.from({length:width*height*4},(_,i)=>[r,g,b,a][i%4])});
 const info=bytes=>{const d=new DataView(bytes.buffer);return[d.getUint32(0,true),d.getInt32(4,true),d.getInt32(8,true),d.getUint16(12,true),d.getUint16(14,true),d.getUint32(20,true)];};
 assert.deepEqual(info(introPictureDib(solid(1000,200,[0,0,255,255]),500,301,0xc0c0c0)),[40,500,100,1,24,1500*100]);
 assert.deepEqual(info(introPictureDib(solid(30,600,[0,0,255,255]),500,300,0)).slice(1,3),[15,300]);
 const small=introPictureDib(solid(3,2,[255,0,0,255]),409,202,0);assert.deepEqual(info(small).slice(1,3),[3,2]); // a picture that fits keeps its size
 assert.deepEqual([...small.subarray(40,43)],[0,0,255]); // BGR
 const clear=introPictureDib(solid(2,2,[255,0,0,0]),10,10,0x00c0b0a0);assert.deepEqual([...clear.subarray(40,43)],[0xc0,0xb0,0xa0]);
 const half=introPictureDib(solid(2,1,[255,255,255,128]),10,10,0);assert.deepEqual([...half.subarray(40,43)],[128,128,128]);
 // Averaging: a 2x1 black/white picture shrunk into a 1-pixel box is grey.
 const pair={width:2,height:1,rgba:Uint8ClampedArray.from([0,0,0,255,255,255,255,255])};assert.deepEqual([...introPictureDib(pair,1,1,0).subarray(40,43)],[128,128,128]);
});
test('the picture draw places a DIB of the replacement through the original draw and frees it',()=>{
 const memory=new Uint8Array(256*1024),calls=[];let allocated=0;
 const world={getSysColor:index=>{assert.equal(index,15);return 0xc0c0c0;},globalAlloc:(flags,size)=>{assert.equal(flags,2);allocated=size;return 77;},globalLock:handle=>{assert.equal(handle,77);return memory.subarray(0,allocated);},globalUnlock:()=>{},globalFree:handle=>calls.push(['free',handle])};
 const picture={width:1000,height:200,rgba:new Uint8ClampedArray(1000*200*4).fill(255)};
 const draw=createIntroPictureDraw(world,{draw:(handle,...rest)=>{calls.push(['draw',handle,...rest]);if(handle===77)calls.push(['size',new DataView(memory.buffer).getInt32(4,true),new DataView(memory.buffer).getInt32(8,true)]);return 0;},
  picture:(hwnd,id)=>hwnd===5&&id===6000?picture:null,size:()=>({width:504,height:305})});
 draw(11,5,9,6000,0,0);draw(12,6,9,0x405,1,2);
 assert.deepEqual(calls,[['draw',77,5,9,6000,0,0],['size',500,100],['free',77],['draw',12,6,9,0x405,1,2]]);
});
test('intro.how_to_order (command.2000) hides or disables every Intro page\'s How to Order button',()=>{
 const button={id:2000,className:{ordinal:128},style:0x50010000,title:'How to Order'},other={id:10001,className:{ordinal:128},style:0x50010001,title:'Next'};
 const template=Object.freeze({title:'Welcome to Petz 5',controls:Object.freeze([other,button])}),policy=config=>createUiAvailability({hidden:[],disabled:[],...config});
 const style=config=>introHowToOrderLayout(template,policy(config))?.controls[1].style;
 assert.equal(introHowToOrderLayout(template,policy({})),null);
 assert.equal(introHowToOrderLayout(template,policy({hidden:['menu.help.how_to_order'],disabled:['command.20021']})),null);
 for(const key of ['intro','intro.how_to_order','command.2000']){
  assert.equal(style({hidden:[key]}),0x48010000,key); // WS_VISIBLE cleared, WS_DISABLED set
  assert.equal(style({disabled:[key]}),0x58010000,key); // WS_DISABLED set
 }
 assert.equal(style({hidden:['intro.how_to_order'],disabled:['intro.how_to_order']}),0x48010000); // hidden takes precedence
 const changed=introHowToOrderLayout(template,policy({disabled:['intro.how_to_order']}));
 assert.equal(changed.title,template.title);assert.equal(changed.controls[0],other);assert.equal(button.style,0x50010000);
 assert.equal(introHowToOrderLayout({controls:[other]},policy({hidden:['intro']})),null); // How To Order (2000) itself has no such button
});
test('intro.next disables or hides the Next button and makes Done the default, as on the original last page',()=>{
 const push=(id,title,style)=>({id,className:{ordinal:128},style,title}),next=push(10001,'Next',0x50010001),previous=push(10000,'Previous',0x50010000),done=push(10002,'Done',0x50010000),order=push(2000,'How to Order',0x50010000),text={id:65535,className:{ordinal:130},style:0x50020000,title:'A'};
 const template=Object.freeze({title:'Welcome to Petz 5',controls:Object.freeze([next,previous,done,order,text])}),policy=config=>createUiAvailability({hidden:[],disabled:[],...config});
 assert.equal(introNextLayout(template,policy({})),null);assert.equal(introPageLayout(template,policy({})),null);
 assert.equal(introNextLayout(template,policy({disabled:['intro.how_to_order','command.10001']})),null,'only its own key and the intro container');
 for(const key of ['intro','intro.next']){
  const disabled=introNextLayout(template,policy({disabled:[key]})),hidden=introNextLayout(template,policy({hidden:[key]}));
  assert.deepEqual(disabled.controls.map(c=>c.style),[0x58010000,0x50010000,0x50010001,0x50010000,0x50020000],key); // Next: WS_DISABLED, BS_PUSHBUTTON; Done: BS_DEFPUSHBUTTON
  assert.equal(hidden.controls[0].style,0x48010000,key);assert.equal(hidden.controls[2].style,0x50010001,key); // also without WS_VISIBLE
  assert.equal(disabled.controls[1],previous);assert.equal(disabled.controls[4],text);assert.equal(disabled.title,template.title);
 }
 assert.equal(next.style,0x50010001);assert.equal(done.style,0x50010000);
 assert.equal(introNextLayout({controls:[push(1,'OK',0x50010001)]},policy({disabled:['intro.next']})),null); // How To Order (2000) has no Next
 // Both keys together, and each alone, through the one layout the application uses.
 assert.deepEqual(introPageLayout(template,policy({hidden:['intro.how_to_order'],disabled:['intro.next']})).controls.map(c=>c.style),[0x58010000,0x50010000,0x50010001,0x48010000,0x50020000]);
 assert.deepEqual(introPageLayout(template,policy({hidden:['intro.how_to_order']})).controls.map(c=>c.style),[0x50010001,0x50010000,0x50010000,0x48010000,0x50020000]);
 assert.deepEqual(introPageLayout(template,policy({disabled:['intro.next']})).controls.map(c=>c.style),[0x58010000,0x50010000,0x50010001,0x50010000,0x50020000]);
});
test('the Welcome page gains a Join our Discord link above its button row',()=>{
 const element=tag=>({tag,style:{},dataset:{},children:[],appendChild(child){this.children.push(child);return child;}}),doc={createElement:element};
 const panel=createIntroDiscordExtension(doc),next={style:{left:'38px',top:'373px'}};
 assert.equal(panel.dataset.nativeDialogClient,'true','shares the dialog client');assert.equal(panel.style.pointerEvents,'none');assert.deepEqual(panel.focusable(),[]);
 panel.mount({control:id=>id===10001?next:null});const [link]=panel.children;
 assert.equal(link.tag,'a');assert.equal(link.href,INTRO_DISCORD_URL);assert.equal(INTRO_DISCORD_URL,'https://discord.gg/6YS8SAqZsV');assert.equal(link.target,'_blank');assert.equal(link.rel,'noopener noreferrer');assert.equal(link.textContent,'Join our Discord');
 assert.equal(link.style.left,'38px');assert.equal(link.style.top,'345px');assert.equal(link.style.pointerEvents,'auto');assert.deepEqual(panel.focusable(),[link],'joins the dialog keyboard cycle');
 const without=createIntroDiscordExtension(doc);without.mount({control:()=>null});assert.deepEqual(without.children,[]);assert.deepEqual(without.focusable(),[]);
 // The Run overlay no longer carries the link.
 assert.equal(/discord/i.test(readFileSync(new URL('../web/native-application-page.js',import.meta.url),'utf8')),false);
});
