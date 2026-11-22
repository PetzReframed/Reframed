// Postcards (web/shared/browser-postcards.js): the port-side composer that does what Petz 5's Postcards dialog 225
// (procedure 417010) does, and Oddballz's Photo window using it with the pictures both games share (the camera picture
// and the postcards, items of the bundle: web/oddballz/photo-page.js oddballzPhotoPictures). No asset is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BROWSER_POSTCARD,BROWSER_POSTCARD_DIALOG,BROWSER_POSTCARD_ACCEPT,browserPostcardPicture,browserPostcardChosen,createBrowserPostcard,bindBrowserPostcardWindow} from '../../web/shared/browser-postcards.js';
import {browserPictureRgbaBmp} from '../../web/shared/browser-picture-png.js';
import {encodePhotoRgbPng} from '../../web/shared/browser-photo-encoding.js';
import {bindOddballzPhotoPreview,oddballzPhotoPictures} from '../../web/oddballz/photo-page.js';

const W=432,H=306;
// A picture whose pixel (x, y) has the colour colour(x, y), and the same as a 24-bit BMP file.
const picture=(width,height,colour)=>{const rgb=new Uint8Array(width*height*3);for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgb.set(colour(x,y),(y*width+x)*3);return{width,height,rgb};};
const bmp=({width,height,rgb})=>browserPictureRgbaBmp(width,height,Uint8Array.from({length:width*height*4},(_,i)=>i%4===3?255:rgb[(i>>2)*3+i%4]));
const at=(card,x,y)=>[...card.rgb.subarray((y*card.width+x)*3,(y*card.width+x)*3+3)];
const solid=(width,height,r,g,b)=>picture(width,height,()=>[r,g,b]);
// A page element: a canvas remembers what was last put on it.
function element(more={}){
 const listeners={},node={listeners,open:false,disabled:false,title:'',value:'chosen',focused:0,shown:null,
  addEventListener(type,fn){listeners[type]=fn;},click(){return listeners.click?.({});},focus(){node.focused++;},
  show(){node.open=true;},close(){node.open=false;},attributes:{},setAttribute(name,value){node.attributes[name]=String(value);},
  getContext:()=>({createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData(image){node.shown=image;}}),...more};
 return node;
}
const shows=(node,expected)=>{assert.deepEqual([node.width,node.height],[expected.width,expected.height]);for(let i=0;i<expected.rgb.length/3;i++)assert.deepEqual([...node.shown.data.subarray(i*4,i*4+4)],[...expected.rgb.subarray(i*3,i*3+3),255],'pixel '+i);};

test('a postcard is 432 by 306: black, the background centred, the photo centred over it and moved by 4 pixels within Petz 5\'s limits',()=>{
 assert.deepEqual(BROWSER_POSTCARD,{width:432,height:306,step:4,reachX:212,reachY:149});
 const photo=picture(2,2,(x,y)=>[200+x,100+y,7]),card=createBrowserPostcard(photo);
 let made=card.compose();assert.deepEqual([made.width,made.height,made.rgb.length],[W,H,W*H*3]);
 // Centred: 215 from the left; 43a4a0 measures 152 rows from the bottom, so the photo's top row is row 152.
 assert.deepEqual([at(made,215,152),at(made,216,153),at(made,214,152),at(made,217,153),at(made,215,151)],[[200,100,7],[201,101,7],[0,0,0],[0,0,0],[0,0,0]]);
 assert.equal(made.rgb.reduce((n,v)=>n+(v!==0),0),2*2*3,'nothing but the photo is drawn on the black postcard');
 // Right and Up: 4 pixels each (Up is towards the top row).
 card.move(1,0);card.move(0,1);assert.deepEqual([card.x,card.y],[4,4]);made=card.compose();
 assert.deepEqual([at(made,219,148),at(made,215,152)],[[200,100,7],[0,0,0]]);
 card.move(-1,0);card.move(0,-1);card.move(-1,0);card.move(0,-1);assert.deepEqual([card.x,card.y],[-4,-4]);assert.deepEqual(at(card.compose(),211,156),[200,100,7]);
 // Kept within 212 less half the width across and 149 less half the height up and down.
 for(let n=0;n<80;n++){card.move(1,0);card.move(0,1);}assert.deepEqual([card.x,card.y],[211,148]);
 for(let n=0;n<160;n++){card.move(-1,0);card.move(0,-1);}assert.deepEqual([card.x,card.y],[-211,-148]);
 made=card.compose();assert.deepEqual(at(made,215-211,152+148),[200,100,7]);
 // A background of odd size: the spare column is at the right and the spare row above (measured from the bottom).
 const behind=createBrowserPostcard(photo,solid(3,3,9,9,9)).compose();
 assert.deepEqual([at(behind,213,152),at(behind,214,152),at(behind,216,153),at(behind,216,154),at(behind,217,154),at(behind,214,151),at(behind,214,155)],[[0,0,0],[9,9,9],[201,101,7],[9,9,9],[0,0,0],[0,0,0],[0,0,0]]);
 // The background is whole behind the photo, and a full-size one covers the postcard.
 const full=createBrowserPostcard(photo,picture(W,H,(x,y)=>[x&255,y&255,3])).compose();
 assert.deepEqual([at(full,0,0),at(full,431,305),at(full,215,152)],[[0,0,3],[431&255,305&255,3],[200,100,7]]);
});

