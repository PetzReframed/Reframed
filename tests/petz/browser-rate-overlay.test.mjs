import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserRateOverlaySetting,createBrowserRateOverlay,BROWSER_RATE_OVERLAY_KEY} from '../../web/shared/browser-rate-overlay.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const store=(initial={})=>{const m=new Map(Object.entries(initial));return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),map:m};};
function dom(){
 let now=0;const timers=new Map();let nextTimer=1;
 const view={performance:{now:()=>now},setInterval:(fn,ms)=>{timers.set(nextTimer,{fn,ms});return nextTimer++;},clearInterval:id=>timers.delete(id)};
 const doc={defaultView:view,createTextNode:nodeValue=>({nodeValue}),createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],setAttribute(k,v){this.attributes[k]=v;},appendChild(c){this.children.push(c);c.parent=this;},remove(){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}})};
 const container=doc.createElement('div');container.ownerDocument=doc;
 const advance=ms=>{now+=ms;for(const {fn}of [...timers.values()])fn();};
 return{view,doc,container,timers,advance};
}

test('the overlay setting is off by default, persists per browser and notifies on change',()=>{
 assert.equal(createBrowserRateOverlaySetting().enabled,false);
 const storage=store(),setting=createBrowserRateOverlaySetting({storage}),seen=[];setting.subscribe(v=>seen.push(v));
 assert.equal(setting.enabled,false);setting.set(true);setting.set(true);assert.equal(storage.map.get(BROWSER_RATE_OVERLAY_KEY),'true');assert.deepEqual(seen,[true]);
 assert.equal(createBrowserRateOverlaySetting({storage}).enabled,true,'a new page reads the stored choice');
 setting.set(false);assert.equal(storage.map.get(BROWSER_RATE_OVERLAY_KEY),'false');assert.equal(createBrowserRateOverlaySetting({storage:store({[BROWSER_RATE_OVERLAY_KEY]:'yes'})}).enabled,false);
 const throwing={getItem(){throw Error('denied');},setItem(){throw Error('denied');}},fallback=createBrowserRateOverlaySetting({storage:throwing});fallback.set(true);assert.equal(fallback.enabled,true);
});

test('stopped, the overlay creates nothing and runs no timer; started, it shows FPS and TPS over the last second',()=>{
 const f=dom();let frames=0,ticks=0,reads=0;const overlay=createBrowserRateOverlay({container:f.container,counters:()=>{reads++;return{frames,ticks};}});
 assert.equal(f.container.children.length,0);assert.equal(f.timers.size,0);assert.equal(reads,0);
 overlay.start();overlay.start();assert.equal(f.container.children.length,1);assert.equal(f.timers.size,1);assert.equal([...f.timers.values()][0].ms,500);
 const element=f.container.children[0],text=()=>element.children[0].nodeValue;assert.equal(element.dataset.rateOverlay,'true');assert.equal(element.style.pointerEvents,'none');assert.equal(element.style.textOverflow,'ellipsis');
 assert.equal(text(),'FPS –  TPS –');
 frames=30;ticks=10;f.advance(500);assert.equal(text(),'FPS 60  TPS 20');
 frames=50;ticks=20;f.advance(500);assert.equal(text(),'FPS 50  TPS 20','rates span the last second');
 frames=60;ticks=30;f.advance(500);assert.equal(text(),'FPS 30  TPS 20');
 overlay.stop();assert.equal(f.container.children.length,0);assert.equal(f.timers.size,0);const after=reads;f.advance(500);assert.equal(reads,after);
 overlay.start();assert.equal(f.container.children[0].children[0].nodeValue,'FPS –  TPS –','a restart forgets old samples');overlay.stop();
});

