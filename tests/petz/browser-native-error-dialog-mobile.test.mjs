import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserNativeErrorDialog} from '../../web/petz/browser-native-error-dialog.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],addEventListener(){},timers:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  get classList(){const el=this;return{contains:c=>(el.className??'').split(/\s+/).includes(c),add:c=>{if(!el.classList.contains(c))el.className=((el.className??'')+' '+c).trim();},toggle:(c,force)=>{const has=el.classList.contains(c),on=force===undefined?!has:Boolean(force);if(on&&!has)el.className=((el.className??'')+' '+c).trim();else if(!on&&has)el.className=(el.className??'').split(/\s+/).filter(x=>x&&x!==c).join(' ');}};},replaceChildren(...children){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...children);},get lastChild(){return this.children.at(-1);},querySelector(selector){return this.querySelectorAll(selector)[0]??null;},contains(e){return this===e||this.children.some(c=>c.contains(e));},scrollIntoView(){},append(...children){for(const child of children)this.appendChild(child);},insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag)||selector==='[aria-selected]'&&c.attributes['aria-selected']!==undefined||selector==='[data-help-label]'&&c.dataset.helpLabel!==undefined)out.push(c);visit(c);}};visit(this);return out;}});
 doc.defaultView.setTimeout=fn=>doc.timers.push(fn);doc.defaultView.getComputedStyle=e=>e.style;doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}