test('a photo over 432 by 306 makes no postcard; one as wide as the postcard is cut at the edge it is moved past, as in Petz 5',()=>{
 for(const [width,height] of [[433,10],[10,307]])assert.throws(()=>createBrowserPostcard(solid(width,height,1,2,3)),error=>error.reason==='large');
 // 432 wide: half is 216, so the limits cross (4 and -4) and any move leaves it 4 pixels to the left, its first 4 columns outside.
 const wide=picture(W,2,(x)=>[x&255,x>>8,5]),card=createBrowserPostcard(wide);
 assert.deepEqual([at(card.compose(),0,152),card.x],[[0,0,5],0]);
 card.move(1,0);assert.equal(card.x,-4);
 const made=card.compose();assert.deepEqual([at(made,0,152),at(made,427,152),at(made,428,152)],[[4,0,5],[431&255,1,5],[0,0,0]]);
});

test('Browse For Picture takes a BMP, a PNG or a JPEG XL file of at most 432 by 306 and refuses the rest as Petz 5\'s picker does',async()=>{
 assert.equal(BROWSER_POSTCARD_ACCEPT,'.bmp,.png,.jxl,image/bmp,image/png,image/jxl');
 const art=picture(5,3,(x,y)=>[x*40,y*60,200]),file=bmp(art),png=encodePhotoRgbPng(art);
 assert.deepEqual(browserPostcardPicture(file),art);
 assert.deepEqual(await browserPostcardChosen(file,'Card.BMP'),art);
 assert.deepEqual(await browserPostcardChosen(png,'card.png'),art,'a PNG is read by the shared PNG reader');
 // A JPEG XL file goes through the page's picture keeper (its codec worker); its alpha is put on white.
 const keeper={chosen:async bytes=>{assert.equal(bytes[0],0xff);return{width:1,height:1,rgba:Uint8Array.of(10,20,30,0)};}};
 assert.deepEqual(await browserPostcardChosen(Uint8Array.of(0xff,0x0a,1,2),'card.jxl',keeper),{width:1,height:1,rgb:Uint8Array.of(255,255,255)});
 const refused=async(bytes,name,reason,more)=>assert.rejects(browserPostcardChosen(bytes,name,more),error=>error.reason===reason,name+' '+reason);
 await refused(Uint8Array.from('not a picture',c=>c.charCodeAt(0)),'notes.png','unreadable');
 await refused(png,'photo.bmp','unreadable');await refused(file,'photo.png','unreadable');await refused(file,'photo','unreadable');
 await refused(png.subarray(0,png.length>>1),'cut.png','unreadable');
 await refused(file.subarray(0,40),'cut.bmp','unreadable');
 await refused(Uint8Array.of(0xff,0x0a,1,2),'anim.jxl','animated',{chosen:async()=>{throw Object.assign(Error('animated'),{reason:'animated'});}});
 await refused(Uint8Array.of(0xff,0x0a,1,2),'huge.jxl','dimensions',{chosen:async()=>{throw Object.assign(Error('large'),{reason:'dimensions'});}});
 await refused(Uint8Array.of(0xff,0x0a,1,2),'bad.jxl','unreadable',{chosen:async()=>{throw Object.assign(Error('bad'),{reason:'corrupt'});}});
 // Over 432 by 306: Petz 5's own refusal (string 0x20a3); exactly that size is taken.
 await refused(bmp(solid(433,2,1,1,1)),'wide.bmp','large');await refused(encodePhotoRgbPng(solid(2,307,1,1,1)),'tall.png','large');
 assert.equal((await browserPostcardChosen(bmp(solid(W,H,1,2,3)),'whole.bmp')).rgb.length,W*H*3);
 // An error that is not the file's (the codec could not run) is passed on as it is.
 await assert.rejects(browserPostcardChosen(Uint8Array.of(0xff,0x0a),'card.jxl',{chosen:async()=>{throw Error('no worker');}}),/no worker/);
});

