// A small document for the unit tests of the Local Files window (web/shared/browser-local-files-window.js) and of
// Oddballz's use of it: enough of an element for the window to build itself (the classic panel, its lists, buttons and
// lines), to be pressed, typed in and looked through. Events bubble from an element to its parents, as the window
// relies on (a row's check box, the lists' keys, the window's Escape and Tab). Nothing is laid out: sizes and scroll
// places are plain numbers a test may set.
const dataName=name=>name.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
// One simple selector: a tag name, [attribute], [attribute=value] or [attribute="value"].
function matches(element,selector){
 const bracket=selector.match(/^\[([a-z-]+)(?:=(?:"([^"]*)"|([^\]]*)))?\]$/);
 if(!bracket)return element.tagName===selector.toUpperCase();
 const [,name,quoted,plain]=bracket,wanted=quoted??plain;
 const value=name.startsWith('data-')?element.dataset[dataName(name)]:name==='tabindex'?String(element.tabIndex):element.getAttribute(name);
 return wanted===undefined?value!==undefined&&value!==null:value===wanted;
}
const matchesAny=(element,selector)=>selector.split(',').some(part=>matches(element,part.trim()));
export function localFilesDocument(){
 const ids=new Map(),frames=[];
 const view={CSSStyleSheet:class{replaceSync(text){this.text=text;}},setTimeout:(work,delay)=>setTimeout(work,delay),
  // A frame is the next turn of the loop; frames a test never waits for are dropped with it.
  requestAnimationFrame:work=>{const id=setImmediate(()=>work(0));frames.push(id);return frames.length;},
  getComputedStyle:element=>({visibility:element.style.visibility??'visible'}),navigator:{}};
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:view,getElementById:id=>ids.get(id)??null};
 view.document=doc;
 function createElement(tag){
  const attributes=new Map(),listeners=new Map();
  const element={tagName:tag.toUpperCase(),ownerDocument:doc,style:{},dataset:{},children:[],parentElement:null,className:'',textContent:'',id:'',title:'',value:'',type:'',
   hidden:false,disabled:false,tabIndex:tag==='button'||tag==='input'?0:-1,files:[],scrollTop:0,scrollHeight:0,clientHeight:0,offsetTop:0,offsetHeight:0,
   setAttribute(name,value){attributes.set(name,String(value));},getAttribute:name=>attributes.get(name)??null,
   get offsetParent(){return this.dataset.fileToggle&&!this.offsetWidth?null:this.parentElement;},
   get isConnected(){return this===doc.body||Boolean(this.parentElement?.isConnected);},
   // A string given to append is a run of text after the element's own.
   append(...nodes){for(const node of nodes){if(typeof node==='string'){this.textContent+=node;continue;}node.remove?.();node.parentElement=this;this.children.push(node);}},
   appendChild(node){this.append(node);return node;},
   replaceChildren(...nodes){for(const child of this.children)child.parentElement=null;this.children=[];this.textContent='';this.append(...nodes);},
   remove(){const parent=this.parentElement;if(parent)parent.children=parent.children.filter(child=>child!==this);this.parentElement=null;},
   contains(node){for(let at=node;at;at=at.parentElement)if(at===this)return true;return false;},
   closest(selector){for(let at=this;at;at=at.parentElement)if(matchesAny(at,selector))return at;return null;},
   querySelectorAll(selector){const found=[];const visit=node=>{for(const child of node.children){if(matchesAny(child,selector))found.push(child);visit(child);}};visit(this);return found;},
   querySelector(selector){return this.querySelectorAll(selector)[0]??null;},
   addEventListener(type,listener){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(listener);},
   removeEventListener(type,listener){const list=listeners.get(type)??[],at=list.indexOf(listener);if(at>=0)list.splice(at,1);},
   // Sends an event here and up through the parents, until a listener stops it. Answers the event.
   fire(type,fields={}){
    let stopped=false;
    const event={type,target:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){stopped=true;},...fields};
    for(let at=this;at&&!stopped;at=at.parentElement)for(const listener of [...at.listeners(type)])listener(event);
    return event;
   },
   listeners:type=>listeners.get(type)??[],
   click(){if(!this.disabled)this.fire('click');},
   focus(){if(this.isConnected)doc.activeElement=this;},
   select(){this.selected=true;}};
  return element;
 }
 doc.createElement=createElement;
 doc.body=createElement('body');
 const add=(id,tag='div',parent=doc.body)=>{const element=createElement(tag);element.id=id;ids.set(id,element);parent?.append(element);return element;};
 return{doc,view,add,createElement};
}
// What a player reads in an element: its own text and its children's.
export const shownText=element=>element.textContent+element.children.map(shownText).join('');
// The open Local Files window in a container, as a test looks at it and presses it.
export function localFilesWindowView(container){
 const overlay=()=>container.children.find(node=>node.dataset.browserOptions==='local-files')??null;
 const one=selector=>overlay()?.querySelector(selector)??null,all=selector=>overlay()?.querySelectorAll(selector)??[];
 const rows=()=>all('[data-local-files-row]'),row=name=>rows().find(node=>node.dataset.localFilesRow===name)??null;
 const button=label=>all('button').find(node=>node.getAttribute('role')!=='option'&&node.textContent===label)??null;
 return{overlay,one,all,rows,row,button,
  openBase(){one('[data-file-directory=base]').click();one('[data-file-directory=base]').click();},
  dialog:()=>overlay()?.children[0]??null,
  folder:id=>all('[data-local-files-folder]').find(node=>node.dataset.localFilesFolder===id)??null,
  names:()=>rows().map(node=>node.dataset.localFilesRow),
  cells:name=>Object.fromEntries(row(name).children.map(cell=>[cell.dataset.column,shownText(cell)])),
  tick:name=>row(name).querySelector('[data-column=check]'),
  status:()=>one('[data-local-files-status]'),
  results:()=>one('[data-local-files-results]').children.map(line=>({kind:line.dataset.result,name:line.dataset.name,code:line.dataset.code??null,text:line.textContent})),
  question:()=>{const node=one('[data-local-files-confirm]');return node.style.display==='none'?null:{kind:node.dataset.kind,text:shownText(node.children[0]),buttons:node.children[1].children};},
  renameBox:()=>{const node=one('[data-local-files-rename]');return node.style.display==='none'?null:node.querySelector('input');},
  usage:()=>one('[data-local-files-usage]').textContent,
  note:()=>shownText(one('[data-local-files-note]')),
  upload:files=>{const input=all('input').find(node=>node.type==='file');input.files=files;input.fire('change');}};
}
// Waits until the window has no operation running (its frame says so) and the turn's promises have settled.
// The window reads each added file after a timer of its own, so this waits on timers too, for up to ten seconds.
export async function localFilesIdle(view,limit=10000){
 for(const start=Date.now();Date.now()-start<limit;){
  await new Promise(resolve=>setTimeout(resolve,1));
  await new Promise(resolve=>setImmediate(resolve));
  const dialog=view.dialog();
  if(!dialog||dialog.getAttribute('aria-busy')==='false')return;
 }
 throw Error('The Local Files window stayed busy.');
}
