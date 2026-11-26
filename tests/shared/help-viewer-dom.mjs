// A small document for the Help viewer both games share (web/shared/browser-help-viewer.js): elements with styles,
// data, attributes, children and listeners, the selectors the viewer and its tests use (a tag, [name], [name=value]
// and several of those together, a list of them with commas), focus, and a game area to put the viewer in. Events do
// not bubble: a test fires one on the element whose listener it means (fire).
const camel=name=>name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
function attribute(element,name){
 if(name.startsWith('data-'))return element.dataset[camel(name)];
 if(name in element.attributes)return element.attributes[name];
 return element[name]===undefined||element[name]===null||element[name]===''?undefined:String(element[name]);
}
function matches(element,selector){
 return selector.split(',').some(one=>{
  const tag=/^[a-z][a-z0-9]*/i.exec(one.trim())?.[0],tests=[...one.matchAll(/\[([a-z-]+)(?:=(?:"([^"]*)"|([^\]]*)))?\]/g)];
  if(tag&&element.tag!==tag)return false;
  return tests.every(([,name,quoted,plain])=>{const value=attribute(element,name);return quoted??plain?value===(quoted??plain):value!==undefined;});
 });
}
export function helpViewerDom(){
 const doc={activeElement:null,adoptedStyleSheets:[],listeners:new Map(),timers:[],opened:[],
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  removeEventListener(){},
  // A press anywhere: the document's capture listeners (the viewer's outside-press rule) see it first.
  press(target){for(const fn of this.listeners.get('pointerdown')??[])fn({target,button:0,isPrimary:true});},
  defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}},getComputedStyle:e=>e.style,setTimeout(fn){doc.timers.push(fn);},open(...args){doc.opened.push(args);}}};
 doc.createElement=tag=>{
  const element={tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),parentElement:null,textContent:'',className:'',
   disabled:false,hidden:false,tabIndex:0,value:'',offsetWidth:0,offsetHeight:0,offsetLeft:0,offsetTop:0,
   get classList(){const el=this;return{add(...names){el.className=[...new Set([...el.className.split(' ').filter(Boolean),...names])].join(' ');},contains:name=>el.className.split(' ').includes(name)};},
   setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},removeAttribute(k){delete this.attributes[k];},
   appendChild(child){child.parentElement?.children.splice(child.parentElement.children.indexOf(child),1);child.parentElement=this;this.children.push(child);return child;},
   append(...children){for(const child of children)this.appendChild(child);},
   replaceChildren(...children){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...children);},
   remove(){if(this.parentElement){this.parentElement.children.splice(this.parentElement.children.indexOf(this),1);this.parentElement=null;}},
   contains(node){return node===this||this.children.some(child=>child.contains(node));},
   get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},
   querySelectorAll(selector){const out=[],visit=node=>{for(const child of node.children){if(matches(child,selector))out.push(child);visit(child);}};visit(this);return out;},
   querySelector(selector){return this.querySelectorAll(selector)[0]??null;},
   addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
   removeEventListener(type,fn){const list=this.listeners.get(type)??[];if(list.includes(fn))list.splice(list.indexOf(fn),1);},
   fire(type,event={}){event.target??=this;event.preventDefault??=()=>{event.defaultPrevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of [...this.listeners.get(type)??[]])fn(event);return event;},
   click(){return this.fire('click');},
   focus(){doc.activeElement=this;},scrollIntoView(){},setPointerCapture(){},
   getBoundingClientRect(){return{left:0,top:0,right:0,bottom:0,width:0,height:0};}};
  return element;
 };
 doc.root=doc.createElement('main');doc.body=doc.createElement('body');
 const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();
 return{doc,container:doc.root,prior};
}
// Every element under node, in tree order; its own text and its descendants'.
export const helpViewerNodes=(node,out=[])=>{for(const child of node.children){out.push(child);helpViewerNodes(child,out);}return out;};
export const helpViewerText=node=>node.textContent+node.children.map(helpViewerText).join('');
