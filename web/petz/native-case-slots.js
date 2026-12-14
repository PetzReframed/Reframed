import {caseContentStart,caseControlColors} from './native-case-control-colors.js';
// Port addition: more pets out than the Case's two
// slots. Petz 5's Case (Sprite_Case) has exactly two pet slots: SpriteReferences
// +3d98/+3da8 (targets +3da4/+3db4), roster indices +3db8/+3dbc, the selected
// slot +3dc0 and the slot pets' leaving flags +3d6e/+3d6f. Deployment key
// PETZ_MAX_PETS (2..PETZ_MAX_PETS_CAP, at most 100; default 50 or the lower cap) or the player's
// Cheat Options limit sets the most slots; 2 creates nothing
// here and every Case body runs its original code. Above 2 the Case keeps
// a list of logical slots: 0 and 1 stay the native fields; 2..max-1 are
// SpriteReferences of the same type (5b6400) in one extra heap allocation, with
// their own roster index and leaving flag. With N slot pets the list has
// max(2, min(max, N+1)) slots, so one empty "Pick A Pet" slot is always ready
// until the maximum. The Case still shows two slot buttons: they show the
// logical slots page and page+1, and two arrow buttons beside them (drawn here,
// in the Case's button colours) move the page. Each Case body that reads a slot
// asks visible()/target()/index() for the logical slot, so the extra slots run
// the same per-slot code (Pick A Pet, admission, the species icon's profile,
// SetSize's state test, the saved slot vector, the roster reindex).
// A pet leaving a middle slot closes the gap: later slot pets move down one slot
// (their reference, index and flag) and the list shrinks to N+1 again.
import {BROWSER_PET_LIMIT_DEFAULT} from '../shared/browser-pet-limit-setting.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE} from './native-reference-link.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';

// 1000: adopted pets take IDs 3000..3999 (4ddfe0 GetUniqueID(3000)), the only pet commands the
// Oberon prefilter 4ce4b0 passes to the Case, so no more than 1000 pets can be taken out. The
// settings allow at most 100 (memory: MAX_PETS_LIMIT in server/shared/runtime_config.py).
export const NATIVE_CASE_MAX_PETS_LIMIT=1000;
// The browser passes the resolved preference. Direct startup can supply only a cap.
export function nativeCaseMaxPets(value,cap){
 if(Number.isInteger(value)&&value>=2&&value<=NATIVE_CASE_MAX_PETS_LIMIT)return value;
 return Number.isInteger(cap)&&cap>=2?Math.min(BROWSER_PET_LIMIT_DEFAULT,cap):BROWSER_PET_LIMIT_DEFAULT;
}

// The arrow buttons: 13 x (slot button height) pixels, joined directly to each
// slot body in the continuous Case grid. Colours are the Case buttons' own, sampled from
// the drawn Go To and Pick a Pet buttons (also browser-case-search.js): fill 0b609e,
// raised light top/left and dark bottom/right edges, a light-blue glyph and
// dark shadow. Pressing a joined arrow removes its shadow so the glyph
// stays centered. Standalone buttons use the original pressed offset.
const ARROW_GAP=0;
export const CASE_ARROW_WIDTH=13;
const COLORS=Object.freeze({fill:[0x0b,0x60,0x9e],edge:[0x58,0xc2,0xf3],glyph:[0x58,0xc2,0xf3],disabled:[0x47,0x7e,0x9e],shadow:[0x0d,0x2f,0x3f]});
// Custom backgrounds use the toolbar's default white ink until a text color is chosen.
const TOOLBAR_COLORS={...COLORS,glyph:[255,255,255]};
const UP=Object.freeze(['...X...','..XXX..','.XXXXX.','XXXXXXX']),DOWN=Object.freeze([...UP].reverse());