function windowParts(){
 const choices=[0,1,2].map(()=>{const canvas=element(),button=element({querySelector:selector=>selector==='canvas'?canvas:null});button.canvas=canvas;return button;});
 const file=element({files:[],clicks:0});file.click=()=>{file.clicks++;};
 return{dialog:element(),picture:element(),previous:element(),next:element(),choices,card:element(),browse:element(),file,save:element(),cancel:element(),up:element(),right:element(),left:element(),down:element()};
}
const postcards=[1,2,3,4].map(n=>solid(W,H,n,n*10,n*20)),pictures={window:solid(42,42,5,6,7),postcards};

test('the Postcards window: three choices of four with < and >, a choice or a browsed file as the background, the arrows, Save and Cancel',async()=>{
 const elements=windowParts(),kept=[],told=[];let answer=true,closings=0;
 const open=bindBrowserPostcardWindow({elements,pictures,save:async card=>{kept.push(card);return answer;},refused:reason=>told.push(reason),closed:()=>closings++,named:index=>'Postcard '+(index+1)});
 const names=()=>elements.choices.map(choice=>choice.attributes['aria-label']);
 const photo=solid(1,1,250,128,64),expected=(background,dx=0,dy=0)=>{const card=createBrowserPostcard(photo,background);for(let n=0;n<Math.abs(dx);n++)card.move(Math.sign(dx),0);for(let n=0;n<Math.abs(dy);n++)card.move(0,Math.sign(dy));return card.compose();};
 // Before a window is open its controls do nothing.
 elements.choices[0].click();elements.up.click();await elements.save.click();assert.deepEqual([elements.card.shown,kept.length],[null,0]);
 assert.equal(open(solid(433,1,0,0,0)),false,'a photo too large for a postcard opens nothing');assert.equal(elements.dialog.open,false);
 assert.equal(open(photo),true);
 assert.deepEqual([elements.dialog.open,elements.save.focused],[true,1]);
 shows(elements.picture,pictures.window);shows(elements.card,expected(null));
 // The strip starts at 1: the first three postcards; > shows the last three, < the first three again; neither goes further.
 const strip=()=>elements.choices.map(choice=>choice.canvas.shown.data[0]);
 // A choice holds only a picture, so each is named, and its name follows the strip.
 assert.deepEqual(strip(),[1,2,3]);assert.deepEqual(names(),['Postcard 1','Postcard 2','Postcard 3']);elements.next.click();assert.deepEqual(strip(),[2,3,4]);assert.deepEqual(names(),['Postcard 2','Postcard 3','Postcard 4']);elements.next.click();assert.deepEqual(strip(),[2,3,4]);
 elements.previous.click();assert.deepEqual(strip(),[1,2,3]);elements.previous.click();assert.deepEqual(strip(),[1,2,3]);
 // A choice is the background at once; after > the same button is the next postcard.
 elements.choices[1].click();shows(elements.card,expected(postcards[1]));
 elements.next.click();elements.choices[2].click();shows(elements.card,expected(postcards[3]));
 // Up, Right, Down, Left: 4 pixels each.
 elements.up.click();elements.right.click();elements.right.click();shows(elements.card,expected(postcards[3],2,1));
 elements.down.click();elements.left.click();shows(elements.card,expected(postcards[3],1,0));
 // Browse For Picture opens the page's file field; a file that is taken is the background, a refused one says why and changes nothing.
 elements.browse.click();assert.equal(elements.file.clicks,1);
 const own=solid(4,4,90,91,92),give=async(name,bytes)=>{elements.file.files=[{name,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}];elements.file.value='chosen';await elements.file.listeners.change();};
 await give('own.bmp',bmp(own));shows(elements.card,expected(own,1,0));assert.deepEqual([told,elements.file.value],[[],'']);
 await give('wide.bmp',bmp(solid(433,1,1,1,1)));await give('notes.png',Uint8Array.of(1,2,3));
 assert.deepEqual(told,['large','unreadable']);shows(elements.card,expected(own,1,0));
 // Save hands the postcard over; an answer of false (it could not be kept) leaves the window open, any other closes it.
 answer=false;await elements.save.click();assert.deepEqual([elements.dialog.open,closings],[true,0]);
 answer=true;await elements.save.click();assert.deepEqual([elements.dialog.open,closings],[false,1]);
 assert.deepEqual(kept,[expected(own,1,0),expected(own,1,0)]);
 assert.deepEqual(encodePhotoRgbPng(kept[0]),encodePhotoRgbPng(kept[1]),'the same postcard is the same file');
 // The next postcard keeps the background (Petz 5 keeps the chosen picture) and starts centred, at the first strip.
 open(solid(2,2,1,1,1));assert.equal(elements.dialog.open,true);shows(elements.card,createBrowserPostcard(solid(2,2,1,1,1),own).compose());assert.deepEqual(strip(),[1,2,3]);
 // Cancel, and the window's close box or Escape (the dialog's cancel request), close it without keeping anything.
 // Each closing is told once (closed), so the game can show again what it hid; a second Cancel tells nothing more.
 elements.cancel.click();assert.deepEqual([elements.dialog.open,closings],[false,2]);elements.cancel.click();assert.equal(closings,2);
 open(photo);let prevented=false;elements.dialog.listeners.cancel({preventDefault(){prevented=true;}});assert.deepEqual([elements.dialog.open,prevented,kept.length,closings],[false,true,2,3]);
});

