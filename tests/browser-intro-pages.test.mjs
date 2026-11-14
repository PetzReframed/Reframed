import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INTRO_PAGES,introPageFile,parseIntroPage,loadIntroPages,decodeIntroPicture,introPictureDib,INTRO_PICTURE_FACE,createIntroPictureDraw,introHowToOrderLayout,introNextLayout,introPageLayout,createIntroDiscordExtension,INTRO_DISCORD_URL} from '../web/browser-intro-pages.js';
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
test('an image may be a JPEG XL file: decoded by the picture module, bare or in the container; a damaged or oversized one keeps the original picture',async()=>{
 const {loadBrowserPictureJxl,browserPictureJxlPack,browserPictureJxlPixels,browserPictureJxlFile}=await import('../web/browser-picture-jxl.js');await loadBrowserPictureJxl({encoder:true});
 // A 24-bit BMP made here, its codestream from the project's own encoder, and the same stream in the container format.
 const bmp=(width,height)=>{const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=x*9&255;b[o+1]=y*20&255;b[o+2]=200;}return b;};
 const bare=browserPictureJxlPack(bmp(24,10)).jxl,box=(type,body)=>{const out=new Uint8Array(8+body.length);new DataView(out.buffer).setUint32(0,out.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(body,8);return out;};
 const boxed=Uint8Array.from([0,0,0,12,0x4a,0x58,0x4c,0x20,13,10,0x87,10,...box('ftyp',Uint8Array.from([...'jxl ',0,0,0,0,...'jxl '].map(x=>typeof x==='string'?x.charCodeAt(0):x))),...box('jxlc',bare)]);
 const cut=bare.slice(0,bare.length>>1),wide=browserPictureJxlPack(bmp(4097,1),{trusted:true}).jxl,logo=new Uint8Array(readFileSync(new URL('../web/content/images/petz5-reframed-logo.jxl',import.meta.url)));
 assert.ok(browserPictureJxlFile(bare)&&browserPictureJxlFile(boxed)&&browserPictureJxlFile(logo)&&!browserPictureJxlFile(bmp(4,4)));
 const files={'/content/intro-page-1.md':'A\n![a](images/bare.jxl)\n![b](images/boxed.JXL)\n![c](images/cut.jxl)\n![d](images/wide.jxl)\n![e](images/logo.jxl)\n![f](images/text.jxl)','/content/intro-page-2.md':null,'/content/intro-page-3.md':null,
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
 const {loadBrowserPictureJxl,browserPictureJxlPack}=await import('../web/browser-picture-jxl.js');await loadBrowserPictureJxl({encoder:true});
 const bmp=(width,height)=>{const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);for(let y=0;y<height;y++)for(let x=0;x<width;x++)b[54+y*stride+x*3+2]=x*9&255;return b;};
 const files={'/content/intro-page-1.md':'![a](images/a.jxl)','/content/intro-page-2.md':'B\n![b](images/b.png)\n![c](images/c.jxl)','/content/intro-page-3.md':null,
  '/content/images/a.jxl':browserPictureJxlPack(bmp(24,10)).jxl,'/content/images/b.png':'PNG','/content/images/c.jxl':Uint8Array.of(0xff,0x0a,1,2,3)},seen=[],warnings=[],later=[];
 const fetch=async url=>{seen.push(url);const body=files[url];return body===null?{ok:false,status:404}:{ok:true,status:200,text:async()=>body,blob:async()=>new Blob([body])};};
 const decode=async(blob,src)=>src.endsWith('.png')?{width:1,height:1,rgba:new Uint8ClampedArray(4)}:decodeIntroPicture(blob,src);
 const pages=await loadIntroPages(fetch,decode,(...a)=>warnings.push(a[0]),{later:work=>later.push(work)});
 assert.deepEqual(Object.keys(pages).sort(),['2006','2007'],'a page with only a JPEG XL picture is kept');assert.deepEqual(pages[2006],{title:null,texts:null,pictures:[null]});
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