const bytes=s=>new TextEncoder().encode(s+'\0');
test('browser Editor confirmation preserves Unicode and defaults to No with explicit Escape cancellation',async()=>{
 const f=dom(),api=createBrowserNativeErrorDialog({world:{},container:f.container});
 const answer=api.messageBox({kind:'message-box',owner:'editor-delete',cancelResult:7,flags:0x124,title:'Delete Playscene',message:'Delete “Café {name}”?'}),dialog=f.container.children.find(e=>e.tag==='dialog');
 assert.equal(dialog.querySelectorAll('p')[0].textContent,'Delete “Café {name}”?');assert.equal(f.doc.activeElement.textContent,'No');dialog.fire('cancel');assert.equal(await answer,7);assert.equal(f.doc.activeElement,f.prior);
});
test('responsive native message styles install once without changing response IDs, defaults or Escape',async()=>{
 const f=dom(),api=createBrowserNativeErrorDialog({world:{},container:f.container}),intent=flags=>({kind:'message-box',flags,title:bytes('Original title'),message:bytes('Original message')});
 for(const [flags,choice,expected] of [[0x104,'No',7],[4,'Yes',6],[5,'Retry',4],[1,'Escape',2],[0,'Escape',1]]){
  const answer=api.messageBox(intent(flags)),d=f.container.children.find(e=>e.tag==='dialog'),buttons=d.querySelectorAll('button');
  assert.equal(d.dataset.nativeErrorDialog,'true');assert.equal(d.getAttribute('aria-labelledby'),'native-error-title');assert.equal(d.getAttribute('aria-describedby'),'native-error-detail');
  if(flags===0x104){assert.equal(f.doc.activeElement.textContent,'No');d.fire('cancel');assert.equal(api.diagnostics().active,true);assert.equal(buttons.find(e=>e.className==='nd-close').disabled,true);}
  if(choice==='Escape')d.fire('cancel');else buttons.find(e=>e.textContent===choice).fire('click');
  assert.equal(await answer,expected);assert.equal(f.doc.activeElement,f.prior);assert.equal(api.diagnostics().active,false);
 }
 assert.equal(f.doc.adoptedStyleSheets.length,2);const css=f.doc.adoptedStyleSheets[1].text;
 assert.match(css,/@media\(max-width:1055px\)/);assert.match(css,/dialog\[data-native-error-dialog\]/);assert.match(css,/max-height:calc\(100dvh - 24px\)/);assert.match(css,/overflow-wrap:anywhere/);
});
test('every message box ends the capture mode once, before it is shown, and a failing cancellation shows no box',async()=>{
 // Windows sends WM_CANCELMODE to the active window when a message box is displayed; the Application passes the sender as cancelMode.
 const f=dom(),order=[],api=createBrowserNativeErrorDialog({world:{},container:f.container,cancelMode:()=>order.push(f.container.children.find(e=>e.tag==='dialog').open===true?'shown':'before')});
 for(const flags of [0,1,4,5,0x24]){const answer=api.messageBox({kind:'message-box',flags,title:bytes('Title'),message:bytes('Message')}),dialog=f.container.children.find(e=>e.tag==='dialog');assert.equal(dialog.open,true);dialog.querySelectorAll('button').find(e=>e.className.startsWith('nd-push')).fire('click');await answer;}
 assert.deepEqual(order,['before','before','before','before','before']);
 const failing=createBrowserNativeErrorDialog({world:{},container:f.container,cancelMode:()=>{throw Error('window procedure failed');}});
 await assert.rejects(failing.messageBox({kind:'message-box',flags:0,title:bytes('Title'),message:bytes('Message')}),/window procedure failed/);assert.equal(f.container.children.some(e=>e.tag==='dialog'),false);assert.equal(failing.diagnostics().active,false);
});
test('message box captions come from the catalog while the title, the text and every answer stay as given',async()=>{
 // Windows supplies the captions; the game's title and text are bytes it wrote, and markup-looking text stays text.
 const f=dom(),open=()=>f.container.children.find(e=>e.tag==='dialog'),captions=d=>d.querySelectorAll('button').filter(e=>e.className.startsWith('nd-push')).map(e=>e.textContent);
 const intent=flags=>({kind:'message-box',flags,title:bytes('Native {title} <b>'),message:bytes('Literal {name} & <i>')});
 const english=createBrowserNativeErrorDialog({world:{},container:f.container});
 for(const [flags,shown]of [[0,['OK']],[1,['OK','Cancel']],[4,['Yes','No']],[5,['Retry','Cancel']]]){const answer=english.messageBox(intent(flags));assert.deepEqual(captions(open()),shown);open().querySelectorAll('button').find(e=>e.textContent===shown[0]).fire('click');await answer;}
 // A partial catalog: Retry is not given, so it stays English.
 const i18n=createBrowserI18n({messages:{'messageBox.ok':'OK test','messageBox.cancel':'Cancel test','messageBox.yes':'Yes test','messageBox.no':'No test'}}),translated=createBrowserNativeErrorDialog({world:{},container:f.container,i18n});
 for(const [flags,shown,choice,expected]of [[0,['OK test'],'OK test',1],[1,['OK test','Cancel test'],'Cancel test',2],[4,['Yes test','No test'],'Yes test',6],[0x104,['Yes test','No test'],'No test',7],[5,['Retry','Cancel test'],'Retry',4],[0x105,['Retry','Cancel test'],'Cancel test',2]]){
  const answer=translated.messageBox(intent(flags)),d=open();assert.deepEqual(captions(d),shown);
  assert.equal(d.querySelector('h2').textContent,'Native {title} <b>');assert.equal(d.querySelector('p').textContent,'Literal {name} & <i>');
  if(flags&0x100)assert.equal(f.doc.activeElement.textContent,shown[1],'MB_DEFBUTTON2 still focuses the second button');
  d.querySelectorAll('button').find(e=>e.textContent===choice).fire('click');assert.equal(await answer,expected);
 }
 // The box the page raises when a frame picture cannot be opened takes its title from the catalog as text.
 assert.equal(createBrowserI18n().t('picturePicker.openFailed'),'Picture could not be opened');
 const failed=translated.messageBox({kind:'message-box',flags:0x30,title:createBrowserI18n({messages:{'picturePicker.openFailed':'Picture test'}}).t('picturePicker.openFailed'),message:bytes('Decoder {error}')});
 assert.equal(open().querySelector('h2').textContent,'Picture test');assert.equal(open().querySelector('p').textContent,'Decoder {error}');open().fire('cancel');assert.equal(await failed,1);
});
test('message box checkboxes keep Cancel as the initial default and return checkbox state only on OK',async()=>{
 const f=dom(),api=createBrowserNativeErrorDialog({world:{},container:f.container}),open=()=>f.container.children.find(e=>e.tag==='dialog');
 const intent=()=>({kind:'message-box',owner:'cleanup',flags:0x121,title:bytes('Cleanup'),message:bytes('Clean up this room? Toys and clothing will be put away.'),checks:[{id:'keepWalls',labelKey:'cleanup.keepWalls',checked:true},{id:'keepLedges',labelKey:'cleanup.keepLedges',checked:false}]});
 for(const dismissal of ['Cancel','Escape','EnterOnCancel','Close']){
  const answer=api.messageBox(intent()),d=open(),inputs=d.querySelectorAll('input'),labels=d.querySelectorAll('label'),buttons=d.querySelectorAll('button');
  assert.equal(buttons.length,3,'checkboxes do not change button count');
  assert.deepEqual(labels.map(l=>l.querySelector('span').textContent),['Keep Items Hung On Walls','Keep Items On Ledges']);
  assert.deepEqual(inputs.map(i=>i.checked),[true,false]);
  assert.equal(f.doc.activeElement.textContent,'Cancel');
  assert.equal(buttons[2].classList.contains('nd-default'),true);
  inputs[1].checked=true;
  if(dismissal==='Cancel')buttons[2].fire('click');
  else if(dismissal==='Escape')d.fire('cancel');
  else if(dismissal==='Close')buttons[0].fire('click');
  else d.fire('keydown',{key:'Enter',target:buttons[2]});
  assert.equal(await answer,2);
 }
 for(const confirm of ['ClickOk','EnterOnCheck']){
  const answer=api.messageBox(intent()),d=open(),inputs=d.querySelectorAll('input'),buttons=d.querySelectorAll('button'),checksBox=d.children.find(c=>c.className==='nd-msg-checks');
  inputs[0].checked=confirm==='ClickOk';inputs[1].checked=true;
  checksBox.fire('focusin',{target:inputs[1]});
  assert.equal(buttons[1].classList.contains('nd-default'),true,'focusing a checkbox highlights OK as default');
  assert.equal(buttons[2].classList.contains('nd-default'),false);
  if(confirm==='ClickOk')buttons[1].fire('click');
  else d.fire('keydown',{key:'Enter',target:inputs[1]});
  assert.deepEqual(await answer,{result:1,checks:{keepWalls:confirm==='ClickOk',keepLedges:true}});
 }
 assert.match(f.doc.adoptedStyleSheets[1].text,/\.nd-msg-check\{min-height:44px/);
});