test('stable frame rates only update the visible text when a rate or drawing note changes',()=>{
 const f=dom(),writes=[];
 let frames=0,ticks=0,note='';
 f.doc.createTextNode=initial=>{
  let value=initial;
  return {get nodeValue(){return value;},set nodeValue(next){value=next;writes.push(next);}};
 };
 const overlay=createBrowserRateOverlay({container:f.container,counters:()=>({frames,ticks,note})});
 const advance=()=>{frames+=30;ticks+=10;f.advance(500);};
 overlay.start();advance();advance();advance();
 note='WebGL';advance();advance();
 assert.deepEqual(writes,['FPS –  TPS –','FPS 60  TPS 20','FPS 60  TPS 20  WebGL']);
 overlay.stop();overlay.start();
 assert.equal(writes.at(-1),'FPS –  TPS –  WebGL');
 overlay.stop();
});

test('the readout attaches to the main menu before its actions and follows a replacement bar',()=>{
 const f=dom();
 function menu(){
  const bar=f.doc.createElement('nav'),action=f.doc.createElement('button');
  bar.appendChild(action);bar.querySelector=()=>action;
  bar.insertBefore=(node,before)=>{
   if(node.parent)node.remove();
   bar.children.splice(bar.children.indexOf(before),0,node);node.parent=bar;
  };
  return bar;
 }
 let bar=null;
 const overlay=createBrowserRateOverlay({container:f.container,menuBar:()=>bar,counters:()=>({frames:0,ticks:0,note:'GPU on'})});
 overlay.start();assert.deepEqual(f.container.children,[]);
 bar=menu();f.advance(500);
 const [readout,action]=bar.children;
 assert.equal(readout.dataset.rateOverlay,'true');assert.equal(action.tag,'button');
 assert.match(readout.children[0].nodeValue,/GPU on$/);
 bar.hidden=true;f.advance(500);assert.equal(readout.parent,bar);
 const old=bar;bar=menu();f.advance(500);
 assert.deepEqual(old.children,[action]);assert.equal(bar.children[0],readout);
 overlay.stop();assert.equal(bar.children.length,1);
});
// The readout's words are the page catalog's (overlay.rates, overlay.ratesNote); without the page's i18n, the English
// catalog's. The note stays as given, braces and markup too, and an entry the catalog leaves out stays English.
test('the readout is said in the page catalog\'s words',()=>{
 const shown=(note,options={})=>{const f=dom();let frames=0,ticks=0;const overlay=createBrowserRateOverlay({container:f.container,counters:()=>({frames,ticks,note}),...options});overlay.start();frames=30;ticks=10;f.advance(500);const text=f.container.children[0].children[0].nodeValue;overlay.stop();return text;};
 assert.equal(shown(''),'FPS 60  TPS 20');assert.equal(shown('GPU on',{i18n:createBrowserI18n()}),'FPS 60  TPS 20  GPU on');
 assert.equal(shown('{gpu} <b>',{i18n:createBrowserI18n({messages:{'overlay.rates':'IPS {fps} / MAJ {tps}'}})}),'IPS 60 / MAJ 20  {gpu} <b>');
 assert.equal(shown('GPU on',{i18n:createBrowserI18n({messages:{'overlay.ratesNote':'{note} | {rates}'}})}),'GPU on | FPS 60  TPS 20');
});
test('an unknown counter shows a dash',()=>{
 const f=dom();let ticks=null;const overlay=createBrowserRateOverlay({container:f.container,counters:()=>({frames:0,ticks})});overlay.start();ticks=null;f.advance(500);
 assert.equal(f.container.children[0].children[0].nodeValue,'FPS 0  TPS –');overlay.stop();
 assert.throws(()=>createBrowserRateOverlay({container:f.container}),/counters/);
});

test('coincident samples report unknown rates until the clock advances',()=>{
 const f=dom();let frames=0;
 const overlay=createBrowserRateOverlay({container:f.container,counters:()=>({frames,ticks:0})});
 overlay.start();const text=f.container.children[0].children[0];
 frames=5;f.advance(0);
 assert.equal(text.nodeValue,'FPS –  TPS –');
 frames=10;f.advance(500);
 assert.equal(text.nodeValue,'FPS 20  TPS 0');
 frames=15;f.advance(500);
 assert.equal(text.nodeValue,'FPS 10  TPS 0');
 overlay.stop();
});
