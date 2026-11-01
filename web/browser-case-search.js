// Port addition (owner request, 2026-11-01): a name search for the open Case
// (suitcase) inventory. Petz 5 has none. While the inventory is open (Case
// +3c60 = 1) a magnifier button in the Case's button style follows the Case;
// it opens a search field over the top of the shelves, and typing shows only
// the rows whose toy name (the row's LoadInfo +102, the catalog's STRINGTABLE
// 1001 name) contains the text, ignoring case. The field is cleared and hidden
// each time the inventory closes and is never saved.
// The filter is a view over the Case's row indices: the rows (+3dc8 LoadInfo,
// +3dd4 filmstrips), their order, IDs and the Case ListSize/NameInfo options
// are never changed, and neither are the Case's own scroll row +3de4, slider
// range +3e40 and knob +3e44. With text, Case drawing (4e40e0 cells), the cell
// press (4e1952..4e1ae7) and the slider (4e4880, and the port's wheel) read the
// filtered count, scroll row, range and knob from view() and map a visible
// position to its real row through rows[]; with no text view() is null and
// each of them runs its original body unchanged.
// The text reaches the game in order with other input: the field's input event
// only records it, and Case input applies it at its next update (and redraws
// the Case through +4c). Deployment key case.search (PETZ_UI_HIDDEN/DISABLED).
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createUiAvailability} from './ui-availability.js';

