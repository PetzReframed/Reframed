import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {INTRO_PAGES,notifyPetzUpdateFeed,introPageFile,parseIntroPage,loadIntroPages,decodeIntroPicture,introPictureDib,INTRO_PICTURE_FACE,createIntroPictureDraw,introHowToOrderLayout,introNextLayout,introPageLayout,introHelpLayout,introPageLabels,createIntroWelcomeExtension,introFilesAccess,introLogoLayout,INTRO_WELCOME_LOGO_SCALE,introWelcomeSizeLayout,INTRO_WELCOME_EXTRA_WIDTH,INTRO_WELCOME_EXTRA_HEIGHT,INTRO_DISCORD_URL,INTRO_GAMES_URL,introGamesAddress,INTRO_CHANGELOG_FILE,parseIntroChangelog,loadIntroChangelog,introDateLine,INTRO_CHANGE_TYPES,INTRO_CHANGE_MARKS} from '../../web/petz/browser-intro-pages.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
const CHANGELOG_FILE_RE=/^(\d{4}-\d{2}-\d{2})(?:-pr-([1-9]\d*))?\.json$/;
function readDatedChangelog(folder){
 const byDate=new Map();
 for(const name of readdirSync(folder)){
  if(!name.endsWith('.json'))continue;
  const match=CHANGELOG_FILE_RE.exec(name);assert.ok(match,`unexpected changelog file ${name}`);
  const [,date,pr]=match,{changes}=JSON.parse(readFileSync(new URL(name,folder),'utf8'));
  if(!byDate.has(date))byDate.set(date,[]);
  byDate.get(date).push({pr:pr?Number(pr):0,hasPr:Boolean(pr),changes});
 }
 return [...byDate.entries()].sort(([a],[b])=>b.localeCompare(a)).map(([date,parts])=>({
  date,changes:parts.sort((a,b)=>Number(a.hasPr)-Number(b.hasPr)||a.pr-b.pr).flatMap(part=>part.changes)
 }));
}
const content=name=>name===INTRO_CHANGELOG_FILE?JSON.stringify({entries:readDatedChangelog(new URL('../../web/content/changelog/',import.meta.url))}):readFileSync(new URL('../../web/content/'+name,import.meta.url),'utf8');
const publicPage='https://game.example:8443/petz/',feedUrl='https://directory.example/frame.php',listing='A & B';
function feedPage(){
 const frames=[],storage=new Map(),view={
  location:new URL(publicPage+'?private=1#local'),
  document:{readyState:'complete',querySelector:selector=>({content:selector.includes('og:url')?publicPage:listing}),
   createElement:()=>({credentialless:false,setAttribute(name,value){this[name]=value;}}),body:{append:frame=>frames.push(frame)}},
  localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}
 };
 view.top=view;
 return {view,frames};
}
test('a configured Petz page announces each new Welcome changelog version once after load',()=>{
 const {view,frames}=feedPage(),changelog=parseIntroChangelog(content(INTRO_CHANGELOG_FILE));
 const pages={[INTRO_PAGES[1]]:{changelog}},latest=changelog[0];
 let loaded;
 view.document.readyState='interactive';
 view.addEventListener=(name,fn,options)=>{assert.equal(name,'load');assert.ok(options.once);loaded=fn;};
 notifyPetzUpdateFeed(view,pages,feedUrl);
 assert.equal(frames.length,0);
 view.document.readyState='complete';
 loaded();
 notifyPetzUpdateFeed(view,pages,feedUrl);
 assert.equal(frames.length,1);
 const [frame]=frames,url=new URL(frame.src);
 assert.ok(frame.hidden&&frame.credentialless);
 assert.equal(frame.referrerPolicy,'no-referrer');
 assert.equal(frame.sandbox,'allow-scripts allow-same-origin');
 assert.equal(url.origin+url.pathname,feedUrl);
 const ver=latest.date.replaceAll('-','')+String(latest.changes.length).padStart(3,'0');
 assert.deepEqual(Object.fromEntries(url.searchParams),{site:publicPage,name:listing,ver});
 const moved='https://other.example/beacon';
 notifyPetzUpdateFeed(view,pages,moved);
 assert.equal(new URL(frames[1].src).origin,'https://other.example');
 latest.changes.push({type:'add',message:'Another change'});
 notifyPetzUpdateFeed(view,pages,moved);
 assert.equal(new URL(frames[2].src).searchParams.get('ver'),String(Number(ver)+1));
});
test('the feed skips other sites, subframes, unsupported browsers and unavailable data',()=>{
 const pages={[INTRO_PAGES[1]]:{changelog:[{date:'2000-01-01',changes:['change']}]}};
 for(const modify of [
  v=>v.location=new URL('https://example.org/petz/'),v=>v.location.pathname='/',v=>v.top={},
  v=>v.document.querySelector=()=>null,v=>v.document.createElement=()=>({}),
  v=>Object.defineProperty(v,'localStorage',{get(){throw Error('Blocked');}})
 ]){
  const {view,frames}=feedPage();
  modify(view);
  notifyPetzUpdateFeed(view,pages,feedUrl);
  assert.equal(frames.length,0);
 }
 const {view,frames}=feedPage();
 notifyPetzUpdateFeed(view,{},feedUrl);
 notifyPetzUpdateFeed(view,pages);
 assert.equal(frames.length,0);
});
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
 // The working files (pages 1 and 2 are edited by hand) must parse.
 for(const n of [1,2]){const page=parseIntroPage(content(introPageFile(n)));assert.ok(page.title===null||typeof page.title==='string');assert.ok(page.texts===null||page.texts.every(x=>typeof x==='string'));}
});
test('pages and images load uncached; a missing page is left out; a bad image keeps the original picture with a warning',async()=>{
 const files={'/content/intro-page-1.md':'---\ntitle: W\n---\nA\n![a](images/ok.png)\n![b](images/missing.png)\n![c](https://example.com/x.png)\n![d](images/broken.gif)',
  '/content/intro-page-2.md':null,'/content/intro-page-3.md':' \n','/content/images/ok.png':'PNG','/content/images/missing.png':null,'/content/images/broken.gif':'GIF','/content/changelog.json':null},seen=[],warnings=[];
 const fetch=async(url,options)=>{seen.push([url,options.cache]);const body=files[url];return body===null?{ok:false,status:404}:{ok:true,status:200,text:async()=>body,blob:async()=>body};};
 const decode=async blob=>{if(blob==='GIF')throw Error('undecodable');return{width:1,height:1,rgba:new Uint8ClampedArray(4)};};
 const pages=await loadIntroPages(fetch,decode,(...a)=>warnings.push(a[0]));
 // The Welcome page's paragraphs are its extension's (its own texts stay blank); without changelog.json, no changelog.
 assert.deepEqual(Object.keys(pages),['2006']);assert.equal(pages[2006].title,'W');assert.deepEqual([pages[2006].texts,pages[2006].paragraphs,pages[2006].changelog],[[],['A'],null]);
 assert.deepEqual(pages[2006].pictures.map(p=>p&&p.width),[1,null,null,null]);
 assert.equal(warnings.length,4);assert.ok(warnings.some(w=>w.includes('https://example.com/x.png is not an images/')),warnings);assert.ok(warnings.includes('changelog.json: cannot read it, so the Welcome page shows no changelog.'),warnings);
 assert.ok(seen.every(([,cache])=>cache==='no-store'));assert.ok(seen.every(([url])=>Object.hasOwn(files,url)));
 await assert.rejects(loadIntroPages(async()=>({ok:false,status:500})),/Cannot load intro-page-/);
});
test('an image may be a JPEG XL file: decoded by the picture module, bare or in the container; a damaged or oversized one keeps the original picture',async()=>{
 const {loadBrowserPictureJxl,browserPictureJxlPack,browserPictureJxlPixels,browserPictureJxlFile}=await import('../../web/shared/browser-picture-jxl.js');await loadBrowserPictureJxl({encoder:true});
 // A 24-bit BMP made here, its codestream from the project's own encoder, and the same stream in the container format.
 const bmp=(width,height)=>{const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=x*9&255;b[o+1]=y*20&255;b[o+2]=200;}return b;};
 const bare=browserPictureJxlPack(bmp(24,10)).jxl,box=(type,body)=>{const out=new Uint8Array(8+body.length);new DataView(out.buffer).setUint32(0,out.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(body,8);return out;};
 const boxed=Uint8Array.from([0,0,0,12,0x4a,0x58,0x4c,0x20,13,10,0x87,10,...box('ftyp',Uint8Array.from([...'jxl ',0,0,0,0,...'jxl '].map(x=>typeof x==='string'?x.charCodeAt(0):x))),...box('jxlc',bare)]);
 const cut=bare.slice(0,bare.length>>1),wide=browserPictureJxlPack(bmp(4097,1),{trusted:true}).jxl,logo=new Uint8Array(readFileSync(new URL('../../web/content/images/petz5-reframed-logo.jxl',import.meta.url)));
 assert.ok(browserPictureJxlFile(bare)&&browserPictureJxlFile(boxed)&&browserPictureJxlFile(logo)&&!browserPictureJxlFile(bmp(4,4)));
 const files={'/content/intro-page-1.md':'A\n![a](images/bare.jxl)\n![b](images/boxed.JXL)\n![c](images/cut.jxl)\n![d](images/wide.jxl)\n![e](images/logo.jxl)\n![f](images/text.jxl)','/content/intro-page-2.md':null,'/content/intro-page-3.md':null,'/content/changelog.json':content('changelog.json'),
  '/content/images/bare.jxl':bare,'/content/images/boxed.JXL':boxed,'/content/images/cut.jxl':cut,'/content/images/wide.jxl':wide,'/content/images/logo.jxl':logo,'/content/images/text.jxl':Uint8Array.from([0xff,0x0a,1,2,3,4,5,6,7,8,9,10,11,12])},warnings=[];
 const fetch=async url=>{const body=files[url];return body===null?{ok:false,status:404}:{ok:true,status:200,text:async()=>body,blob:async()=>new Blob([body])};};
 const pages=await loadIntroPages(fetch,undefined,(...a)=>warnings.push(a)),[first,second,third,fourth,fifth,sixth]=pages[2006].pictures;
 assert.deepEqual([first.width,first.height,second.width,second.height],[24,10,24,10]);assert.deepEqual([...first.rgba],[...second.rgba]);
 // Top-left pixel first, as the BMP's top row: red 200, green of row 9 (the BMP is bottom-up), blue 0, opaque.
 assert.deepEqual([...first.rgba.subarray(0,4)],[200,180,0,255]);assert.deepEqual([...first.rgba.subarray(4,8)],[200,180,9,255]);
 assert.equal(third,null);assert.equal(fourth,null);assert.equal(sixth,null);const said=warnings.map(w=>[w[0],w[1]?.reason]).sort();assert.deepEqual(said.map(w=>w[0]),['cut','text','wide'].map(n=>'intro-page-1.md: cannot show images/'+n+'.jxl; the original picture stays.'));assert.deepEqual([said[0][1],said[2][1]],['corrupt','dimensions']);assert.ok(said[1][1],'refused by the module');
 assert.throws(()=>browserPictureJxlPixels(wide),e=>e.reason==='dimensions');assert.throws(()=>browserPictureJxlPixels(bmp(4,4)),e=>e.reason==='corrupt');
 // The shipped Welcome logo: named by the page, 720 x 405, with transparent pixels around it, shown on the dialog's face.
 assert.deepEqual(parseIntroPage(content(introPageFile(1))).images,['images/petz5-reframed-logo.jxl']);assert.deepEqual([fifth.width,fifth.height],[720,405]);
 let clear=0;for(let i=3;i<fifth.rgba.length;i+=4)if(fifth.rgba[i]===0)clear++;assert.ok(clear>10000,'transparent pixels');
 const dib=introPictureDib(fifth,360,203,INTRO_PICTURE_FACE);assert.deepEqual([new DataView(dib.buffer).getInt32(4,true),new DataView(dib.buffer).getInt32(8,true)],[360,203]);
});
test('the page start does not wait for a JPEG XL picture: its place holds null until the work it is handed has run',async()=>{
 const {loadBrowserPictureJxl,browserPictureJxlPack}=await import('../../web/shared/browser-picture-jxl.js');await loadBrowserPictureJxl({encoder:true});
 const bmp=(width,height)=>{const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);for(let y=0;y<height;y++)for(let x=0;x<width;x++)b[54+y*stride+x*3+2]=x*9&255;return b;};
 const files={'/content/intro-page-1.md':'![a](images/a.jxl)','/content/intro-page-2.md':'B\n![b](images/b.png)\n![c](images/c.jxl)','/content/intro-page-3.md':null,'/content/changelog.json':'{"entries":[{"date":"2026-11-16","summary":"S","changes":[{"type":"fix","message":"C"}]}]}',
  '/content/images/a.jxl':browserPictureJxlPack(bmp(24,10)).jxl,'/content/images/b.png':'PNG','/content/images/c.jxl':Uint8Array.of(0xff,0x0a,1,2,3)},seen=[],warnings=[],later=[];
 const fetch=async url=>{seen.push(url);const body=files[url];return body===null?{ok:false,status:404}:{ok:true,status:200,text:async()=>body,blob:async()=>new Blob([body])};};
 const decode=async(blob,src)=>src.endsWith('.png')?{width:1,height:1,rgba:new Uint8ClampedArray(4)}:decodeIntroPicture(blob,src);
 const pages=await loadIntroPages(fetch,decode,(...a)=>warnings.push(a[0]),{later:work=>later.push(work)});
 assert.deepEqual(Object.keys(pages).sort(),['2006','2007'],'a page with only a JPEG XL picture is kept');assert.deepEqual(pages[2006],{title:null,texts:[],paragraphs:[],pictures:[null],changelog:[{date:'2026-11-16',changes:[{type:'fix',message:'C'}]}]});
 assert.deepEqual(pages[2007].pictures.map(p=>p&&p.width),[1,null]);assert.equal(later.length,2);assert.ok(!seen.some(url=>url.endsWith('.jxl')),'nothing of it is fetched before the page runs the work');
 await Promise.all(later.map(work=>work()));
 assert.deepEqual([pages[2006].pictures[0].width,pages[2006].pictures[0].height],[24,10]);assert.equal(pages[2007].pictures[1],null);
 assert.deepEqual(warnings,['intro-page-2.md: cannot show images/c.jxl; the original picture stays.']);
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
 const world={globalAlloc:(flags,size)=>{assert.equal(flags,2);allocated=size;return 77;},globalLock:handle=>{assert.equal(handle,77);return memory.subarray(0,allocated);},globalUnlock:()=>{},globalFree:handle=>calls.push(['free',handle])};
 const picture={width:1000,height:200,rgba:new Uint8ClampedArray(1000*200*4).fill(255)};
 const draw=createIntroPictureDraw(world,{draw:(handle,...rest)=>{calls.push(['draw',handle,...rest]);if(handle===77)calls.push(['size',new DataView(memory.buffer).getInt32(4,true),new DataView(memory.buffer).getInt32(8,true)]);return 0;},
  picture:(hwnd,id)=>hwnd===5&&id===6000?picture:null,size:()=>({width:504,height:305})});
 draw(11,5,9,6000,0,0);draw(12,6,9,0x405,1,2);
 assert.deepEqual(calls,[['draw',77,5,9,6000,0,0],['size',500,100],['free',77],['draw',12,6,9,0x405,1,2]]);
 // Transparency shows the face the dialog is drawn with (#d4d0c8), as BGR.
 picture.rgba.fill(0);createIntroPictureDraw(world,{draw:()=>0,picture:()=>picture,size:()=>({width:504,height:305})})(11,5,9,6000);assert.deepEqual([...memory.subarray(40,43)],[0xc8,0xd0,0xd4]);assert.equal(INTRO_PICTURE_FACE,0x00c8d0d4);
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
test('intro.previous independently hides or disables Previous without changing forward navigation',()=>{
 const push=(id,title,style)=>Object.freeze({id,className:{ordinal:128},style,title}),next=push(10001,'Next',0x50010001),previous=push(10000,'Previous',0x50010000),done=push(10002,'Done',0x50010000);
 const template=Object.freeze({controls:Object.freeze([next,previous,done])}),policy=config=>createUiAvailability({hidden:[],disabled:[],...config});
 assert.equal(introPageLayout(template,policy({})),null);
 for(const [config,style] of [[{hidden:['intro.previous']},0x48010000],[{disabled:['intro.previous']},0x58010000],[{hidden:['intro.previous'],disabled:['intro.previous']},0x48010000]]){
  const changed=introPageLayout(template,policy(config));assert.equal(changed.controls[1].style,style);assert.equal(changed.controls[0],next);assert.equal(changed.controls[2],done);
 }
 for(const key of ['hidden','disabled']){
  const changed=introPageLayout(template,policy({[key]:['intro']}));
  assert.equal(changed.controls[1].style,key==='hidden'?0x48010000:0x58010000);
 }
 assert.deepEqual(introPageLayout(template,policy({hidden:['intro.next','intro.previous']})).controls.map(c=>c.style),[0x48010000,0x48010000,0x50010001]);
 assert.equal(previous.style,0x50010000);
 assert.equal(introPageLayout({controls:[push(1,'OK',0x50010001)]},policy({hidden:['intro.previous']})),null);
});

test('hidden intro navigation leaves Play, Files and Discord centered in the welcome row',()=>{
 const doc={createElement:tag=>({tag,style:{},dataset:{},children:[],appendChild(child){this.children.push(child);return child;},addEventListener(){}})};
 const controls=[10001,10000,10002,9,2000].map((id,index)=>({id,className:{ordinal:128},style:id===10001?0x50010001:0x50010000,x:36+index*90}));
 const template=introPageLayout({controls},createUiAvailability({hidden:['intro.next','intro.previous','intro.how_to_order'],disabled:[]}));
 const nodes=new Map(template.controls.map(control=>[control.id,{style:{left:`${control.x}px`,top:'374px',width:'75px',height:'23px',display:control.style&0x10000000?'':'none'}}]));
 const panel=createIntroWelcomeExtension(doc,{files:{hidden:false,allowed:()=>true,open(){}}});panel.mount({width:708,control:id=>nodes.get(id)??null});
 assert.deepEqual([nodes.get(10001).style.display,nodes.get(10000).style.display],['none','none']);
 assert.deepEqual([nodes.get(10002),...panel.children].map(node=>node.style.left),['227px','317px','407px']);
 assert.equal(template.controls.find(control=>control.id===10002).style&15,1,'Play stays the default button');
});

test('no Intro page has a Help button; Done reads Play',()=>{
 const push=(id,title,style)=>({id,className:{ordinal:128},style,title}),help=push(9,'Help',0x50010000),done=push(10002,'Exit',0x50010000),ok=push(1,'OK',0x50010001),text={id:65535,className:{ordinal:130},style:0x50020000,title:'A'};
 const policy=createUiAvailability({hidden:[],disabled:[]}),welcome=Object.freeze({title:'Welcome to Petz 5',controls:Object.freeze([done,help,text])}),order=Object.freeze({title:'How To Order',controls:Object.freeze([ok,help,text])});
 for(const template of [welcome,order]){
  // Without any key, every page still changes: Help is created without WS_VISIBLE and with WS_DISABLED.
  const shown=introPageLayout(template,policy);assert.deepEqual(shown.controls.map(c=>c.style),template.controls.map(c=>c===help?0x48010000:c.style));
  assert.deepEqual(introHelpLayout(template).controls,shown.controls);assert.equal(help.style,0x50010000);
 }
 assert.equal(introHelpLayout({controls:[done,text]}),null);assert.equal(introPageLayout({controls:[done,text]},policy),null);
 // The Welcome page's own logo: its picture control two thirds as large (one constant), top kept, centre kept.
 const logo={id:6000,className:{ordinal:130},style:0x4002000b,title:'2060',x:31,y:16,width:275,height:127},page=Object.freeze({title:'W',width:338,height:252,controls:Object.freeze([logo,{...done,x:84,y:236,width:50,height:14},{...help,x:144,y:236,width:50,height:14}])});
 assert.equal(INTRO_WELCOME_LOGO_SCALE,2/3);
 const shift=INTRO_WELCOME_EXTRA_WIDTH/2,grown=introPageLayout(page,policy,{id:2006,page:{pictures:[null]}}),small=grown.controls[0];
 assert.deepEqual([small.x,small.y,small.width,small.height],[77+shift,16,183,85]);assert.equal(small.x+small.width/2,logo.x+logo.width/2+shift);
 // ...on a page wider and taller by two constants (about 200 and 180 pixels): everything moves right by half the extra
 // width, so the logo stays centred, and the buttons move down by the extra height.
 assert.deepEqual([INTRO_WELCOME_EXTRA_WIDTH,INTRO_WELCOME_EXTRA_HEIGHT,grown.width,grown.height],[134,111,338+134,252+111]);
 assert.deepEqual(grown.controls.slice(1).map(c=>[c.x,c.y,c.width,c.height]),[[84+shift,236+111,50,14],[144+shift,236+111,50,14]]);
 assert.deepEqual(introLogoLayout(page,1),null);assert.equal(introWelcomeSizeLayout(page,0,0),null);assert.deepEqual([logo.height,page.width],[127,338],'the template itself is not changed');
 // Without its own logo the Welcome page still grows (its picture control moves and keeps its size); the other pages keep their template.
 for(const options of [{id:2006,page:{pictures:[]}},{id:2006,page:null}]){const c=introPageLayout(page,policy,options).controls[0];assert.deepEqual([c.x,c.y,c.width,c.height],[31+shift,16,275,127],JSON.stringify(options));}
 for(const options of [{id:2007,page:{pictures:[null]}},{}])assert.equal(introPageLayout(page,policy,options).controls[0],logo,JSON.stringify(options));
 // Play: the label shown for the Intro dialogs' control 10002, before and during WM_INITDIALOG (the page sets Done or Exit there).
 const entry={address:0x419240},asked=[],labels=introPageLabels(query=>{asked.push(query);return 'other';},{entry});
 const query=(part,more={})=>({module:7,resourceType:5,id:2006,entry,part,controlId:10002,controlClass:128,controlStyle:0x50010000,original:'Exit',...more});
 assert.equal(labels(query('control')),'Play');assert.equal(labels(query('initializedControl',{nativeText:'Done'})),'Play');assert.equal(labels(query('initializedControl',{id:2007,nativeText:'Exit'})),'Play');
 assert.equal(asked.length,0);
 for(const other of [query('control',{entry:{address:1}}),query('control',{controlId:10001}),query('title'),query('control',{controlClass:130})])assert.equal(labels(other),'other');
 assert.equal(asked.length,4,'every other label is the other labels\'');
 assert.equal(JSON.parse(content('ui-en.json'))['intro.play'],'Play');
});
test('live changelog: newest dates first, invalid or duplicate dates rejected, no version headings',async()=>{
 const entry=(date,more={})=>({date,summary:' S '+date+' ',changes:[{type:'add',message:'One'},{type:'fix',message:'  Two  '},{type:'tweak',message:''}],...more}),text=value=>JSON.stringify(value);
 const said=[],kept=parseIntroChangelog(text({entries:[entry('2026-11-14'),entry('2026-11-16'),entry('2026-11-15')]}),(...a)=>said.push(a[0]));
 assert.deepEqual(kept.map(e=>e.date),['2026-11-16','2026-11-15','2026-11-14']);
 assert.deepEqual(kept[0],{date:'2026-11-16',changes:[{type:'add',message:'One'},{type:'fix',message:'Two'}]});assert.deepEqual(said,[]);
 assert.equal(introDateLine({date:'2026-11-16',summary:'Welcome page fixes.'}),'2026-11-16'); //a day has no summary since 2026-11-21: an old one is not shown
 assert.equal(introDateLine({date:'2026-11-15',summary:''}),'2026-11-15');
 const bad=['1.1.0','2026-2-01','2026-02-30','0000-01-01','2026-13-01','',7,null],warned=[];
 const left=parseIntroChangelog(text({entries:[...bad.map(date=>entry(date)),entry('2026-11-16',{summary:3}),entry('2026-11-16',{changes:'x'}),entry('2026-11-16',{changes:[1]}),null,entry('2026-11-16'),entry('2026-11-16')]}),(...a)=>warned.push(a[0]));
 assert.deepEqual(left.map(e=>e.date),['2026-11-16']);assert.equal(warned.length,bad.length+5);
 assert.ok(warned.every(w=>w.includes('unique date (YYYY-MM-DD)')),warned);
 for(const broken of ['','{','[]',text({}),text({entries:{}})])assert.throws(()=>parseIntroChangelog(broken),broken);
 assert.deepEqual(parseIntroChangelog(text({entries:[]})),[]);
 const shipped=JSON.parse(content(INTRO_CHANGELOG_FILE)).entries,parsed=parseIntroChangelog(content(INTRO_CHANGELOG_FILE),reason=>assert.fail(reason));
 assert.ok(shipped.length>=1);assert.equal(parsed.length,shipped.length);
 shipped.forEach((entry,i)=>{assert.match(entry.date,/^\d{4}-\d{2}-\d{2}$/);assert.equal(entry.version,undefined);if(i)assert.ok(shipped[i-1].date>entry.date);assert.equal(parsed[i].date,entry.date);});
 // An edit is visible on reload; an unavailable endpoint gives no fabricated history.
 const answers=[{ok:false,status:404},{ok:false,status:500},{ok:true,status:200,text:async()=>'not json'},{ok:true,status:200,text:async()=>text({entries:{}})},null];
 for(const answer of answers){const seen=[],warnings=[];const got=await loadIntroChangelog(async(url,options)=>{seen.push([url,options.cache]);if(!answer)throw TypeError('offline');return answer;},(...a)=>warnings.push(a[0]));
  assert.equal(got,null);assert.deepEqual(seen,[['/content/changelog.json','no-store']]);assert.deepEqual(warnings,['changelog.json: cannot read it, so the Welcome page shows no changelog.']);}
 const loadWarnings=[];assert.deepEqual(await loadIntroChangelog(async()=>({ok:true,status:200,text:async()=>text({entries:[entry('2026-11-16'),entry('3')]})}),(...a)=>loadWarnings.push(a[0])),[kept[0]]);assert.equal(loadWarnings.length,1);
});

test('changelog lines are typed and shown after their mark, as on Discord; a plain string (the old form) is a tweak; a bad line leaves its entry out',()=>{
 assert.deepEqual(INTRO_CHANGE_TYPES,['add','fix','tweak','remove']);
 assert.deepEqual(INTRO_CHANGE_MARKS,{add:'\u{1F195}',fix:'\u{1F41B}',tweak:'⚒️',remove:'❌'});
 const text=entries=>JSON.stringify({entries}),said=[],bad=(date,change)=>({date,summary:'S',changes:[{type:'fix',message:'Fine.'},change]});
 const kept=parseIntroChangelog(text([{date:'2026-11-15',summary:'S',changes:[{type:'remove',message:' Gone. '},' Old form. ',{type:'tweak',message:'Changed.'},{type:'add',message:' '}]},
  bad('2026-11-14',{type:'feature',message:'x'}),bad('2026-11-13',{type:'fix'}),bad('2026-11-12',{type:'fix',message:3}),bad('2026-11-11',null),bad('2026-11-10',['fix','x'])]),(...a)=>said.push(a[0]));
 assert.deepEqual(kept,[{date:'2026-11-15',changes:[{type:'remove',message:'Gone.'},{type:'tweak',message:'Old form.'},{type:'tweak',message:'Changed.'}]}]);
 assert.equal(said.length,5);assert.ok(said.every(w=>w.includes('unique date (YYYY-MM-DD)')));
 // Every shipped line is typed and contains player-facing text.
 for(const entry of JSON.parse(content(INTRO_CHANGELOG_FILE)).entries)for(const change of entry.changes)assert.ok(INTRO_CHANGE_TYPES.includes(change?.type)&&typeof change.message==='string'&&change.message.trim(),`${entry.date}: ${JSON.stringify(change)}`);
 // On the page: each line's mark in a column of its own, so a wrapped line goes on under the words; its type in data-intro-change-type.
 const element=tag=>({tag,style:{},dataset:{},children:[],listeners:{},appendChild(child){this.children.push(child);return child;},addEventListener(type,fn){this.listeners[type]=fn;}});
 const panel=createIntroWelcomeExtension({createElement:element},{page:{paragraphs:[],pictures:[],changelog:kept}});panel.parentElement={querySelector:()=>({style:{width:'708px'}})};
 panel.mount({control:id=>id===9?{style:{left:'306px',top:'374px',width:'75px',height:'23px'}}:null});
 const [version,...rows]=panel.children.find(c=>c.dataset.introChangelog).children[0].children;
 assert.equal(version.textContent,'2026-11-15');
 assert.deepEqual(rows.map(r=>[r.dataset.introChange,r.dataset.introChangeType,r.children.map(c=>c.textContent)]),[['true','remove',['❌ ','Gone.']],['true','tweak',['⚒️ ','Old form.']],['true','tweak',['⚒️ ','Changed.']]]);
 for(const r of rows){assert.deepEqual([r.style.paddingLeft,r.style.textIndent,r.style.whiteSpace],['1.5em','-1.5em','pre-wrap']);assert.deepEqual([r.children[0].tag,r.children[0].style.display,r.children[0].style.width,r.children[0].style.textIndent,r.children[1].tag],['span','inline-block','1.5em','0','span']);}
});
test('the Welcome page\'s own texts never come back: blank with no paragraph, and with its file missing',async()=>{
 const load=files=>loadIntroPages(async url=>{const body=files[url]??null;return body===null?{ok:false,status:404}:{ok:true,status:200,text:async()=>body,blob:async()=>body};},async()=>null,()=>{});
 const only=await load({'/content/intro-page-1.md':'---\ntitle: Welcome to Petz Reframed\n---\n'});
 assert.deepEqual(only[2006],{title:'Welcome to Petz Reframed',texts:[],paragraphs:[],pictures:[],changelog:null});
 const missing=await load({});assert.deepEqual(Object.keys(missing),['2006']);assert.deepEqual(missing[2006],{title:null,texts:[],paragraphs:[],pictures:[],changelog:null});
 // The shipped Welcome page has its title and logo only: its dated history comes from the changelog.
 assert.deepEqual(parseIntroPage(content(introPageFile(1))),{title:'Welcome to Petz Reframed',texts:null,images:['images/petz5-reframed-logo.jxl']});
});
test('the Welcome page: Files and then Discord in the button row after Play, the whole history in a scrolling box above it',()=>{
 const element=tag=>({tag,style:{},dataset:{},children:[],listeners:{},appendChild(child){this.children.push(child);return child;},addEventListener(type,fn){this.listeners[type]=fn;}}),doc={createElement:element};
 const at=(left,display='')=>({style:{left,top:'374px',width:'75px',height:'23px',display}});
 const controls=({next=false,order=false}={})=>({10001:at('36px',next?'':'none'),10000:at('126px'),10002:at('216px'),9:at('306px','none'),2000:at('396px',order?'':'none'),6000:{style:{left:'116px',top:'26px',width:'275px',height:'138px'}}});
 const entries=n=>Array.from({length:n},(_,i)=>({date:new Date(Date.UTC(2026,10,16-i)).toISOString().slice(0,10),summary:'Summary '+(n-i),changes:[{type:'add',message:'Change a of '+(n-i)},{type:'fix',message:'Change b of '+(n-i)}]}));
 const opened=[],files=allowed=>({open:()=>opened.push('open'),hidden:false,allowed:()=>allowed}),mount=(panel,set,client=708)=>{panel.parentElement={querySelector:s=>s==='canvas'?{style:{width:`${client}px`}}:null};panel.mount({control:id=>set[id]??null});return panel;};
 const shown=row=>row.dataset.introChange?row.children.map(c=>c.textContent).join(''):row.textContent;
 // The production deployment's keys (Next and How to Order hidden): Previous, Play, Files, Discord side by side, centred in the
 // (grown) client, 708 pixels wide here, as far apart as the template's Help and How to Order (15 pixels).
 const page={paragraphs:['Hello'],pictures:[null],changelog:entries(2)},live=controls(),panel=createIntroWelcomeExtension(doc,{page,files:files(true)});
 assert.equal(panel.dataset.nativeDialogClient,'true','shares the dialog client');assert.equal(panel.style.pointerEvents,'none');assert.deepEqual(panel.focusable(),[]);assert.equal(panel.dataset.introLogoScale,String(INTRO_WELCOME_LOGO_SCALE));
 mount(panel,live);const [button,link,notes]=panel.children;
 assert.equal(link.tag,'a');assert.equal(link.href,INTRO_DISCORD_URL);assert.equal(INTRO_DISCORD_URL,'https://discord.gg/6YS8SAqZsV');assert.equal(link.target,'_blank');assert.equal(link.rel,'noopener noreferrer');
 assert.equal(link.textContent,'Discord');assert.equal(JSON.parse(content('ui-en.json'))['action.discord'],'Discord');assert.equal(link.className,'nd-push');assert.equal(link.dataset.introDiscord,'true');
 assert.deepEqual([link.style.left,link.style.top,link.style.width,link.style.height,link.style.pointerEvents],['452px','374px','75px','23px','auto'],'last in the row, the size of the others');
 assert.equal(button.tag,'button');assert.equal(button.type,'button');assert.equal(button.className,'nd-push');assert.equal(button.textContent,'Files');assert.equal(JSON.parse(content('ui-en.json'))['intro.files'],'Files');assert.equal(button.disabled,false);
 assert.deepEqual([button.style.left,button.style.top,button.style.width,button.style.height],['362px','374px','75px','23px'],'after Play, Help\'s size');
 assert.deepEqual([live[10000].style.left,live[10002].style.left],['182px','272px'],'the shown buttons move into the centred row');
 button.listeners.click();assert.deepEqual(opened,['open'],'Files opens Local Files through the page');
 assert.deepEqual(panel.focusable(),[notes,button,link],'the box, Files and Discord join the keyboard cycle');
 // The box: from below the (smaller) logo to above the buttons, across the row; the dialog's classic scroll bar, always shown; it takes the focus.
 assert.equal(notes.dataset.introChangelog,'true');assert.equal(notes.className,'nd-scroll');assert.equal(notes.tabIndex,0);assert.deepEqual([notes.style.overflowY,notes.style.overflowX,notes.style.touchAction],['scroll','hidden','pan-y']);
 assert.deepEqual([notes.style.left,notes.style.top,notes.style.width,notes.style.height],['16px','172px','676px','194px'],'16 pixels in from each side of the client, 8 below the logo and 8 above the row');
 const [paragraph,...groups]=notes.children;assert.equal(paragraph.textContent,'Hello');assert.deepEqual(groups.map(g=>g.dataset.introEntry),['2026-11-16','2026-11-15']);
 assert.deepEqual(groups.map(g=>g.children.map(shown)),[['2026-11-16','\u{1F195} Change a of 2','\u{1F41B} Change b of 2'],['2026-11-15','\u{1F195} Change a of 1','\u{1F41B} Change b of 1']]);
 assert.deepEqual([groups[0].style.marginTop,groups[1].style.marginTop],[undefined,'8px'],'space between entries');assert.equal(groups[0].children[0].dataset.introDate,'true');assert.equal(groups[0].children[1].dataset.introChange,'true');
 // A long history (the fixture's 40 entries): every entry in the box, which keeps its size and scrolls.
 const long=mount(createIntroWelcomeExtension(doc,{page:{paragraphs:[],pictures:[null],changelog:entries(40)},files:files(true)}),controls()).children[2];
 assert.equal(long.children.length,40);assert.deepEqual([long.children[0].dataset.introEntry,long.children[39].dataset.introEntry],['2026-11-16','2026-10-08']);assert.deepEqual([long.style.height,long.style.overflowY],['194px','scroll']);
 // The default keys (Next and How to Order shown): the row's six buttons, centred, evenly apart; in a client too narrow
 // for the template's gap (the template's own 507 pixels) the gap shrinks, nothing overlapping.
 const all=controls({next:true,order:true}),wide=mount(createIntroWelcomeExtension(doc,{page,files:files(true)}),all),[b2,l2]=wide.children;
 const lefts=[all[10001],all[10000],all[10002],b2,l2,all[2000]].map(n=>parseFloat(n.style.left));
 assert.deepEqual(lefts,[92,182,272,362,452,542]);
 const tight=controls({next:true,order:true}),narrow=mount(createIntroWelcomeExtension(doc,{page,files:files(true)}),tight,507).children,near=[tight[10001],tight[10000],tight[10002],narrow[0],narrow[1],tight[2000]].map(n=>parseFloat(n.style.left));
 assert.ok(near.every((x,i)=>!i||x-near[i-1]>=75+2)&&near[0]>=0&&near[5]+75<=507,near.join());
 // A deployment that disables Local Files greys Files (and a click opens nothing); one that hides it leaves Files out.
 opened.length=0;const grey=mount(createIntroWelcomeExtension(doc,{page,files:files(false)}),controls()).children[0];assert.equal(grey.disabled,true);grey.listeners.click();assert.deepEqual(opened,[]);
 const hidden=mount(createIntroWelcomeExtension(doc,{page,files:{...files(true),hidden:true}}),controls());assert.equal(hidden.children.filter(c=>c.dataset.introFiles).length,0);assert.equal(hidden.children[0].style.left,'407px','without Files: Previous, Play and Discord, centred');
 assert.equal(mount(createIntroWelcomeExtension(doc,{page}),controls()).children.filter(c=>c.dataset.introFiles).length,0,'no way to open Local Files: no Files button');
 // Files' access: the deployment's keys of File > Local Files...
 const policy=createUiAvailability({hidden:[],disabled:['menu.file.local_files']}),keys=['menu.file','menu.file.local_files','command.61403'];
 const access=introFilesAccess({availability:policy,keys,open:()=>{}});assert.deepEqual([access.hidden,access.allowed()],[false,false]);
 assert.equal(introFilesAccess({availability:createUiAvailability({hidden:['command.61403'],disabled:[]}),keys,open:()=>{}}).hidden,true);assert.equal(introFilesAccess({availability:policy,keys,open:null}),null);
 // Without a changelog or paragraphs: no box. Without Help's place: nothing.
 const empty=mount(createIntroWelcomeExtension(doc,{files:files(true)}),controls());assert.deepEqual(empty.children.map(c=>c.tag),['button','a']);assert.equal(empty.dataset.introLogoScale,'1');
 const without=createIntroWelcomeExtension(doc,{page});without.mount({control:()=>null});assert.deepEqual(without.children,[]);assert.deepEqual(without.focusable(),[]);
 // The Run overlay does not carry the link.
 assert.equal(/discord/i.test(readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8')),false);
});
test('the Welcome page: a Games button after Discord only in a deployment with the game chooser on',()=>{
 const element=tag=>({tag,style:{},dataset:{},children:[],listeners:{},appendChild(child){this.children.push(child);return child;},addEventListener(type,fn){this.listeners[type]=fn;}}),doc={createElement:element};
 const at=(left,display='')=>({style:{left,top:'374px',width:'75px',height:'23px',display}});
 const controls=({next=false,order=false}={})=>({10001:at('36px',next?'':'none'),10000:at('126px'),10002:at('216px'),9:at('306px','none'),2000:at('396px',order?'':'none'),6000:{style:{left:'116px',top:'26px',width:'275px',height:'138px'}}});
 const files={open(){},hidden:false,allowed:()=>true},page={paragraphs:['Hello'],pictures:[null],changelog:[]},mount=(panel,set)=>{panel.parentElement={querySelector:s=>s==='canvas'?{style:{width:'708px'}}:null};panel.mount({control:id=>set[id]??null});return panel;};
 const shape=panel=>panel.children.map(c=>[c.tag,c.className,c.textContent,{...c.dataset},{...c.style},c.href,c.target,c.rel]);
 // The setting reaches the page as one key of /api/runtime-config; anything but true is "off".
 assert.equal(INTRO_GAMES_URL,'/games/');assert.equal(introGamesAddress({gameChooser:true}),'/games/');
 for(const config of [{},{gameChooser:false},{gameChooser:'true'},{gameChooser:1},null,undefined])assert.equal(introGamesAddress(config),null);
 // Off: the page is what it is without the option at all, element for element, and its own buttons are where they were.
 const plainSet=controls(),offSet=controls(),plain=mount(createIntroWelcomeExtension(doc,{page,files}),plainSet),off=mount(createIntroWelcomeExtension(doc,{page,files,games:introGamesAddress({})}),offSet);
 assert.deepEqual(shape(off),shape(plain));assert.deepEqual(offSet,plainSet);assert.deepEqual(off.children.map(c=>c.tag),['button','a','div']);
 assert.equal(off.children.filter(c=>c.dataset.introGames).length,0);assert.equal(off.focusable().length,3);
 // On, with the same keys: Previous, Play, Files, Discord, Games in one centred row, 15 pixels apart.
 const set=controls(),on=mount(createIntroWelcomeExtension(doc,{page,files,games:introGamesAddress({gameChooser:true})}),set),[button,link,games,notes]=on.children;
 assert.equal(games.tag,'a');assert.equal(games.href,'/games/');assert.equal(games.target,undefined,'opens in this tab');assert.equal(games.className,'nd-push');assert.equal(games.dataset.introGames,'true');
 assert.equal(games.textContent,'Games');assert.equal(JSON.parse(content('ui-en.json'))['intro.games'],'Games');
 assert.deepEqual([set[10000],set[10002],button,link,games].map(n=>n.style.left),['137px','227px','317px','407px','497px']);
 assert.deepEqual([games.style.top,games.style.width,games.style.height,games.style.pointerEvents],['374px','75px','23px','auto'],'the size of the others');
 assert.deepEqual(on.focusable(),[notes,button,link,games],'Games joins the keyboard cycle after Discord');
 // The default keys: seven buttons share the row, How to Order last.
 const all=controls({next:true,order:true}),wide=mount(createIntroWelcomeExtension(doc,{page,files,games:'/games/'}),all),[b2,l2,g2]=wide.children;
 assert.deepEqual([all[10001],all[10000],all[10002],b2,l2,g2,all[2000]].map(n=>parseFloat(n.style.left)),[47,137,227,317,407,497,587]);
 // Without Files: Discord then Games.
 assert.deepEqual(mount(createIntroWelcomeExtension(doc,{page,games:'/games/'}),controls()).children.map(c=>c.textContent).slice(0,2),['Discord','Games']);
});
