import {classicReframedMark} from '../shared/browser-classic-dialog-style.js';
import {REFRAMED_HEX_DEFAULTS,reframedHexRange} from './reframed-hex.js';

const parts={
 eyePairs:['eyePairs','eyeX','eyeY','eyeScale'],
 heads:['heads','headX','headY','headScale'],
 tails:['tails','tailX','tailY','tailScale'],
 opacity:['ballOpacity','addBallOpacity','index','opacity'],
};

// Shared Hex Options and one pet's File Manager row use the same fields. A blank
// personal field follows the shared value, even when it changes later.
export function buildReframedHex(parent,{node,t,changed,inherit}){
 const group=node('fieldset'),legend=node('legend',t('hex.appearance')),bar=node('div'),grid=node('div');
 const mark=classicReframedMark(node,t('dialog.reframed'),inherit?'pet-hex-reframed':'hex-reframed');
 mark.style.marginLeft='5px';legend.appendChild(mark);group.appendChild(legend);
 group.style.marginTop='5px';
 const part=node('select'),reset=node('button');
 Object.assign(bar.style,{display:'flex',gap:'6px',alignItems:'center',margin:'3px 0 5px'});
 part.className='nd-combo';part.dataset.reframedHex='part';part.setAttribute('aria-label',t('hex.edit'));
 part.setAttribute('aria-describedby',mark.id);Object.assign(part.style,{minWidth:'0',flex:'1'});
 for(const key of Object.keys(parts)){
  const option=node('option',t(key==='opacity'?'hex.ballzOpacity':'hex.'+key));option.value=key;part.appendChild(option);
 }
 part.value='eyePairs';reset.type='button';reset.className='nd-push';
 Object.assign(reset.style,{minWidth:'75px',height:'23px'});
 bar.appendChild(node('span',t('hex.edit')));bar.appendChild(part);bar.appendChild(reset);group.appendChild(bar);
 Object.assign(grid.style,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(145px,100%),1fr))',gap:'4px 10px'});
 group.appendChild(grid);
 const fields=Array.from({length:4},()=>{
  const line=node('label'),name=node('span'),box=node('input');
  Object.assign(line.style,{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'3px'});
  box.type='number';box.step='1';box.className='nd-edit nd-sunken';
  box.setAttribute('aria-describedby',mark.id);
  Object.assign(box.style,{height:'21px',width:inherit?'86px':'60px',minWidth:'0',font:'inherit'});
  line.appendChild(name);line.appendChild(box);grid.appendChild(line);
  box.addEventListener('change',commit);
  box.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();commit();}});
  return {box,name};
 });
 const hint=node('div');hint.style.marginTop='4px';group.appendChild(hint);
 group.appendChild(node('div',t('hex.exportNote')));parent.appendChild(group);
 let values={},index=0;
 function show(){
  const opacity=part.value==='opacity';
  reset.textContent=t(opacity?'hex.clearBall':inherit?'hex.inherit':'hex.defaults');
  reset.disabled=opacity&&values.opacity?.[index]===undefined;
  hint.textContent=t(opacity?'hex.opacityNote':'hex.copiesNote');
  fields.forEach(({box,name},i)=>{
   const key=parts[part.value][i],one=key==='opacity',number=key==='index';
   const [min,max]=number?[0,511]:reframedHexRange(key);
   box.dataset.reframedHex=key;box.min=String(min);box.max=String(max);
   const label=t('hex.'+(opacity?key:['count','offsetX','offsetY','scale'][i]));
   name.textContent=label;box.setAttribute('aria-label',label);box.title=t('hex.range',{min,max});
   const standard=REFRAMED_HEX_DEFAULTS[key],base=one?inherit?.reframed?.opacity?.[index]:inherit?.reframed?.[key]??standard;
   const value=number?index:one?values.opacity?.[index]:values[key]??(inherit?undefined:standard);
   box.placeholder=number?'':one&&base===undefined?t('hex.auto'):inherit?t('localFiles.hex.inherit',{value:base}):'';
   box.value=box.dataset.current=String(value??'');
  });
 }
 function commit(){
  if(group.disabled)return;
  const next={...values};let dirty=false;
  for(const {box} of fields){
   const key=box.dataset.reframedHex,text=box.value.trim(),value=Number(text);
   if(text===box.dataset.current||box.validity?.badInput||text&&(!/^-?\d+$/.test(text)||value<Number(box.min)||value>Number(box.max)))continue;
   if(key==='index'){if(text)index=value;continue;}
   if(key==='opacity'){
    const map={...next.opacity};
    if(text)map[index]=value;else delete map[index];
    if(Object.keys(map).length)next.opacity=map;else delete next.opacity;
   }else if(!text||!inherit&&value===REFRAMED_HEX_DEFAULTS[key])delete next[key];
   else next[key]=value;
   dirty=true;
  }
  values=next;show();
  if(dirty)changed();
 }
 part.addEventListener('change',show);
 reset.addEventListener('click',()=>{
  for(const {box} of fields)if(part.value!=='opacity'||box.dataset.reframedHex==='opacity')box.value='';
  commit();
 });
 return {group,part,commit,load(value){values=value??{};show();},withSettings(options){
  const next={...options};
  if(Object.keys(values).length)next.reframed=values;else delete next.reframed;
  return next;
 }};
}