test('the Postcards layout is Petz 5\'s dialog 225: its controls\' places, and the postcard at the pixels its WM_INITDIALOG sets',()=>{
 const {places}=BROWSER_POSTCARD_DIALOG,x=n=>Math.round(n*6/4),y=n=>Math.round(n*13/8);
 assert.deepEqual([x(places.card[0]),y(places.card[1]),x(places.card[2]),y(places.card[3])],[15,150,W,H]);
 assert.deepEqual([places.previous,places.choice0,places.choice1,places.choice2,places.next],[[60,15,14,72],[79,15,93,72],[180,15,93,72],[279,15,93,72],[380,15,14,72]]);
 assert.deepEqual([places.picture,places.browse,places.save,places.cancel,places.up,places.right,places.left,places.down],[[13,15,38,33],[306,94,86,14],[306,122,86,14],[306,150,86,14],[334,175,26,14],[347,189,26,14],[321,189,26,14],[334,203,26,14]]);
 // Nothing stands on the postcard, and everything is inside the window.
 const cardRight=x(places.card[0]+places.card[2]);
 for(const name of ['browse','save','cancel','up','right','left','down'])assert.ok(x(places[name][0])>=cardRight,name);
 for(const [name,[left,top,width,height]] of Object.entries(places))assert.ok(left+width<=BROWSER_POSTCARD_DIALOG.width&&top+height<=BROWSER_POSTCARD_DIALOG.height,name);
});

