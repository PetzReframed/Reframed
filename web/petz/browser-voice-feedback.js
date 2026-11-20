// Voice commands (port addition, off by default): what the game took as input.
// Neither game shows this: Petz 5 has no voice code, and Petz 4's recognized
// word callback (4028f0) formats "Recognized '%s'" only into its scratch error
// buffer; the word is shown only by the Practice dialog (411770). This is a
// page element over the game area, never drawn into a native canvas, so game
// pixels and display hashes are unchanged. It exists only after the first
// heard result reaches the game, and each result replaces the text and fades
// out after about two seconds. It sits top centre, under the menu bar, clear
// of the original's hint line at the foot of the game area.
import {createBrowserI18n} from '../shared/browser-i18n.js';
const ENGLISH=createBrowserI18n();
const CONCEPTS=new Set(["userName", "positiveFeedback", "negativeFeedback", "getAttention", "beQuiet", "comeHere", "fetchPrefix", "sit", "rollover", "playDead", "hold", "speak", "up", "down", "hide", "beg", "ball", "stick", "milkBottle", "tossToy", "foodBowl", "brush", "chewMan", "clothes", "shell"]);
// matches: the recognizer's {id, text} list (base-list index, 1000 + i for a
// pet name, -2 for speech that matched no word); words: the game's
// {id, concept, text} vocabulary summary. Returns null for empty speech.
export function browserVoiceFeedbackText({transcript,matches=[],words=[]}={},i18n=ENGLISH){
 const heard=String(transcript??'').trim();if(!heard)return null;
 const {t}=i18n,label=m=>{if(m.id>=1000)return t('voiceFeedback.name',{name:m.text});const concept=words.find(w=>w.id===m.id)?.concept;return CONCEPTS.has(concept)?t('voiceFeedback.concept.'+concept):m.text;};
 const taken=[...new Set(matches.filter(m=>m.id!==-2).map(label))];
 return t('voiceFeedback.heard',{transcript:heard,outcome:taken.length?t('voiceFeedback.commands',{commands:taken.join(t('list.separator'))}):t('voiceFeedback.noCommand')});
}
export function createBrowserVoiceFeedback({container,duration=2000,fade=400}){
 const doc=container?.ownerDocument,view=doc?.defaultView;
 if(!view)throw TypeError('Voice feedback requires a DOM container.');
 let element=null,timer=0;
 function hide(){view.clearTimeout(timer);timer=0;element?.remove();element=null;}
 function show(text){
  if(!text)return;view.clearTimeout(timer);
  if(!element){element=doc.createElement('div');element.dataset.voiceFeedback='true';element.setAttribute('role','status');
   Object.assign(element.style,{position:'absolute',left:'50%',top:'52px',transform:'translateX(-50%)',zIndex:'15',pointerEvents:'none',maxWidth:'90%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',padding:'3px 10px',background:'#000a',color:'#fff',font:'13px Tahoma, sans-serif',borderRadius:'3px'});
   container.appendChild(element);}
  element.textContent=text;element.style.transition='none';element.style.opacity='1';
  timer=view.setTimeout(()=>{element.style.transition=`opacity ${fade}ms`;element.style.opacity='0';timer=view.setTimeout(hide,fade);},duration-fade);
 }
 return Object.freeze({show,hide,dispose:hide,get text(){return element?.textContent??null;}});
}
