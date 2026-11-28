// A small document model for the shared menu bar (web/shared/browser-application-menu-platform.js) as the Oddballz page
// uses it (app.js bindOddballzMenubar): enough of an element for the platform to build its headings, menus and rows.
export function listeners(){
 const map=new Map();
 return{addEventListener(type,fn){if(!map.has(type))map.set(type,[]);map.get(type).push(fn);},
  removeEventListener(type,fn){const list=map.get(type)??[],at=list.indexOf(fn);if(at>=0)list.splice(at,1);},
  fire(type,event={}){for(const fn of [...map.get(type)??[]])fn(event);return event;}};
}
// base: the object that becomes the element (a test's own node, which keeps its listeners, or a new one).
export function menuElement(doc,tagName,props={},base=listeners()){
 const attributes={};
 return Object.assign(base,{tagName,ownerDocument:doc,style:{},dataset:{},children:[],parentElement:null,hidden:false,disabled:false,textContent:'',offsetLeft:0,id:'',
  setAttribute(key,value){attributes[key]=String(value);},getAttribute:key=>attributes[key]??null,
  appendChild(child){child.parentElement=this;this.children.push(child);return child;},
  insertBefore(child,before){child.remove?.();child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},
  remove(){const parent=this.parentElement;if(parent)parent.children=parent.children.filter(child=>child!==this);this.parentElement=null;},
  replaceWith(other){const parent=this.parentElement;other.parentElement=parent;parent.children[parent.children.indexOf(this)]=other;this.parentElement=null;},
  contains(node){return node===this||this.children.some(child=>child.contains(node));},
  // The platform asks a menu for its first row a press can use; the page asks the bar for a heading by its key, and
  // the FPS / TPS readout asks it for its first icon (shared/browser-rate-overlay.js).
  querySelector(selector){
   if(selector===':scope > [data-port-command]')return this.children.find(child=>child.dataset?.portCommand)??null;
   const key=selector.match(/^\[data-ui-control="([^"]+)"\]$/)?.[1];
   if(key===undefined&&selector!=='button:not(:disabled)')throw Error('Unexpected selector '+selector);
   for(const child of this.children){
    if(key===undefined?child.tagName==='BUTTON'&&!child.disabled:child.dataset.uiControl===key)return child;
    const found=child.querySelector(selector);if(found)return found;
   }
   return null;
  },
  // A document that can fire events is told of the focus, as a browser tells it (the bar closes its menu on a focus outside).
  focus(){doc.activeElement=this;doc.fire?.('focusin',{target:this});},
  click(){if(!this.disabled)this.fire('click',{target:this});}},props);
}
// The bar's own document for a test whose document is a plain EventTarget: the platform makes its elements here and
// listens on the test's document.
export const menuDocument=doc=>({createElement:tag=>menuElement(doc,tag.toUpperCase()),
 addEventListener:(...args)=>doc.addEventListener(...args),removeEventListener:(...args)=>doc.removeEventListener(...args)});