// Oddballz's Photo window with the bundle's shared pictures.
const ITEMS=['photo/camera','photo/postcard-window','photo/postcards/1','photo/postcards/2','photo/postcards/3','photo/postcards/4'];
function oddballzPage({bundle,retail=true}={}){
 const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},alerts=[],saves=[];
 for(const id of ['odd-photo-dialog','odd-photo-preview','odd-photo-message','odd-photo-reshoot','odd-photo-camera','odd-photo-postcards','odd-postcard-dialog','odd-postcard-picture','odd-postcard-previous','odd-postcard-next','odd-postcard-card',
  'odd-postcard-browse','odd-postcard-save','odd-postcard-cancel','odd-postcard-up','odd-postcard-right','odd-postcard-left','odd-postcard-down','odd-postcard-file'])node(id);
 for(const n of [0,1,2]){const canvas=element();Object.assign(node('odd-postcard-choice-'+n),{querySelector:()=>canvas,canvas});}
 node('odd-photo-preview').parentNode={append(){}};Object.assign(node('odd-photo-postcards'),{disabled:true});
 const rgb=new Uint8Array(768);rgb.set([250,128,64],3);let refreshed=0;
 // The Shelf's picture, one pixel: what the camera frame falls back to without the shared pictures.
 const shelf={named:()=>({left:0,top:0,right:1,bottom:1,width:1,height:1,stride:4,pixels:Uint8Array.of(1,0,0,0)})};
 const world={retail,shell:{},crate:{out:[{}]},scene:{rgb,shelf,creatureProfiles:{toyOptions:new Map([[0x44,5]])},showCameraNotice:text=>alerts.push(text)}};
 const take=bindOddballzPhotoPreview({getElementById:id=>nodes.get(id)??null},new EventTarget(),world,key=>key,()=>refreshed++,{pictures:oddballzPhotoPictures(bundle),
  capture:()=>({width:1,height:1,pixels:Uint8Array.of(1)}),gallery:{save:async(bytes,{limit})=>{saves.push({bytes,limit});return{name:'oddz'+(saves.length-1)+'.jxl'};}}});
 return{node,take,alerts,saves,get refreshed(){return refreshed;}};
}
const settle=()=>new Promise(resolve=>setTimeout(resolve));

test('Oddballz\'s Photo window shows the shared camera picture and opens Postcards; Save keeps the postcard in the Picture Gallery as a photo',async()=>{
 const camera=picture(2,2,(x,y)=>[30+x,60+y,90]),asked=[],items=Object.fromEntries(ITEMS.map((name,i)=>[name,bmp(i===0?camera:i===1?pictures.window:postcards[i-2])]));
 const bundle={manifest:{files:Object.fromEntries(ITEMS.map(name=>[name,{}]))},file:async name=>{asked.push(name);return items[name];}};
 const f=oddballzPage({bundle}),button=f.node('odd-photo-postcards');
 // Nothing is read at the start: the pictures are asked for when the window first opens.
 assert.deepEqual([asked,button.disabled,button.title],[[],true,'oddballz.photo.postcards.why']);
 await f.take();await settle();
 assert.deepEqual(asked,ITEMS);shows(f.node('odd-photo-camera'),camera);
 assert.deepEqual([button.disabled,button.title,f.saves.length],[false,'',1],'Postcards can be used; the photo itself was kept');
 await f.node('odd-photo-reshoot').click();await settle();assert.deepEqual(asked,ITEMS,'read once');
 // Postcards opens the window for the photo shown: the photo's one pixel in the middle of a black postcard.
 // The Photo dialog is hidden meanwhile, as Petz 5 hides its own.
 button.click();const dialog=f.node('odd-postcard-dialog'),panel=f.node('odd-photo-dialog'),photo=solid(1,1,250,128,64);
 assert.deepEqual([dialog.open,panel.open],[true,false]);shows(f.node('odd-postcard-card'),createBrowserPostcard(photo).compose());shows(f.node('odd-postcard-picture'),pictures.window);
 f.node('odd-postcard-choice-0').click();f.node('odd-postcard-right').click();
 const card=createBrowserPostcard(photo,postcards[0]);card.move(1,0);shows(f.node('odd-postcard-card'),card.compose());
 // Save: the postcard is kept as the next photo, a 432 by 306 picture through the photo writer, and the window closes.
 const before=f.refreshed;await f.node('odd-postcard-save').click();
 assert.deepEqual([f.saves.length,f.saves[2].limit,dialog.open,f.refreshed],[3,5,false,before+1]);
 assert.deepEqual(f.saves[2].bytes,encodePhotoRgbPng(card.compose()));
 assert.deepEqual([...f.saves[2].bytes.subarray(16,24)],[0,0,1,176,0,0,1,50],'432 by 306');assert.deepEqual(f.alerts,[]);
 // The Photo dialog is back with the photo it had (nothing was taken again), the keyboard on Postcards. The same
 // after Cancel and after the close box or Escape (the dialog's cancel request).
 const preview=f.node('odd-photo-preview').shown;
 assert.deepEqual([panel.open,button.focused,f.saves.length],[true,1,3]);
 button.click();assert.deepEqual([dialog.open,panel.open],[true,false]);f.node('odd-postcard-cancel').click();assert.deepEqual([dialog.open,panel.open,button.focused],[false,true,2]);
 button.click();dialog.listeners.cancel({preventDefault(){}});assert.deepEqual([dialog.open,panel.open,button.focused],[false,true,3]);
 assert.equal(f.node('odd-photo-preview').shown,preview);assert.equal(f.saves.length,3);
 // A photo taken while it is hidden (the camera key) does not bring it back early: it returns with that photo.
 button.click();await f.take();assert.deepEqual([dialog.open,panel.open,f.saves.length],[true,false,4]);
 f.node('odd-postcard-cancel').click();assert.equal(panel.open,true);assert.notEqual(f.node('odd-photo-preview').shown,preview);
 // A refused browsed file is told in the words of Petz 5's picker, through the camera's notice.
 button.click();f.node('odd-postcard-file').files=[{name:'wide.bmp',arrayBuffer:async()=>{const bytes=bmp(solid(433,1,1,1,1));return bytes.buffer;}}];
 await f.node('odd-postcard-file').listeners.change();assert.deepEqual(f.alerts,['oddballz.postcards.large']);
});

