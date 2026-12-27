import {classicFlowDialog} from '../shared/browser-classic-dialog-layout.js';
import {caseCameraPreview,caseControlColors,caseToolbarGlyph} from './native-case-control-colors.js';
import {caseButtonOverrides,caseTextRgb,hsvToRgb,rgbToHsv} from './browser-case-text-color.js';

const swatches=['FFFFFF','C0C0C0','808080','202020','000000','9A502A','FF4040','FF9900',
 'FFDD33','87D941','189650','19C9BC','62C4FF','2466CA','7840BF','E654AA'];
const hexOf=rgb=>'#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();

// The toy keeps its current color until the player confirms the choice.
export function openToyPaintColorPicker(container,initialRgb,classicRgb,done,t){
 const background=hexOf(initialRgb);
 let accepted=null;
 return openCaseTextColorPicker(container,{
  value:{background},set:draft=>{accepted=caseTextRgb(draft.background);},
 },t,{container,defaultColor:background,classicRgb,closed:()=>done(accepted)});
}

export function openCaseTextColorPicker(opener,setting,t,singleBackground=null){
 const doc=opener.ownerDocument;
 const el=(tag,text)=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const classicRgb=singleBackground?.classicRgb;
 const dialog=el('dialog'),title=t(classicRgb?'toyPaint.title':'caseText.color.title');
 dialog.className='case-color-dialog';dialog.setAttribute('aria-label',title);
 const button=(name,fn)=>{const b=el('button',name);b.type='button';b.addEventListener('click',fn);return b;};
 const fields=el('div'),controls=el('div'),visual=el('div'),wheel=el('div'),marker=el('span'),palette=el('div');
 fields.className='case-color-fields';controls.className='case-color-controls';visual.className='case-color-visual';
 wheel.className='case-color-wheel';wheel.setAttribute('aria-hidden','true');wheel.append(marker);
 palette.className='case-color-palette';palette.setAttribute('role','group');palette.setAttribute('aria-label',t('caseText.color.swatches'));
 const preview=el('div'),toolbar=el('div');preview.className='case-color-preview';toolbar.className='case-color-preview-toolbar';
 if(!singleBackground)toolbar.append(el('span',t('caseText.color.goTo')));
 const icons=singleBackground?[]:[[2,0],[6,2],[5,2]].map(([index,offset])=>{
  const cell=el('span'),glyph=index===2?caseCameraPreview:caseToolbarGlyph(index,offset),canvas=el('canvas');
  canvas.width=glyph[0].length;canvas.height=glyph.length;canvas.setAttribute('aria-hidden','true');
  cell.append(canvas);toolbar.append(cell);return {ctx:canvas.getContext('2d'),glyph,index};
 });
 if(singleBackground)preview.style.height='26px';
 else preview.append(toolbar,el('span',t('caseText.color.preview')));
 let sample=preview,classic,selectedCode,classicCode;
 if(classicRgb){
  sample=el('div');sample.className='case-color-comparison';
  classic=el('div');classic.className='case-color-preview';classic.style.height='26px';
  selectedCode=el('code');classicCode=el('code');
  for(const [key,chip,code]of[['toyPaint.selected',preview,selectedCode],['toyPaint.classic',classic,classicCode]]){
   const column=el('div');column.append(el('span',t(key)),chip,code);sample.append(column);
  }
 }
 const draft={...setting.value},parts=el('div');
 parts.className='case-color-parts';parts.setAttribute('role','group');parts.setAttribute('aria-label',title);
 const allowTransparent=singleBackground?.allowTransparent===true;
 const fallbackRgb=caseTextRgb(singleBackground?.fallbackColor)??[11,96,158];
 const theme=()=>caseControlColors(caseButtonOverrides(draft),{fill:fallbackRgb,glyph:[255,255,255],edge:[88,194,243]});
 const channels={text:'glyph',background:'fill',divider:'edge'};
 const isTransparent=()=>allowTransparent&&draft[active]==='transparent';
 let active=singleBackground?'background':'text',rgb=isTransparent()?fallbackRgb.slice():theme()[channels[active]],hsv=rgbToHsv(rgb);
 const choices=singleBackground?[]:Object.keys(channels).map(part=>{
  const chip=el('span'),b=button(t('caseText.color.'+part),()=>{
   if(!form.reportValidity())return;
   active=part;selectColor();
  });
  chip.className='nd-sunken';b.prepend(chip);parts.append(b);return {part,b,chip};
 });
 function selectColor(){
  rgb=isTransparent()?fallbackRgb.slice():theme()[channels[active]];hsv=rgbToHsv(rgb);update();
 }
 const field=(name,type,max)=>{
  const label=el('label',name),input=el('input');input.type=type;
  if(type==='number'||type==='range'){input.min='0';input.max=String(max);input.step='1';}
  label.append(input);fields.append(label);return input;
 };
 const hex=field('Hex','text');hex.maxLength=7;hex.spellcheck=false;
 const rgbInputs=['R','G','B'].map(name=>field(name,'number',255));
 const hsvInputs=[['H°',360],['S %',100],['V %',100]].map(([name,max])=>field(name,'number',max));
 const brightness=field(t('caseText.color.brightness'),'range',100);
 let transparentBox=null;
 if(allowTransparent){
  const label=el('label');label.className='nd-check case-color-transparent';
  transparentBox=el('input');transparentBox.type='checkbox';
  label.append(transparentBox,el('span',t('caseText.color.transparent')));
  fields.append(label);
  transparentBox.addEventListener('change',()=>{
   draft[active]=transparentBox.checked?'transparent':hexOf(rgb);
   update();
  });
 }
 function update(source=null){
  const transparent=isTransparent(),color=hexOf(rgb),angle=hsv.h*Math.PI/180;
  if(transparentBox)transparentBox.checked=transparent;
  if(source!==hex)hex.value=color.slice(1);
  hex.setCustomValidity('');
  rgbInputs.forEach((input,i)=>{if(input!==source)input.value=String(rgb[i]);});
  const values=[hsv.h,hsv.s*100,hsv.v*100].map(Math.round);
  hsvInputs.forEach((input,i)=>{if(input!==source)input.value=String(values[i]);});
  brightness.value=String(values[2]);
  marker.hidden=transparent;
  marker.style.left=(50+50*hsv.s*Math.sin(angle))+'%';marker.style.top=(50-50*hsv.s*Math.cos(angle))+'%';
  wheel.style.setProperty('--case-shade',String(1-hsv.v));
  const colors=theme();
  for(const {part,b,chip} of choices){
   b.setAttribute('aria-pressed',String(active===part));
   chip.style.backgroundColor=hexOf(colors[channels[part]]);
  }
  preview.dataset.transparent=String(transparent);
  preview.style.color=hexOf(colors.glyph);
  preview.style.backgroundColor=transparent?'transparent':hexOf(colors.fill);
  preview.style.setProperty('--case-divider',hexOf(colors.edge));
  if(classicRgb){
   selectedCode.textContent=color;
   const closest=hexOf(classicRgb(rgb));
   classicCode.textContent=closest;classic.style.backgroundColor=closest;
  }
  for(const {ctx,glyph,index} of icons){
   ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
   ctx.fillStyle=preview.style.color;
   glyph.forEach((row,y)=>{for(let x=0;x<row.length;x++){ctx.globalAlpha=index===2?Number(row[x])/3:Number(row[x]==='#');if(ctx.globalAlpha)ctx.fillRect(x,y,1,1);}});
  }
 }
 function setRgb(next,source){
  rgb=next;hsv=rgbToHsv(rgb,hsv.h);draft[active]=hexOf(rgb);update(source);
 }
 function setHsv(next,source){
  hsv=next;rgb=hsvToRgb(hsv);draft[active]=hexOf(rgb);update(source);
 }
 hex.addEventListener('input',()=>{
  const color=caseTextRgb('#'+hex.value.replace(/^#/,''));if(color)setRgb(color,hex);else hex.setCustomValidity(t('caseText.color.invalidHex'));
 });
 rgbInputs.forEach((input,i)=>input.addEventListener('input',()=>{
  if(input.value!==''&&input.validity.valid){const next=[...rgb];next[i]=input.valueAsNumber;setRgb(next,input);}
 }));
 hsvInputs.forEach((input,i)=>input.addEventListener('input',()=>{
  if(input.value!==''&&input.validity.valid)setHsv({...hsv,[['h','s','v'][i]]:input.valueAsNumber/(i?100:1)},input);
 }));
 brightness.addEventListener('input',()=>setHsv({...hsv,v:brightness.valueAsNumber/100},brightness));
 const pick=event=>{
  const rect=wheel.getBoundingClientRect(),x=2*(event.clientX-rect.left)/rect.width-1,y=2*(event.clientY-rect.top)/rect.height-1;
  setHsv({...hsv,h:(Math.atan2(x,-y)*180/Math.PI+360)%360,s:Math.min(1,Math.hypot(x,y))});
 };
 wheel.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary)return;
  // A short tap can end on the page before the worker requests capture.
  try{wheel.setPointerCapture(event.pointerId);}
  catch(error){if(error.name!=='NotFoundError'&&error.name!=='InvalidStateError')throw error;}
  pick(event);
 });
 wheel.addEventListener('pointermove',event=>{if(wheel.hasPointerCapture(event.pointerId))pick(event);});
 for(const code of swatches){
  const b=button('',()=>setRgb(caseTextRgb('#'+code)));b.style.backgroundColor='#'+code;b.setAttribute('aria-label','#'+code);b.title='#'+code;palette.append(b);
 }
 const form=el('form'),actions=el('div'),error=el('div');error.setAttribute('role','alert');
 const reset=button(t(classicRgb?'toyPaint.reset':'caseText.color.default'),()=>{draft[active]=singleBackground?.defaultColor??null;selectColor();});
 const cancel=button(t('localFiles.action.cancel'),()=>dialog.close()),ok=el('button',t('caseText.color.ok'));
 const note=el('p',t(classicRgb?'toyPaint.help':'caseText.color.help'));note.hidden=true;
 const help=button(t('dialog.help'),()=>{note.hidden=!note.hidden;help.setAttribute('aria-expanded',String(!note.hidden));});
 help.setAttribute('aria-expanded','false');
 ok.type='submit';ok.className='nd-default';actions.className='case-color-actions';actions.append(reset,ok,cancel,help);
 for(const input of [...rgbInputs,...hsvInputs,hex])input.required=true;
 async function save(){
  try{await setting.set(draft);dialog.close();}
  catch{error.textContent=t(classicRgb?'toyPaint.error':'caseText.color.saveError');ok.disabled=false;}
 }
 // Worker event callbacks cross the page bridge synchronously.
 form.addEventListener('submit',event=>{
  event.preventDefault();if(ok.disabled)return;ok.disabled=true;void save();
 });
 visual.append(wheel,palette,sample);controls.append(visual,fields);
 if(!singleBackground)form.append(parts);
 form.append(controls,error,note,actions);
 dialog.append(form);
 classicFlowDialog(dialog,{title,closeLabel:t('dialog.closeWindow'),width:372,onClose:classicRgb?()=>dialog.close():()=>form.requestSubmit(),
  buttons:[...parts.children,reset,ok,cancel,help],edits:[hex,...rgbInputs,...hsvInputs]});
 dialog.addEventListener('keydown',event=>event.stopPropagation());
 dialog.addEventListener('close',()=>{dialog.remove();if(singleBackground?.closed)singleBackground.closed();else if(opener.isConnected)opener.focus();},{once:true});
 (singleBackground?.container??opener.parentElement).append(dialog);update();dialog.showModal();hex.focus();hex.select();
 return dialog;
}
