import {startDesktopInputRegion} from './browser-desktop-input-region.js';

// The native stage uses RGB(1,254,3) for desktop pixels. Convert only that
// exact triplet to alpha on webviews backed by a transparent OS window.
export function createDesktopScenePresentation(workspace,view){
 let release=null;
 const doc=workspace.ownerDocument,ns='http://www.w3.org/2000/svg';
 function element(name,attributes){
  const node=doc.createElementNS(ns,name);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
  return node;
 }
 return function setDesktopScene(active){
  if(active===Boolean(release))return;
  if(!active){release();release=null;return;}
  const layers=[];
  for(let node=workspace;node;node=node.parentElement){
   node.setAttribute('data-petz-desktop-layer','');
   layers.push(node);
  }
  const key=view.__REFRAMED_WIN32_COLOR_KEY__?'rgb(1,254,3)':'transparent';
  // Fullscreen resizes the workspace. Keep the backdrop keyed even when layout sets new inline colors.
  const sheet=new view.CSSStyleSheet();
  sheet.replaceSync(`
   [data-petz-desktop-layer], [data-petz-desktop-layer] [data-petz-main-window] {background:${key}!important}
   [data-petz-desktop-layer] [data-petz-main-window] {border:0!important}
   [data-petz-desktop-layer] [data-petz-main-window] > [data-desktop-caption] {display:none}
   [data-petz-desktop-layer] [data-petz-main-window] > [data-desktop-menu] {position:absolute;inset:0 0 auto;z-index:1}
   [data-petz-desktop-layer] [data-petz-main-window] > [data-desktop-client] {top:0!important}
   [data-petz-desktop-layer] [data-petz-main-window] canvas {image-rendering:pixelated}
  `);
  doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
  const previousFilter=workspace.style.filter;
  let svg=null;
  if(!view.__REFRAMED_WIN32_COLOR_KEY__){
   svg=element('svg',{width:'0',height:'0','aria-hidden':'true'});
   svg.style.position='absolute';
   const filter=element('filter',{id:'petz-desktop-alpha','color-interpolation-filters':'sRGB'});
   const transfer=element('feComponentTransfer',{'in':'SourceGraphic'});
   for(const [channel,byte] of [['R',1],['G',254],['B',3]]){
    const bins=Array(256).fill(0);bins[byte]=1;
    transfer.append(element('feFunc'+channel,{type:'discrete',tableValues:bins.join(' ')}));
   }
   filter.append(transfer,element('feColorMatrix',{type:'matrix',result:'mask',
    values:'0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 -1 -1 0 3'}),
    element('feComposite',{'in':'SourceGraphic',in2:'mask',operator:'in'}));
   svg.append(filter);doc.body.append(svg);
   workspace.style.filter='url(#petz-desktop-alpha)';
  }
  const stopInput=view.__REFRAMED_DESKTOP_INPUT_REGION__===true?startDesktopInputRegion(workspace,view):null;
  release=()=>{
   stopInput?.();
   svg?.remove();workspace.style.filter=previousFilter;
   doc.adoptedStyleSheets=doc.adoptedStyleSheets.filter(activeSheet=>activeSheet!==sheet);
   for(const node of layers)node.removeAttribute('data-petz-desktop-layer');
  };
 };
}
