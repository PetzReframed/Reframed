import assert from 'node:assert/strict';
import test from 'node:test';
import {createDesktopScenePresentation} from '../../web/petz/browser-desktop-scene.js';

test('Desktop compositor keys only the stage color and restores the page on exit',()=>{
 function element(tag){
  return {tag,style:{background:'white',filter:''},children:[],attrs:{},
   setAttribute(name,value){this.attrs[name]=value;},removeAttribute(name){delete this.attrs[name];},
   append(...nodes){for(const node of nodes)node.parentElement=this;this.children.push(...nodes);},
   remove(){this.parentElement.children=this.parentElement.children.filter(node=>node!==this);}};
 }
 for(const win32 of [false,true]){
  const page=element('main'),workspace=element('div'),viewport=element('div'),body=element('body'),doc={body,adoptedStyleSheets:[],createElementNS:(_ns,tag)=>element(tag)};
  workspace.ownerDocument=doc;body.append(page);page.append(viewport);viewport.append(workspace);
  const present=createDesktopScenePresentation(workspace,{__REFRAMED_WIN32_COLOR_KEY__:win32,CSSStyleSheet:class{replaceSync(css){this.css=css;}}});
  present(true);present(true);
  for(const node of [body,page,viewport,workspace])assert.equal(node.attrs['data-petz-desktop-layer'],'');
  assert.equal(doc.adoptedStyleSheets.length,1);
  if(win32){
   assert.match(doc.adoptedStyleSheets[0].css,/background:rgb\(1,254,3\)!important/);assert.equal(body.children.length,1);
  }else{
   assert.match(doc.adoptedStyleSheets[0].css,/background:transparent!important/);assert.equal(workspace.style.filter,'url(#petz-desktop-alpha)');
   const [filter]=body.children[1].children,[channels,matrix,composite]=filter.children;
   assert.deepEqual(channels.children.map(node=>node.attrs.tableValues.split(' ').indexOf('1')),[1,254,3]);
   assert.equal(matrix.attrs.result,'mask');assert.equal(composite.attrs.in2,'mask');
  }
  present(false);present(false);
  assert.equal(body.children.length,1);assert.equal(page.style.background,'white');
  assert.equal(body.style.background,'white');assert.equal(workspace.style.filter,'');
  assert.equal(doc.adoptedStyleSheets.length,0);
  for(const node of [body,page,viewport,workspace])assert.equal(node.attrs['data-petz-desktop-layer'],undefined);
 }
});
