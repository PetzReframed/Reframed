// Postcards, port side: what Petz 5's Postcards dialog does (the original dialog 225, procedure 417010, which Petz 5
// still runs itself: petz/native-postcard-dialog.js), for a game that cannot run that procedure (Oddballz, whose Photo
// window has Petz 5's Postcards button: oddballz/photo-page.js). The rules are the procedure's:
// - a postcard is 432 by 306 pixels: black, then the background centred (one of the four postcard pictures, bitmaps
//   230, 229, 227 and 228 of Petz 5's program, or a picture the player browses for, at most 432 by 306), then the photo
//   centred and moved by its offset (416eb0; 43a4a0 measures from the bottom row, so an odd difference leaves the spare
//   row above);
// - the photo must be at most 432 by 306 (the Photo dialog's Postcards button, 417d50, gives string 0x20a3 otherwise);
// - Up, Right, Left and Down move the photo by 4 pixels, kept within 212 less half its width each way across and 149
//   less half its height each way up and down (417010's 0x522..0x525); a part that would leave the postcard is not drawn
//   (Petz 5's bug fix of 2026-11-02);
// - the row of three choices shows the pictures strip-1, strip and strip+1, strip being 1 or 2: "<" and ">" (0x517,
//   0x4f4); a choice makes its picture the background; Browse For Picture makes the chosen file the background;
// - the background chosen stays for the next postcard (the original keeps 659764, 659768 and 65976c across dialogs;
//   Petz 5's bug fix keeps the same picture), while the offset and the strip start again (WM_INITDIALOG).
// Not the procedure's: Save hands the postcard to the game (save(postcard)), which keeps it where it keeps a photo, where
// the original asked for a file name; Browse For Picture takes the files Petz 5's picker takes (.bmp, .png, .jxl,
// converted by the same shared readers), read from a file field of the page instead of the picker's own window.
import {readPhotoDib} from './browser-photo-encoding.js';
import {browserPictureKind,browserPngToBmp,browserPictureRgbaBmp} from './browser-picture-png.js';

export const BROWSER_POSTCARD=Object.freeze({width:432,height:306,step:4,reachX:212,reachY:149});
// The window's layout, in dialog units of MS Sans Serif 8: dialog 225's controls as its resource has them (the
// Postcards picture's frame 0x51f, "<" 0x517, the three choices 0x519..0x51b, ">" 0x4f4, Browse For Picture 0x518, Save
// 4, Cancel 3, Up, Right, Left and Down 0x522..0x525). card is the postcard's frame 0x51c, which WM_INITDIALOG puts
// at pixels (SetWindowPos 15, 150, 432, 306), whatever the resource says (13, 95, 258 by 165 units): the units here are
// those that make exactly that rectangle at this font's units (6 pixels to 4 across, 13 to 8 down), so the postcard is
// shown pixel for pixel. The client is the resource's 406 units wide and 287 high: 10 more than the resource's 277, so
// that the postcard is whole.
export const BROWSER_POSTCARD_DIALOG=Object.freeze({width:406,height:287,places:Object.freeze({picture:[13,15,38,33],previous:[60,15,14,72],
 choice0:[79,15,93,72],choice1:[180,15,93,72],choice2:[279,15,93,72],next:[380,15,14,72],card:[10,92,288,188],browse:[306,94,86,14],save:[306,122,86,14],cancel:[306,150,86,14],
 up:[334,175,26,14],right:[347,189,26,14],left:[321,189,26,14],down:[334,203,26,14]})});
