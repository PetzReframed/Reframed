import assert from 'node:assert/strict';
import test from 'node:test';
import {createDesktopScenePresentation} from '../../web/petz/browser-desktop-scene.js';

test('Desktop compositor keys only the stage color and restores the page on exit',()=>{
 function element(tag){
  return {tag,style:{background:'white',filter:''},children:[],attrs:{},
   setAttribute(name,value){this.attrs[name]=value;},
   append(...nodes){for(const node of nodes)node.parentElement=this;this.children.push(...nodes);},
   remove(){this.parentElement.children=this.parentElement.children.filter(node=>node!==this);}};
 }
 for(const win32 of [false,true]){
  const page=element('main'),body=element('body'),doc={body,createElementNS:(_ns,tag)=>element(tag)};
  page.ownerDocument=doc;body.append(page);
  const present=createDesktopScenePresentation(page,{__REFRAMED_WIN32_COLOR_KEY__:win32});
  present(true);present(true);
  if(win32){
   assert.equal(body.style.background,'rgb(1,254,3)');assert.equal(body.children.length,1);
  }else{
   assert.equal(body.style.background,'transparent');assert.equal(page.style.filter,'url(#petz-desktop-alpha)');
   const [filter]=body.children[1].children,[channels,matrix,composite]=filter.children;
   assert.deepEqual(channels.children.map(node=>node.attrs.tableValues.split(' ').indexOf('1')),[1,254,3]);
   assert.equal(matrix.attrs.result,'mask');assert.equal(composite.attrs.in2,'mask');
  }
  present(false);present(false);
  assert.equal(body.children.length,1);assert.equal(page.style.background,'white');
  assert.equal(body.style.background,'white');assert.equal(page.style.filter,'');
 }
});
