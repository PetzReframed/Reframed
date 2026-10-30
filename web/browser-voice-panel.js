// Options > Voice Commands... (port addition, command 61203): the controls of
// Petz 4's Voice Rec menu as a browser panel in the style of the other port
// panels: Enable/Disable, Mic On/Off, the ten-step level meter Petz 4 drew in
// its menu bar, Practice, and the last words heard (shown, never stored).
export function createBrowserVoicePanel({container,voice}){
 if(!container?.ownerDocument||!voice)throw TypeError('Voice panel requires a DOM container and the voice controller.');
 const doc=container.ownerDocument;let active=null;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return;active=null;p.unsubscribe();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 function open(){
  close();
  const previous=doc.activeElement,overlay=node('div'),dialog=node('section'),title=node('div','Voice Commands'),body=node('div');
  overlay.dataset.browserOptions='voice';
  Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'#0003'});
  Object.assign(dialog.style,{boxSizing:'border-box',width:'480px',maxWidth:'100%',maxHeight:'100%',overflow:'auto',border:'2px outset ButtonFace',background:'#d4d0c8',color:'#000',boxShadow:'3px 3px 0 #0005',font:'13px Tahoma, sans-serif'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Voice Commands');dialog.tabIndex=-1;
  Object.assign(title.style,{background:'#000080',color:'#fff',fontWeight:'bold',padding:'5px 8px'});body.style.padding='12px';dialog.append(title,body);
  const button=(label,action)=>{const b=node('button',label);b.type='button';Object.assign(b.style,{font:'inherit',padding:'4px 12px',minHeight:'28px'});b.addEventListener('click',()=>{if(!b.disabled)void action();});return b;};
  const intro=node('p','Speak to your pets as in Petz 4: say a pet’s name to get its attention, then a command such as “sit”, “come” or “good”. Audio stays in this browser.');
  const status=node('p'),meter=node('div'),meterText=node('span'),level=node('meter'),heard=node('p'),practiceText=node('p'),error=node('p');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');error.setAttribute('role','alert');Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap'});
  level.min=0;level.max=10;level.low=3;level.setAttribute('aria-label','Microphone level');Object.assign(meterText.style,{font:'12px monospace',marginRight:'8px'});meter.append('Level ',meterText,level);
  const enable=node('label'),check=node('input');check.type='checkbox';check.setAttribute('aria-label','Enable voice commands');enable.append(check,' Enable voice commands');Object.assign(enable.style,{display:'flex',gap:'8px',alignItems:'center'});
  check.addEventListener('change',()=>void(check.checked?voice.enable():voice.disable()));
  const row=node('div');Object.assign(row.style,{display:'flex',flexWrap:'wrap',gap:'6px',margin:'8px 0'});
  const micOn=button('Mic On',()=>voice.micOn()),micOff=button('Mic Off',()=>voice.micOff()),practice=button('Practice',()=>voice.practice(!voice.snapshot().practice));row.append(micOn,micOff,practice);
  const footer=node('div');Object.assign(footer.style,{display:'flex',justifyContent:'flex-end',marginTop:'12px'});footer.append(button('Close',close));
  body.append(intro,enable,row,meter,status,heard,practiceText,error,footer);
  function render(s){
   check.checked=s.enabled||s.engine==='loading';micOn.disabled=!s.enabled||s.engine!=='ready'||s.mic!=='off';micOff.disabled=s.mic==='off';practice.disabled=!s.enabled||s.engine!=='ready';
   practice.textContent=s.practice?'Stop practice':'Practice';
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
