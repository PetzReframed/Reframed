// Browser-only controls. Remap to the original Space/arrow messages and virtual
// keys; never edit native resources or pet files. Mouse/touch bindings stay fixed.
export const BROWSER_KEYBINDS_KEY='petz-port.keybinds';
export const BROWSER_KEYBIND_ACTIONS=Object.freeze([
 {id:'photo',code:'Space',vk:32},{id:'menu',code:'KeyM'},
 {id:'up',code:'ArrowUp',vk:38},{id:'down',code:'ArrowDown',vk:40},
 {id:'left',code:'ArrowLeft',vk:37},{id:'right',code:'ArrowRight',vk:39},
].map(Object.freeze));
export const BROWSER_KEYBIND_DEFAULTS=Object.freeze(Object.fromEntries(BROWSER_KEYBIND_ACTIONS.map(a=>[a.id,a.code])));
export const BROWSER_KEYBIND_CODES=Object.freeze(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
 ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',c=>'Key'+c),...Array.from('0123456789',c=>'Digit'+c)]);
export function validateBrowserKeybinds(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==BROWSER_KEYBIND_ACTIONS.length||BROWSER_KEYBIND_ACTIONS.some(a=>!Object.hasOwn(value,a.id)))throw TypeError('Invalid key bindings.');
 const seen=new Set();
 for(const code of Object.values(value)){
  if(code===null)continue;
  if(!BROWSER_KEYBIND_CODES.includes(code))throw TypeError('Unsupported game key.');
  if(seen.has(code))throw TypeError('Each key can be assigned to only one control.');
  seen.add(code);
 }
 return {...value};
}
export function createBrowserKeybindSettings({storage=null}={}){
 let state={...BROWSER_KEYBIND_DEFAULTS};const listeners=new Set();
 try{const saved=JSON.parse(storage?.getItem(BROWSER_KEYBINDS_KEY)??'null');if(saved?.version===1&&saved.bindings&&!Object.hasOwn(saved.bindings,'menu')){
  const menu=Object.values(saved.bindings).includes('KeyM')?null:'KeyM';
  state=validateBrowserKeybinds({...saved.bindings,menu});
 }else if(saved?.version===2)state=validateBrowserKeybinds(saved.bindings);}catch{}
 return Object.freeze({
  snapshot:()=>({...state}),
  match:code=>BROWSER_KEYBIND_ACTIONS.find(a=>state[a.id]===code)??null,
  apply(value){
   const next=validateBrowserKeybinds(value);
   storage?.setItem(BROWSER_KEYBINDS_KEY,JSON.stringify({version:2,bindings:next}));
   state=next;for(const listener of listeners)listener();return {...state};
  },
  subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
 });
}

// The worker and page agree on which key belongs to the focused client or its Case gear.
export function browserMenuShortcutEvent(event){
 if(!['keydown','keyup'].includes(event.type)||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return false;
 const target=event.target,scope=target?.closest?.('[data-menu-shortcut]');
 if(!scope?.dataset?.menuShortcut||scope.dataset.menuShortcut!==event.code||target.closest('[inert]'))return false;
 return scope.dataset.petzMenuToggle==='true'||!target.closest('input,textarea,select,button,[contenteditable]:not([contenteditable="false"]),[role="dialog"],[role="menu"]');
}

// Keys whose browser default action is cancelled on a focused game client surface
// without blocking the main thread on the worker's message loop.
const CLIENT_NON_VK_CODES=new Set(['Fn','FnLock','Help','Eject','Power','WakeUp','Lang5','Hyper','Super','Turbo','Abort','Resume','Suspend','Again','Copy','Cut','Find','Open','Paste','Props','Select','Undo','Hiragana','Katakana','NumpadBackspace','NumpadClear','NumpadClearEntry','NumpadHash','NumpadMemoryAdd','NumpadMemoryClear','NumpadMemoryRecall','NumpadMemoryStore','NumpadMemorySubtract','NumpadParenLeft','NumpadParenRight','NumpadStar','Unidentified','KanaMode','Lang1','Lang3','Lang4','Convert','IntlYen']);
export function browserClientGameKeyPrevented(event){
 const code=event.code;
 if(typeof code!=='string'||!code||CLIENT_NON_VK_CODES.has(code))return false;
 if(code==='PrintScreen'&&event.type!=='keyup')return false;
 return /^(?:Key[A-Z]|Digit\d|F(?:[1-9]|1\d|2[0-4])|Numpad(?:[0-9]|Multiply|Subtract|Add|Decimal|Equal|Comma|Enter|Divide)|Escape|Minus|Equal|Backspace|Tab|BracketLeft|BracketRight|Enter|ControlLeft|ControlRight|Semicolon|Quote|Backquote|ShiftLeft|ShiftRight|Backslash|Comma|Period|Slash|AltLeft|AltRight|Space|CapsLock|NumLock|ScrollLock|Pause|PrintScreen|IntlBackslash|Lang2|IntlRo|NonConvert|Home|ArrowUp|PageUp|ArrowLeft|ArrowRight|End|ArrowDown|PageDown|Insert|Delete|MetaLeft|MetaRight|ContextMenu|Sleep|MediaTrackPrevious|MediaTrackNext|AudioVolumeMute|LaunchApp2|MediaPlayPause|MediaStop|AudioVolumeDown|AudioVolumeUp|BrowserHome|BrowserSearch|BrowserFavorites|BrowserRefresh|BrowserStop|BrowserForward|BrowserBack|LaunchApp1|LaunchMail|MediaSelect)$/.test(code);
}

// The camera dialog owns its shortcut even while a checkbox or button has focus.
// Shared by its worker listener and the page, which must cancel browser activation
// before a busy worker can answer. Text entry and other dialogs keep their keys.
export function browserPhotoShortcutEvent(event){
 if(!['keydown','keyup'].includes(event.type)||event.isComposing||event.ctrlKey||event.altKey||event.metaKey)return false;
 const target=event.target,scope=target?.closest?.('[data-photo-shortcut]');
 if(!scope?.dataset?.photoShortcut||scope.dataset.photoShortcut!==event.code||target.closest('[inert]'))return false;
 if(target.closest('textarea,select,[contenteditable]:not([contenteditable="false"])'))return false;
 const input=target.closest('input');
 return !input||['checkbox','radio','button','submit','reset'].includes(input.type);
}
