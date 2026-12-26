import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

function splitTopLevel(text,delimiter=','){
 const parts=[];
 let depth=0,start=0;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='('||ch==='[')depth++;
  else if(ch===')'||ch===']')depth--;
  else if(ch===delimiter&&depth===0){
   parts.push(text.slice(start,i));
   start=i+1;
  }
 }
 parts.push(text.slice(start));
 return parts;
}

function selectorSpecificity(selector){
 let ids=0,classes=0,types=0;
 let rest='';
 for(let i=0;i<selector.length;){
  const pseudo=selector.slice(i).match(/^:(is|not|has|where)\(/i);
  if(pseudo){
   const kind=pseudo[1].toLowerCase();
   let depth=1,j=i+pseudo[0].length;
   while(j<selector.length&&depth>0){
    if(selector[j]==='(')depth++;
    else if(selector[j]===')')depth--;
    j++;
   }
   if(kind!=='where'){
    const inner=selector.slice(i+pseudo[0].length,j-1);
    const max=splitTopLevel(inner).map(selectorSpecificity).reduce((best,cur)=>
     cur[0]>best[0]||cur[0]===best[0]&&(cur[1]>best[1]||cur[1]===best[1]&&cur[2]>best[2])?cur:best,[0,0,0]);
    ids+=max[0];classes+=max[1];types+=max[2];
   }
   i=j;
  }else{
   rest+=selector[i++];
  }
 }
 rest=rest.replace(/::[a-z-]+/gi,()=>{types++;return '';});
 ids+=(rest.match(/#[a-z0-9_-]+/gi)??[]).length;
 rest=rest.replace(/#[a-z0-9_-]+/gi,'');
 classes+=(rest.match(/\[[^\]]+\]/g)??[]).length;
 rest=rest.replace(/\[[^\]]+\]/g,'');
 classes+=(rest.match(/\.[a-z0-9_-]+/gi)??[]).length;
 rest=rest.replace(/\.[a-z0-9_-]+/gi,'');
 classes+=(rest.match(/:[a-z0-9_-]+/gi)??[]).length;
 rest=rest.replace(/:[a-z0-9_-]+/gi,'');
 for(const token of rest.split(/[\s>+~]+/).filter(Boolean)){
  if(token!=='*')types++;
 }
 return [ids,classes,types];
}

const beats=(a,b)=>a[0]>b[0]||a[0]===b[0]&&(a[1]>b[1]||a[1]===bestTie(a,b));
function bestTie(a,b){return a[1]===b[1]&&a[2]>b[2];}

test('every panel push-button style outranks classic dialog hover and active overrides',()=>{
 const source=fs.readFileSync(new URL('../src/asset-editor.js',import.meta.url),'utf8');
 const styles=source.match(/const styles=`([\s\S]*?)`;/)[1];
 const classicHover=selectorSpecificity('.nd-window .nd-push:hover:not(:disabled)');
 assert.deepEqual(classicHover,[0,4,0]);
 const pushRules=[];
 for(const match of styles.matchAll(/([^{}@]+)\{[^{}]*\}/g)){
  for(const raw of splitTopLevel(match[1])){
   const selector=raw.trim();
   if(!selector.includes('nd-push')&&!selector.includes('draft-select-toggle')&&!selector.includes('draft-move'))continue;
   pushRules.push(selector);
   const spec=selectorSpecificity(selector);
   assert.ok(beats(spec,classicHover),`${selector} (${spec.join(',')}) must beat .nd-window .nd-push:hover:not(:disabled) (0,4,0)`);
  }
 }
 assert.ok(pushRules.some(s=>s.includes('draft-move')&&s.includes(':hover')));
 assert.ok(pushRules.some(s=>s.includes('draft-move')&&s.includes(':active')));
 assert.ok(pushRules.some(s=>s.includes('draft-select-toggle')&&s.includes(':hover')));
 assert.ok(pushRules.some(s=>s.includes('draft-select-toggle')&&s.includes(':active')));
});

test('Drafts header and action buttons are placed directly above the draft list and pin Select All to the right',()=>{
 const source=fs.readFileSync(new URL('../src/asset-editor.js',import.meta.url),'utf8');
 const countAt=source.indexOf("const count=element(heading,'span')");
 const moveBtnAt=source.indexOf("const moveItems=button(heading,'Move…'");
 const toggleAt=source.indexOf("const selectToggle=button(heading,'Select All'");
 const listAt=source.indexOf('const list=editorDrafts(sidebar,count,');
 const moveAt=source.indexOf('list.element.before(heading,files);');
 assert.ok(countAt>0&&moveBtnAt>countAt&&toggleAt>moveBtnAt,'Item count must precede Move… and Select All so multi-select counts expand leftward');
 assert.ok(listAt>toggleAt&&moveAt>listAt,'Drafts heading and actions must move directly above the draft list after Folders');
});
