// Options > Voice Commands... (port addition, command 61203): the controls of
// Petz 4's Voice Rec menu as a browser panel in the style of the other port
// panels: Enable/Disable, Mic On/Off, the ten-step level meter Petz 4 drew in
// its menu bar, Practice, and the last words heard (shown, never stored),
// plus the choice of speech engine (port addition; browser-voice-capture.js).
// The first time, the status line counts the download of the engine's files, which this browser then keeps
// (browser-voice-engine-store.js); a reason they could not be kept or fetched is said in the error line.
// Drawn as a classic dialog like General Options (browser-classic-dialog-style.js).
import {classicPortPanel,classicPushButton} from '../shared/browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
import {BROWSER_VOICE_ENGINES} from './browser-voice-capture.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
// The reasons with a sentence of their own (voice.error.<code>); any other reads as voice.error.other.
const REASONS=new Set(['missing','unavailable','storage','download','mismatch']);
export function createBrowserVoicePanel({container,voice,i18n=createBrowserI18n()}){
 if(!container?.ownerDocument||!voice)throw TypeError('Voice panel requires a DOM container and the voice controller.');
 const {t}=i18n;const doc=container.ownerDocument;let active=null;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return;active=null;p.unsubscribe();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 function open(){
  close();
  const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,t('voice.title'),close,t('dialog.closeWindow'));
  overlay.dataset.browserOptions='voice';
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('voice.title'));dialog.tabIndex=-1;
  const button=(label,action)=>{const b=classicPushButton(doc,label);b.addEventListener('click',()=>{if(!b.disabled)void action();});return b;};
  const intro=node('p',t('voice.intro'));
  const status=node('p'),meter=node('div'),meterText=node('span'),level=node('meter'),heard=node('p'),practiceText=node('p'),error=node('p');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');error.setAttribute('role','alert');Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap'});
  level.min=0;level.max=10;level.low=3;level.setAttribute('aria-label',t('voice.levelLabel'));level.style.verticalAlign='middle';Object.assign(meterText.style,{font:'12px monospace',marginRight:'8px'});meter.append(t('voice.level'),meterText,level);
  const enable=node('label'),check=node('input');check.type='checkbox';check.setAttribute('aria-label',t('voice.enable'));enable.append(check,t('voice.enable'));Object.assign(enable.style,{display:'flex',gap:'4px',alignItems:'center'});
  check.addEventListener('change',()=>void(check.checked?voice.enable():voice.disable()));
  const engines=node('fieldset'),legend=node('legend',t('voice.engines')),radios=BROWSER_VOICE_ENGINES.map(({id})=>{const row=node('label'),radio=node('input');radio.type='radio';radio.name='petz-voice-engine';radio.value=id;radio.addEventListener('change',()=>{if(radio.checked)void voice.useEngine(id);});row.append(radio,t('voice.engine.'+id));Object.assign(row.style,{display:'flex',gap:'4px',alignItems:'center'});engines.append(row);return radio;});
  engines.prepend(legend);Object.assign(engines.style,{margin:'6px 0',padding:'2px 8px 6px'});
  const row=node('div');Object.assign(row.style,{display:'flex',flexWrap:'wrap',gap:'6px',margin:'8px 0'});
  const micOn=button(t('voice.micOn'),()=>voice.micOn()),micOff=button(t('voice.micOff'),()=>voice.micOff()),practice=button(t('voice.practice'),()=>voice.practice(!voice.snapshot().practice));row.append(micOn,micOff,practice);
  const footer=node('div');Object.assign(footer.style,{display:'flex',justifyContent:'flex-end',marginTop:'12px'});footer.append(button(t('voice.close'),close));
  body.append(intro,enable,engines,row,meter,status,heard,practiceText,error,footer);
  function render(s){
   check.checked=s.enabled||s.engine==='loading';micOn.disabled=!s.enabled||s.engine!=='ready'||s.mic!=='off';micOff.disabled=s.mic==='off';practice.disabled=!s.enabled||s.engine!=='ready';
   practice.textContent=s.practice?t('voice.stopPractice'):t('voice.practice');
   for(const radio of radios){const known=s.engines.find(e=>e.id===radio.value);radio.checked=radio.value===(s.speechEngine??s.engines.find(e=>e.available)?.id??BROWSER_VOICE_ENGINES[0].id);radio.disabled=s.engine==='loading'||known?.available===false;}
   meterText.textContent='='.repeat(s.level)+'-'.repeat(10-s.level);level.value=s.level;
   status.textContent=!s.enabled?t(s.engine==='loading'?'voice.starting':'voice.off'):s.engine==='loading'?t(s.progress!=null?s.phase==='download'?'voice.downloadingProgress':'voice.loadingProgress':'voice.loading',{percent:Math.round(s.progress*100)}):s.engine!=='ready'?t('voice.unavailable'):s.mic==='on'?t(s.focus?'voice.listeningFocus':'voice.listening',{focus:s.focus}):t(s.mic==='starting'?'voice.openingMic':'voice.micOffStatus');
   heard.textContent=s.transcript?t('voice.heard',{transcript:s.transcript,matches:s.matches.length?t('voice.matches',{matches:s.matches.map(m=>m.text).join(t('list.separator'))}):t('voice.noCommand'),timing:s.milliseconds!=null?t('voice.timing',{seconds:(s.milliseconds/1000).toFixed(2)}):''}):'';
   practiceText.textContent=s.practice?t('voice.practicePrompt',{word:s.practice.target?.text??t('voice.noPracticeWord'),message:s.practice.message?'\n'+s.practice.message:''}):'';practiceText.style.whiteSpace='pre-wrap';
   error.textContent=s.errorCode?t('voice.error.'+(REASONS.has(s.errorCode)?s.errorCode:'other'),{detail:String(s.errorDetail??'').slice(0,160)}):s.error;
  }
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}});
  overlay.appendChild(dialog);container.appendChild(overlay);
  active={overlay,previous,unsubscribe:voice.subscribe(render)};render(voice.snapshot());dialog.focus();
 }
 return{open,close,dispose:close};
}