export const BROWSER_POSTCARD_ACCEPT='.bmp,.png,.jxl,image/bmp,image/png,image/jxl';
const {width:WIDTH,height:HEIGHT,step:STEP,reachX:REACH_X,reachY:REACH_Y}=BROWSER_POSTCARD;
// reason: 'unreadable', 'size', 'dimensions', 'animated' (the picture readers' own, as Petz 5's picker words them) or
// 'large' (over 432 by 306: string 0x20a3).
const refuse=reason=>Object.assign(Error(`Unusable postcard picture (${reason}).`),{reason});
// A 24-bit BMP file as {width, height, rgb}, rows from the top (a program bitmap as the game's bundle rebuilds it, a
// browsed BMP, or what the PNG and JPEG XL readers make).
export function browserPostcardPicture(bmp){
 if(browserPictureKind(bmp)!=='bmp'||bmp.length<54)throw refuse('unreadable');
 try{return readPhotoDib(bmp.subarray(14));}catch{throw refuse('unreadable');}
}
// The file a player browsed for as a background. A file whose name and content disagree is refused, as Petz 5's picker
// refuses it. keeper: the page's picture keeper (browser-picture-keep.js; loaded when the first JPEG XL file comes).
export async function browserPostcardChosen(bytes,name,keeper=null){
 const kind=browserPictureKind(bytes);
 if(!kind||!new RegExp('\\.'+kind+'$','i').test(name??''))throw refuse('unreadable');
 let bmp=bytes;
 try{
  if(kind==='png')bmp=browserPngToBmp(bytes);
  else if(kind==='jxl'){const picture=await(keeper??(await import('./browser-picture-keep.js')).browserPictureKeeper()).chosen(bytes);bmp=browserPictureRgbaBmp(picture.width,picture.height,picture.rgba);}
 }catch(error){if(!error?.reason)throw error;throw refuse(['size','dimensions','animated'].includes(error.reason)?error.reason:'unreadable');}
 const picture=browserPostcardPicture(bmp);
 if(picture.width>WIDTH||picture.height>HEIGHT)throw refuse('large');
 return picture;
}
// One postcard being made of photo ({width, height, rgb}, rows from the top). background: the one it starts with.
export function createBrowserPostcard(photo,background=null){
 if(photo.width>WIDTH||photo.height>HEIGHT)throw refuse('large');
 const halfWidth=Math.trunc(photo.width/2),halfHeight=Math.trunc(photo.height/2);let x=0,y=0,strip=1;
 function place(card,source,dx,dy){
  const left=Math.trunc((WIDTH-source.width)/2)+dx,top=HEIGHT-source.height-(Math.trunc((HEIGHT-source.height)/2)+dy),first=Math.max(0,-left),last=Math.min(source.width,WIDTH-left);
  if(first<last)for(let row=Math.max(0,-top);row<source.height&&top+row<HEIGHT;row++)card.set(source.rgb.subarray((row*source.width+first)*3,(row*source.width+last)*3),((top+row)*WIDTH+left+first)*3);
 }
 return{get x(){return x;},get y(){return y;},get strip(){return strip;},get background(){return background;},
  scroll(by){strip=strip+by<=1?1:2;},
  choose(picture){background=picture;},
  // dx, dy in steps: Up is (0, 1), Right (1, 0), Left (-1, 0), Down (0, -1).
  move(dx,dy){
   x+=dx*STEP;y+=dy*STEP;
   if(x<halfWidth-REACH_X)x=halfWidth-REACH_X;if(x>REACH_X-halfWidth)x=REACH_X-halfWidth;
   if(y<halfHeight-REACH_Y)y=halfHeight-REACH_Y;if(y>REACH_Y-halfHeight)y=REACH_Y-halfHeight;
  },
  compose(){const rgb=new Uint8Array(WIDTH*HEIGHT*3);if(background)place(rgb,background,0,0);place(rgb,photo,x,y);return{width:WIDTH,height:HEIGHT,rgb};}};
}
// A picture ({width, height, rgb}) on a canvas of its size.
export function drawBrowserPostcardPicture(canvas,picture){
 if(!canvas?.getContext||!picture)return;
 canvas.width=picture.width;canvas.height=picture.height;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(picture.width,picture.height),{rgb}=picture;
 for(let i=0,o=0;i<rgb.length;i+=3,o+=4){image.data[o]=rgb[i];image.data[o+1]=rgb[i+1];image.data[o+2]=rgb[i+2];image.data[o+3]=255;}
 ctx.putImageData(image,0,0);
}
// The window, on the page's own elements: dialog; picture (a canvas: the Postcards picture); previous and next; choices
// (three buttons, each holding a canvas); card (a canvas: the postcard); browse and file (the file field it opens);
// save, cancel; up, right, left, down. pictures: {window, postcards: the four, in the window's order}, each {width,
// height, rgb}. save(postcard) keeps a postcard ({width, height, rgb}) and answers whether the window may close;
// refused(reason) tells the player why a browsed file was not taken. Returns open(photo), which shows the window for
// that photo and answers false, opening nothing, when the photo is too large for a postcard.
// closed(): the window has closed, by Save, Cancel, its close box or Escape (the Photo dialog, hidden meanwhile as
// Petz 5 hides its own, is shown again there).
// named(index): the accessible name of the choice showing postcard index (0..3); a choice holds only a picture.
export function bindBrowserPostcardWindow({elements,pictures,save,refused=()=>{},closed=()=>{},keeper=null,named=null}){
 const {dialog,previous,next,choices,card,browse,file,up,right,left,down}=elements;
 let postcard=null,background=null,reading=0;const draw=drawBrowserPostcardPicture;
 const show=()=>draw(card,postcard.compose()),strip=()=>choices.forEach((choice,at)=>{const index=postcard.strip-1+at;draw(choice.querySelector('canvas'),pictures.postcards[index]);if(named)choice.setAttribute('aria-label',named(index));});
 const close=()=>{if(!postcard)return;postcard=null;reading++;if(dialog.open)dialog.close();closed();};
 const act=(node,work)=>node.addEventListener('click',()=>postcard?work():undefined);
 act(previous,()=>{postcard.scroll(-1);strip();});act(next,()=>{postcard.scroll(1);strip();});
 choices.forEach((choice,at)=>act(choice,()=>{background=pictures.postcards[postcard.strip-1+at];postcard.choose(background);show();}));
 for(const [node,dx,dy] of [[up,0,1],[right,1,0],[left,-1,0],[down,0,-1]])act(node,()=>{postcard.move(dx,dy);show();});
 act(browse,()=>file.click());
 file.addEventListener('change',async()=>{
  const chosen=file.files?.[0],made=postcard,turn=++reading;if(!chosen||!made)return;
  try{
   const picture=await browserPostcardChosen(new Uint8Array(await chosen.arrayBuffer()),chosen.name,keeper);
   if(postcard!==made||turn!==reading)return;
   background=picture;postcard.choose(picture);show();
  }catch(error){if(!error?.reason)throw error;if(postcard===made)refused(error.reason);}
  finally{file.value='';}
 });
 act(elements.save,async()=>{const made=postcard;if(await save(made.compose())!==false&&postcard===made)close();});
 act(elements.cancel,close);
 dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
 return function open(photo){
  if(photo.width>WIDTH||photo.height>HEIGHT)return false;
  postcard=createBrowserPostcard(photo,background);
  draw(elements.picture,pictures.window);strip();show();
  if(!dialog.open)dialog.show();
  elements.save.focus();return true;
 };
}
