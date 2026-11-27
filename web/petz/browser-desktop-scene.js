// The native stage uses RGB(1,254,3) for desktop pixels. Convert only that
// exact triplet to alpha on webviews backed by a transparent OS window.
export function createDesktopScenePresentation(page,view){
 let release=null;
 const doc=page.ownerDocument,ns='http://www.w3.org/2000/svg';
 function element(name,attributes){
  const node=doc.createElementNS(ns,name);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
  return node;
 }
 return function setDesktopScene(active){
  if(active===Boolean(release))return;
  if(!active){release();release=null;return;}
  const backgrounds=new Map();
  for(let ancestor=page;ancestor;ancestor=ancestor.parentElement){
   backgrounds.set(ancestor,ancestor.style.background);
   ancestor.style.background=view.__REFRAMED_WIN32_COLOR_KEY__?'rgb(1,254,3)':'transparent';
  }
  const previousFilter=page.style.filter;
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
   page.style.filter='url(#petz-desktop-alpha)';
  }
  release=()=>{
   svg?.remove();page.style.filter=previousFilter;
   for(const [ancestor,background] of backgrounds)ancestor.style.background=background;
  };
 };
}