const latin=new TextDecoder('windows-1252');
const ansi=bytes=>{const end=bytes.indexOf(0);return latin.decode(end<0?bytes:bytes.subarray(0,end));};
// The filtered rows of the Case's rows: what drawing, the cell press and the slider use.
// count and rows replace +3dcc and the row index; row, range and knob replace +3de4, +3e40 and +3e44.
// range lets the slider reach the last filtered column: ceil(count/+3dfc) - visible columns + 1.
export function createNativeCaseSearch(world,{show=()=>{},hide=()=>{},place=()=>{}}={}){
 let text='',pending=null,open=false,at=null,source=null,size=-1;
 const filtered={rows:[],count:0,row:0,range:1,knob:0};
 // The knob position 4e49f0 gives a row (Case +3e44 = ToyzA left + 5 + (width - 15) * row / range).
 const knobFor=(s,row)=>{const named=createNativeFilmstripFrames(world).namedRectangle(s.field3c24,{},'ToyzA');return(named.field0+5+Math.trunc(Math.imul((named.field8-named.field0-15)|0,row)/filtered.range))|0;};
 function refresh(s){
  if(s.field3dcc===size&&s.field3dc8===source)return;
  size=s.field3dcc;source=s.field3dc8;const needle=text.toLowerCase(),rows=[];
  if(size>0){const infos=nativeLoadInfoRows(source);for(let i=0;i<size;i++)if(ansi(infos[i].field102).toLowerCase().includes(needle))rows.push(i);}
  const columns=s.field3dfc,visible=Math.trunc(s.field3e10/columns);
  filtered.rows=rows;filtered.count=rows.length;filtered.range=Math.max(1,Math.ceil(rows.length/columns)-visible+1);
  if(filtered.row>filtered.range-1){filtered.row=filtered.range-1;filtered.knob=knobFor(s,filtered.row);}
 }
 function view(actor){if(text==='')return null;refresh(actor.execution);return filtered;}
 // Case input (each update, before its own input): open/close, placement and new text.
 function input(actor,live){
  const s=actor.execution,now=s.field3c60===1;
  if(now!==open){open=now;at=null;if(open)show();else{hide();text='';source=null;}}
  if(!open){pending=null;return;}
  const left=s.field3de8,top=s.field3dec,right=s.field3df0;
  if(at===null||at[0]!==left||at[1]!==top||at[2]!==right){at=[left,top,right];place(left,top,right);}
  if(pending===null)return;const next=pending;pending=null;if(next===text)return;
  text=next;source=null;filtered.row=0;if(text!==''){refresh(s);filtered.knob=knobFor(s,0);}
  live(0x4c,1);
 }
 return{view,input,setText:value=>{pending=String(value);},text:()=>text};
}
// The look: Case buttons. A magnifier button and, once it is pressed, a search
// field over the top of the toy shelves, both in the Case's own button style
// (fill 0b609e, a 1-pixel 58c2f3 top and left edge and white glyphs with a dark
// 0d2f3f shadow, sampled from the drawn Go To and Pick a Pet buttons) and in
// line with the Go To row. The left column has no room under Pick a Pet (the
// door picture starts 4 pixels below it), so the button sits in the Case's
// yellow right margin, beside the shelves. Both are inside the game client at
// client coordinates and follow the Case. Their container lets the pointer
// through; the button, the edit and its clear button take it, and the client
// input leaves their mouse and keys alone (browser-application-client-input.js),
// so typing never reaches the game. Escape and the clear button empty and hide
// the field; an empty field hides when it loses the keyboard.
const ROW=23,BUTTON=20,BLUE='#0b609e',EDGE='1px solid #58c2f3';
// A white pixel glyph with its shadow one pixel right and down: the box shadows of a
// 1-pixel span (the page's content policy allows no data: images).
const glyph=rows=>{const white=[],shade=[];rows.forEach((r,y)=>{for(let x=0;x<r.length;x++)if(r[x]==='X'){white.push(`${x}px ${y}px #fff`);shade.push(`${x+1}px ${y+1}px #0d2f3f`);}});return white.concat(shade).join(',');};
const MAGNIFIER=glyph(['..XXXX......','.XXXXXX.....','XXX..XXX....','XX....XX....','XX....XX....','XXX..XXX....','.XXXXXXX....','..XXXXXXX...','.......XXX..','........XXX.','.........XXX']);
const CLEAR=glyph(['XX...XX','XXX.XXX','.XXXXX.','..XXX..','.XXXXX.','XXX.XXX','XX...XX']);
export function createBrowserCaseSearch(world,{uiConfiguration={},client}){
 const policy=createUiAvailability(uiConfiguration);if(policy.hidden('case.search'))return null;
 let root=null,rootStyle=null,button=null,buttonStyle=null,field=null,fieldStyle=null,edit=null,host=null,shown=false,width=-1;
 const flat={position:'absolute',boxSizing:'border-box',margin:'0',background:BLUE,borderTop:EDGE,borderLeft:EDGE,borderRight:'0',borderBottom:'0',borderRadius:'0',outline:'none',pointerEvents:'auto'};
 const icon=(doc,shadow,left,top)=>{const i=doc.createElement('span');Object.assign(i.style,{position:'absolute',left:`${left}px`,top:`${top}px`,width:'1px',height:'1px',pointerEvents:'none',boxShadow:shadow});return i;};
 function close(focusGame){shown=false;field.hidden=true;edit.value='';search.setText('');if(focusGame)host.focus({preventScroll:true});}
 function build(){
  host=client();if(!host)return false;const doc=host.ownerDocument;
  root=doc.createElement('div');root.dataset.caseSearch='true';root.setAttribute('role','search');
  Object.assign(root.style,{position:'absolute',zIndex:'10',width:'0',height:'0',pointerEvents:'none'});
  button=doc.createElement('button');button.type='button';button.dataset.caseSearchButton='true';button.setAttribute('aria-label','Find a toy in the Case');
  Object.assign(button.style,flat,{top:'0',width:`${BUTTON}px`,height:`${ROW}px`,padding:'0'});policy.apply(button,'case.search');button.appendChild(icon(doc,MAGNIFIER,3,5));
  field=doc.createElement('div');field.dataset.caseSearchField='true';Object.assign(field.style,{position:'absolute',left:'0',top:'0',height:`${ROW}px`,pointerEvents:'none'});
  edit=doc.createElement('input');edit.type='text';edit.spellcheck=false;edit.autocomplete='off';edit.setAttribute('aria-label','Find a toy in the Case');
  Object.assign(edit.style,flat,{left:'0',top:'0',width:'100%',height:'100%',padding:'0 18px 0 19px',color:'#fff',caretColor:'#fff',font:'700 12px Tahoma,"Microsoft Sans Serif",Arial,sans-serif'});
  const clear=doc.createElement('button');clear.type='button';clear.dataset.caseSearchClear='true';clear.setAttribute('aria-label','Clear the search');
  Object.assign(clear.style,{position:'absolute',right:'0',top:'0',width:'17px',height:'100%',margin:'0',padding:'0',border:'0',outline:'none',background:'transparent',pointerEvents:'auto'});clear.appendChild(icon(doc,CLEAR,4,7));
  edit.addEventListener('input',()=>search.setText(edit.value));
  edit.addEventListener('keydown',e=>{if(e.key!=='Escape')return;e.preventDefault();e.stopPropagation();close(true);});
  edit.addEventListener('blur',()=>{if(shown&&edit.value==='')close(false);});
  clear.addEventListener('click',()=>close(true));
  button.addEventListener('click',()=>{if(!shown){shown=true;field.hidden=false;}edit.focus({preventScroll:true});});
  field.appendChild(edit);field.appendChild(icon(doc,MAGNIFIER,4,6));field.appendChild(clear);root.appendChild(field);root.appendChild(button);
  rootStyle=root.style;buttonStyle=button.style;fieldStyle=field.style;field.hidden=true;root.hidden=true;host.appendChild(root);return true;
 }
 const search=createNativeCaseSearch(world,{
  show(){if(root||build())root.hidden=false;},
  hide(){if(!root)return;root.hidden=true;shown=false;field.hidden=true;edit.value='';},
  // The grid (+3de8..+3df0): the field covers the shelves from 2 pixels left of it to 3 pixels
  // left of its right edge, the button is 4 pixels right of it, both 5 pixels above its top.
  place(left,top,right){if(!root)return;rootStyle.left=`${left-2}px`;rootStyle.top=`${top-5}px`;const w=(right-left-1)|0;if(w!==width){width=w;fieldStyle.width=`${w}px`;buttonStyle.left=`${w+7}px`;}},
 });
 world.nativeCaseSearch=search;return search;
}
