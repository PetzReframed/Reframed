import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserLanguageSettings,BROWSER_LANGUAGE_KEY} from '../../web/petz/browser-language-settings.js';
import {createBrowserGeneralOptionsExtension,BROWSER_LANGUAGE_CONTROL} from '../../web/petz/browser-general-options-extension.js';
const store=initial=>{let value=initial,reads=0;return{getItem(){reads++;return value;},setItem(k,v){assert.equal(k,BROWSER_LANGUAGE_KEY);value=v;},get value(){return value;},get reads(){return reads;}};};
test('English default/fallback, explicit selection persistence and cache avoid frame storage reads',()=>{
 for(const initial of [null,'fr','{}']){const storage=store(initial),s=createBrowserLanguageSettings({storage});assert.equal(s.locale,'en');for(let i=0;i<100;i++)assert.equal(s.locale,'en');assert.equal(storage.reads,1);s.set('en');assert.equal(storage.value,'en');assert.equal(createBrowserLanguageSettings({storage}).locale,'en');assert.throws(()=>s.set('fr'),/Unsupported/);assert.equal(storage.value,'en');}
 const s=createBrowserLanguageSettings({storage:{getItem(){throw Error('blocked');},setItem(){throw Error('quota');}}});assert.equal(s.set('en'),'en');
});
const doc={createElement:tag=>({tag,style:{},dataset:{},children:[],listeners:{},setAttribute(k,v){this[k]=v;},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;}})};
const all=n=>n.children.flatMap(c=>[c,...all(c)]),i18n={t:k=>({'general.language.title':'Language','general.language.label':'Language','general.language.en':'English'})[k]??(()=>{throw Error(k)})()};
test('English-only ordinary select honors policy and Cancel/error restores the opening preference exactly once',()=>{
 for(const commandId of [1,2,null]){const writes=[],language={locale:'en',set(v){writes.push(v);this.locale=v;},subscribe(){return()=>writes.push('unsubscribe');}};
 const n=createBrowserGeneralOptionsExtension({language,i18n})(doc),select=all(n).find(x=>x.tag==='select');assert.deepEqual(select.children.map(o=>[o.value,o.textContent]),[['en','English']]);select.value='en';select.listeners.change();assert.deepEqual(writes,['en']);n.finish(null,null,{commandId});n.finish(null,null,{commandId});assert.deepEqual(writes,commandId===1?['en','unsubscribe']:['en','unsubscribe','en']);}
 const language={locale:'en',set(){throw Error('must not write');}};
 assert.equal(createBrowserGeneralOptionsExtension({language,i18n,uiConfiguration:{hidden:[BROWSER_LANGUAGE_CONTROL]}})(doc),null);
 const n=createBrowserGeneralOptionsExtension({language,i18n,uiConfiguration:{disabled:[BROWSER_LANGUAGE_CONTROL]}})(doc),select=all(n).find(x=>x.tag==='select');assert.equal(select.disabled,true);select.value='fr';select.listeners.change();assert.equal(select.value,'en');
});
