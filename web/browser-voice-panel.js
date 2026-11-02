// Options > Voice Commands... (port addition, command 61203): the controls of
// Petz 4's Voice Rec menu as a browser panel in the style of the other port
// panels: Enable/Disable, Mic On/Off, the ten-step level meter Petz 4 drew in
// its menu bar, Practice, and the last words heard (shown, never stored),
// plus the choice of speech engine (port addition; browser-voice-capture.js).
// Drawn as a classic dialog like General Options (browser-classic-dialog-style.js).
import {classicPortPanel,classicPushButton} from './browser-classic-dialog-style.js';
import {BROWSER_VOICE_ENGINES} from './browser-voice-capture.js';
export function createBrowserVoicePanel({container,voice}){
 if(!container?.ownerDocument||!voice)throw TypeError('Voice panel requires a DOM container and the voice controller.');
 const doc=container.ownerDocument;let active=null;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return;active=null;p.unsubscribe();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 function open(){
  close();
  const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,'Voice Commands',close);
  overlay.dataset.browserOptions='voice';
  Object.assign(overlay.style,{position:'absolute',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Voice Commands');dialog.tabIndex=-1;
  const button=(label,action)=>{const b=classicPushButton(doc,label);b.addEventListener('click',()=>{if(!b.disabled)void action();});return b;};
  const intro=node('p','Speak to your pets as in Petz 4: say a pet’s name to get its attention, then a command such as “sit”, “come” or “good”. Audio stays in this browser.');
  const status=node('p'),meter=node('div'),meterText=node('span'),level=node('meter'),heard=node('p'),practiceText=node('p'),error=node('p');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');error.setAttribute('role','alert');Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap'});
  level.min=0;level.max=10;level.low=3;level.setAttribute('aria-label','Microphone level');level.style.verticalAlign='middle';Object.assign(meterText.style,{font:'12px monospace',marginRight:'8px'});meter.append('Level ',meterText,level);
  const enable=node('label'),check=node('input');check.type='checkbox';check.setAttribute('aria-label','Enable voice commands');enable.append(check,'Enable voice commands');Object.assign(enable.style,{display:'flex',gap:'4px',alignItems:'center'});
  check.addEventListener('change',()=>void(check.checked?voice.enable():voice.disable()));
  const engines=node('fieldset'),legend=node('legend','Speech engine'),radios=BROWSER_VOICE_ENGINES.map(({id,label})=>{const row=node('label'),radio=node('input');radio.type='radio';radio.name='petz-voice-engine';radio.value=id;radio.addEventListener('change',()=>{if(radio.checked)void voice.useEngine(id);});row.append(radio,label);Object.assign(row.style,{display:'flex',gap:'4px',alignItems:'center'});engines.append(row);return radio;});
  engines.prepend(legend);Object.assign(engines.style,{margin:'6px 0',padding:'2px 8px 6px'});
  const row=node('div');Object.assign(row.style,{display:'flex',flexWrap:'wrap',gap:'6px',margin:'8px 0'});
  const micOn=button('Mic On',()=>voice.micOn()),micOff=button('Mic Off',()=>voice.micOff()),practice=button('Practice',()=>voice.practice(!voice.snapshot().practice));row.append(micOn,micOff,practice);
  const footer=node('div');Object.assign(footer.style,{display:'flex',justifyContent:'flex-end',marginTop:'12px'});footer.append(button('Close',close));
  body.append(intro,enable,engines,row,meter,status,heard,practiceText,error,footer);
  function render(s){
   check.checked=s.enabled||s.engine==='loading';micOn.disabled=!s.enabled||s.engine!=='ready'||s.mic!=='off';micOff.disabled=s.mic==='off';practice.disabled=!s.enabled||s.engine!=='ready';
   practice.textContent=s.practice?'Stop practice':'Practice';
   for(const radio of radios){const known=s.engines.find(e=>e.id===radio.value);radio.checked=radio.value===(s.speechEngine??s.engines.find(e=>e.available)?.id??BROWSER_VOICE_ENGINES[0].id);radio.disabled=s.engine==='loading'||known?.available===false;}
   meterText.textContent='='.repeat(s.level)+'-'.repeat(10-s.level);level.value=s.level;
   status.textContent=!s.enabled?(s.engine==='loading'?'Starting voice commands…':'Voice commands are off.'):s.engine==='loading'?`Loading the speech engine${s.progress!=null?` (${Math.round(s.progress*100)}%)`:''}…`:s.engine!=='ready'?'The speech engine is not available.':s.mic==='on'?`Listening.${s.focus?` Voice focus: ${s.focus}.`:''}`:s.mic==='starting'?'Opening the microphone…':'Microphone off. Press Mic On to start listening.';
   heard.textContent=s.transcript?`Heard “${s.transcript}”${s.matches.length?' → '+s.matches.map(m=>m.text).join(', '):' (no command)'}${s.milliseconds!=null?` (${(s.milliseconds/1000).toFixed(2)} s)`:''}`:'';
   practiceText.textContent=s.practice?`Try speaking the word: ${s.practice.target?.text??'(none)'}${s.practice.message?'\n'+s.practice.message:''}`:'';practiceText.style.whiteSpace='pre-wrap';
   error.textContent=s.error;
  }
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}});
  overlay.appendChild(dialog);container.appendChild(overlay);
  active={overlay,previous,unsubscribe:voice.subscribe(render)};render(voice.snapshot());dialog.focus();
 }
 return{open,close,dispose:close};
}
