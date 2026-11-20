import {NATIVE_GENERAL_OPTIONS_DIALOG} from '../../web/petz/native-general-options.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserNativeResourceLabels} from '../../web/petz/browser-native-resource-labels.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
const values={'native.main.dialog.128.title':'Options translated','native.main.dialog.128.control.1':'Accept','native.main.dialog.128.control.2':'Discard','native.main.dialog.128.control.9':'Tips && details'};
test('General labels require the canonical module and complete resource/procedure/control identity',()=>{
 const mainModule={name:'Petz5.exe'},calls=[],resolve=createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>{calls.push(key);return values[key];}}}),base={module:mainModule,resourceType:5,id:128,entry:NATIVE_GENERAL_OPTIONS_DIALOG};
 assert.equal(calls.length,25);assert.equal(resolve({...base,part:'title'}),'Options translated');for(const id of [1,2,9])assert.equal(resolve({...base,part:'control',controlId:id}),values[`native.main.dialog.128.control.${id}`]);
 for(const change of [{module:{name:'Petz5.exe'}},{resourceType:6},{id:129},{entry:0x40b0b0},{entry:{address:0x40b0b0}}])assert.equal(resolve({...base,...change,part:'title'}),null);
 assert.equal(resolve({...base,part:'control',controlId:20}),null);assert.equal(resolve({...base,part:'other'}),null);
});
test('mnemonic-free footer allows escaped literal ampersands but rejects unsupported shortcut markers',()=>{
 for(const text of ['&Accept','Accept&','&&&Accept'])assert.throws(()=>createBrowserNativeResourceLabels({mainModule:{},i18n:{t:key=>key.endsWith('.1')?text:values[key]}}),/Unsupported mnemonic.*control\.1/);
 assert.doesNotThrow(()=>createBrowserNativeResourceLabels({mainModule:{},i18n:{t:key=>key.endsWith('.title')?'Options & settings':values[key]}}));
});
test('the real English catalog falls back per key and applies only explicit overrides',()=>{
 const mainModule={},i18n=createBrowserI18n({locale:'unsupported',messages:{'native.main.dialog.128.control.9':'Guidance && tips'}}),resolve=createBrowserNativeResourceLabels({mainModule,i18n}),base={module:mainModule,resourceType:5,id:128,entry:NATIVE_GENERAL_OPTIONS_DIALOG};
 assert.equal(resolve({...base,part:'title'}),'General Options');assert.equal(resolve({...base,part:'control',controlId:1}),'OK');assert.equal(resolve({...base,part:'control',controlId:2}),'Cancel');assert.equal(resolve({...base,part:'control',controlId:9}),'Guidance && tips');
 assert.throws(()=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages:{'native.main.dialog.128.control.1':'&Accept'}})}),/Unsupported mnemonic/);
});