test('the Starter keeps no postcard: Save says so and leaves the Postcards window open',async()=>{
 const items=Object.fromEntries(ITEMS.map((name,i)=>[name,bmp(i<2?pictures.window:postcards[i-2])])),bundle={manifest:{files:Object.fromEntries(ITEMS.map(name=>[name,{}]))},file:async name=>items[name]};
 const starter=oddballzPage({bundle,retail:false});await starter.take();await settle();
 starter.node('odd-photo-postcards').click();await starter.node('odd-postcard-save').click();
 assert.deepEqual([starter.alerts,starter.saves.length,starter.node('odd-postcard-dialog').open],[['oddballz.photo.starter'],0,true]);
});

test('a bundle without the shared pictures, or one whose pictures cannot be read, leaves the Photo window working: Postcards stays disabled with its reason',async()=>{
 assert.equal(oddballzPhotoPictures({manifest:{files:{}}}),null);assert.equal(oddballzPhotoPictures(null),null);
 assert.equal(oddballzPhotoPictures({manifest:{files:Object.fromEntries(ITEMS.slice(1).map(name=>[name,{}]))}}),null,'all six or none');
 const without=oddballzPage({bundle:{manifest:{files:{}}}});await without.take();await settle();
 assert.deepEqual([without.node('odd-photo-dialog').open,without.node('odd-photo-postcards').disabled,without.node('odd-photo-postcards').title,without.saves.length],[true,true,'oddballz.photo.postcards.why',1]);
 without.node('odd-photo-postcards').click();assert.equal(without.node('odd-postcard-dialog').open,false);
 // The camera frame has Oddballz's own camera, from the Shelf's picture.
 assert.deepEqual([without.node('odd-photo-camera').width,[...without.node('odd-photo-camera').shown.data]],[1,[250,128,64,255]]);
 const warn=console.warn,warned=[];console.warn=(...said)=>warned.push(said[0]);
 try{
  const broken=oddballzPage({bundle:{manifest:{files:Object.fromEntries(ITEMS.map(name=>[name,{}]))},file:async()=>{throw Error('offline');}}});
  await broken.take();await settle();
  assert.deepEqual([broken.node('odd-photo-dialog').open,broken.node('odd-photo-postcards').disabled,broken.alerts,broken.saves.length],[true,true,[],1]);
  assert.deepEqual(warned,['The Oddballz Photo dialog has no shared pictures.']);
 }finally{console.warn=warn;}
});
