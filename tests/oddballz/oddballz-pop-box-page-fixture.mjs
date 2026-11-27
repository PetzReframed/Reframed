export function panelPage(){
 const timers=new Map();let serial=0;const doc={activeElement:null,adoptedStyleSheets:[],ids:new Map(),getElementById:id=>doc.ids.get(id)??null,
  defaultView:{setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id),CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,hidden:false,tabIndex:0,select(){},value:'',textContent:'',parentElement:null,clicks:0,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},append(...items){for(const item of items)this.appendChild(item);},replaceChildren(...items){this.children=[];this.append(...items);},
  appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get firstChild(){return this.children[0]??null;},insertBefore(child,before){child.parentElement=this;const at=this.children.indexOf(before);this.children.splice(at<0?this.children.length:at,0,child);return child;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  click(){this.clicks++;},focus(){doc.activeElement=this;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const playpen=doc.createElement('div');doc.root.append(playpen);doc.ids.set('oddballz-window',playpen);
 const walk=test=>{const out=[];const visit=n=>{for(const c of n.children){if(test(c))out.push(c);visit(c);}};visit(doc.root);return out;};
 const own=name=>walk(n=>n.dataset.popBox===name);
 return{doc,timers,walk,panel:()=>doc.root.children.find(n=>'jukebox'in n.dataset),rows:()=>walk(n=>n.attributes.role==='option'),list:()=>walk(n=>n.attributes.role==='listbox')[0],
  controls:()=>walk(n=>n.tag==='button'&&n.dataset.jukeboxControl),status:()=>walk(n=>n.attributes.role==='status')[0].textContent,
  // The window's own error line (a refused command) and the game's message line (ticks and Add Song).
  alert:()=>walk(n=>n.attributes.role==='alert'&&n.dataset.popBox!=='note')[0].textContent,note:()=>own('note')[0].textContent,
  volume:()=>walk(n=>n.tag==='input'&&n.type==='range')[0],ticks:()=>own('tick'),add:()=>own('add')[0],file:()=>own('file')[0],
  // The window asks the box again (its quarter-second poll).
  poll:()=>[...timers.values()].at(-1)()};
}