export function createNativeCaseSlots(world,max){
 if(!Number.isInteger(max)||max<3||max>NATIVE_CASE_MAX_PETS_LIMIT)throw Error(`Native Case slots require a maximum of 3..${NATIVE_CASE_MAX_PETS_LIMIT} pets.`);
 const states=new WeakMap(),links=createNativeReferenceLink(world),nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case slots require ${n}.`);return world[n](...a);};
 function state(s){
  let st=states.get(s);if(st)return st;
  const heap=nativeRuntimeMemoryFor(s);if(!heap)throw Error('Native Case slots require shared Case storage.');
  const n=max-2,raw=call('allocateNativePetConstruction',n*16);if(nil(raw))throw Error('Native Case slots allocation failed.');
  heap.bytes(raw).fill(0);const views=createNativeHeapRecordViews(heap,raw);for(let o=0;o<n*16;o+=4)views.pointers.add(o);
  const refs=[];for(let i=0;i<n;i++){const ref=constructNativeSpriteReference(views.record(i*16,16));ref.field0=NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE;refs.push(ref);}
  st={raw,refs,index:new Int32Array(max).fill(-1),flags:new Uint8Array(max),page:0,length:2,pressed:0};states.set(s,st);return st;
 }
 const exec=a=>a.execution??a;
 function ref(s,k){return k===0?s.field3d98:k===1?s.field3da8:k>=2&&k<max?state(s).refs[k-2]:undefined;}
 function target(s,k){const r=ref(s,k);return r?r.fieldc:null;}
 function index(s,k){return k===0?s.field3db8:k===1?s.field3dbc:state(s).index[k];}
 function setIndex(s,k,v){if(k===0)s.field3db8=v;else if(k===1)s.field3dbc=v;else state(s).index[k]=v;}
 function flag(s,k){return k===0?s.flag3d6e:k===1?s.flag3d6f:state(s).flags[k];}
 function setFlag(s,k,v){if(k===0)s.flag3d6e=v;else if(k===1)s.flag3d6f=v;else state(s).flags[k]=v;}
 // The logical slot shown by slot button 0 or 1.
 function visible(s,position){return(state(s).page+position)|0;}
 // The button (0 or 1) that shows logical slot k, or -1.
 function position(s,k){const p=(k-state(s).page)|0;return p===0||p===1?p:-1;}
 function length(s){return state(s).length;}
 // Slots that hold or may hold a pet: the list, or further while a stale selection was admitted past it.
 function extent(s){let n=state(s).length;for(let k=n;k<max;k++)if(!nil(target(s,k)))n=k+1;return n;}
 function firstEmpty(s){for(let k=0;k<max;k++)if(nil(target(s,k)))return k;return -1;}
 function move(s,from,to){links.assign(ref(s,to),target(s,from));setIndex(s,to,index(s,from));setFlag(s,to,flag(s,from));links.assign(ref(s,from),null);setIndex(s,from,-1);setFlag(s,from,0);}
 // Case run (4e2020 after its two index resets): empty extra slots take index -1, gaps close,
 // the list is N+1 slots and the page stays inside it. Returns true when the slot buttons changed.
 function run(actor){
  const s=exec(actor),st=state(s);let changed=false;
  for(let k=2;k<max;k++)if(nil(target(s,k)))st.index[k]=-1;
  let len=extent(s),count=0;for(let k=0;k<len;k++)if(!nil(target(s,k)))count++;
  const want=Math.max(2,Math.min(max,count+1));
  while(len>want){
   if(nil(target(s,len-1))){len--;continue;}
   let gap=len-2;while(gap>=0&&!nil(target(s,gap)))gap--;if(gap<0)break;
   for(let k=gap;k<len-1;k++)move(s,k+1,k);len--;changed=true;
  }
  if(len<want)len=want;
  if(len!==st.length){st.length=len;changed=true;}
  const page=Math.max(0,Math.min(st.page,len-2));if(page!==st.page){st.page=page;changed=true;}
  return changed;
 }
 // Case history (4e4e80): each extra slot pet's +13c, as +3d6e/+3d6f for the first two.
 function history(actor,leaving){const s=exec(actor);for(let k=2;k<max;k++){const pet=target(s,k);if(!nil(pet))state(s).flags[k]=leaving(pet)&255;}}
 function scroll(actor,step){const s=exec(actor),st=state(s),page=st.page+step;if(page<0||page>st.length-2)return false;st.page=page;return true;}
 function enabled(s,step){const st=state(s);return step<0?st.page>0:st.page+2<st.length;}
 // Arrow rectangles beside slot buttons 0 (up) and 1 (down), from the Case's live button rectangles.
 function arrow(s,step){const b=step<0?0x3c74:0x3c84,h=nativeRuntimeMemoryFor(s),bytes=h.bytes(h.owner(s),b,16),d=new DataView(bytes.buffer,bytes.byteOffset,16),left=(d.getInt32(8,true)+ARROW_GAP)|0;return{field0:left,field4:d.getInt32(4,true),field8:(left+CASE_ARROW_WIDTH)|0,fieldc:d.getInt32(12,true)};}
 const inside=(x,y,r)=>x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc;
 const shown=s=>s.flag3e30===1&&s.flag3e31===1;
 // Case input (4e17a0), beside its button loop: press, then release over the same arrow.
 // Returns true when the page moved (the caller plays the slot buttons' sound).
 function input(actor,x,y,down,up,blocked,dirty){
  const s=exec(actor),st=state(s);
  if(blocked||!shown(s)){if(st.pressed){st.pressed=0;dirty();}return false;}
  if(down){for(const step of[-1,1])if(enabled(s,step)&&inside(x,y,arrow(s,step))){st.pressed=step;call('getShlGlobals').field514=10;dirty();return false;}}
  if(up&&st.pressed){const step=st.pressed;st.pressed=0;dirty();if(inside(x,y,arrow(s,step))&&scroll(actor,step))return true;}
  return false;
 }
 // Nearest game-palette entries (662cd8, BGRA) to the Case button colours.
 function palette(colors){
  const table=world.global662cd8;if(!(table instanceof Uint8Array)||table.length<1024)return null;const out={};
  for(const[name,[r,g,b]]of Object.entries(colors)){let best=0,score=Infinity;for(let i=0;i<256;i++){const dr=table[i*4+2]-r,dg=table[i*4+1]-g,db=table[i*4]-b,d=dr*dr+dg*dg+db*db;if(d<score){score=d;best=i;}}out[name]=best;}
  return out;
 }
 // Case drawing (4e40e0), after its buttons: both arrows into the destination (the world's 24-bit
 // bottom-up back buffer, BGR; an 8-bit surface takes the nearest game-palette entries), inside clip.
 // Speed: the texture drawing calls (which read world at call time) are made once per slot list, and
 // the clip rectangle is read at the first pixel: the pixel stores cannot reach its record.
 let textures=null;
 function draw(actor,destination,clip,skinColors=TOOLBAR_COLORS){
  const s=exec(actor);if(!shown(s))return;
  const t=textures??=createNativeTextureDrawing(world),bits=t.bitDepth(destination);if(bits!==24&&bits!==8)return;
  const themed=world.nativeCaseBackgroundRgb||world.nativeCaseTextRgb;
  const rgb=caseControlColors(world,themed?skinColors:COLORS),colors=bits===8?palette(rgb):rgb;if(!colors)return;
  const bounds=t.rectangle(destination,{}),origin=t.origin(destination,{}),stride=t.stride(destination),pixels=t.lock(destination),bytes=bits>>3;
  const width=(bounds.field8-bounds.field0)|0,height=(bounds.fieldc-bounds.field4)|0;
  let left,right,top,bottom,read=false;
  const put=(x,y,c)=>{if(!read){left=clip.field0;right=clip.field8;top=clip.field4;bottom=clip.fieldc;read=true;}if(x<left||x>=right||y<top||y>=bottom)return;const col=(origin.field0+x)|0,row=(height-origin.field4-y-1)|0;if(col<0||col>=width||row<0||row>=height)return;const at=(Math.imul(stride,row)+Math.imul(col,bytes))|0;if(at<0||at+bytes>pixels.length)return;if(bytes===1)pixels[at]=c;else{pixels[at]=c[2];pixels[at+1]=c[1];pixels[at+2]=c[0];}};
  try{
   for(const step of[-1,1]){
    const r=arrow(s,step),on=enabled(s,step),pressed=state(s).pressed===step,glyph=step<0?UP:DOWN;
    for(let y=r.field4;y<r.fieldc;y++)for(let x=r.field0;x<r.field8;x++)put(x,y,(y===r.field4||x===r.field0)?(pressed?colors.shadow:colors.edge):(y===r.fieldc-1||x===r.field8-1)?(pressed?colors.edge:colors.shadow):colors.fill);
    const joined=Boolean(s.field3c24?.toolbarOpenings);
    const gx=caseContentStart(r.field0,r.field8,glyph[0].length,true)+Number(pressed&&!joined);
    const gy=caseContentStart(r.field4,r.fieldc,glyph.length,!joined||step>0)+Number(pressed&&!joined);
    for(let pass=0;pass<2;pass++)for(let j=0;j<glyph.length;j++)for(let i=0;i<glyph[j].length;i++){if(glyph[j][i]!=='X')continue;if(pass===0){if(on&&!(joined&&pressed))put(gx+i+1,gy+j+1,colors.shadow);}else put(gx+i,gy+j,on?colors.glyph:colors.disabled);}
   }
  }finally{t.unlock(destination);}
 }
 // Case destruction (4e0f60, with the two slot references): the extra references and their storage.
 function destroy(actor){const s=exec(actor),st=states.get(s);if(!st)return;states.delete(s);for(let i=st.refs.length-1;i>=0;i--)links.destroy(st.refs[i],0);call('freeNativePetConstruction',st.raw);}
 return{max,ref,target,index,setIndex,flag,setFlag,visible,position,length,extent,firstEmpty,run,history,scroll,enabled,arrow,input,draw,destroy,page:s=>state(exec(s)).page};
}
