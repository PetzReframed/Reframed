// File Manager and the desktop draft pane use the same column widths for
// headings and rows. Only File Manager has a leading checkbox column.
const MiB=1024*1024,GiB=1024*MiB;
export const localFilesSize=(t,n)=>n<MiB?t('localFiles.size.kb',{size:n>0?Math.max(1,Math.round(n/1024)):0}):n<GiB?t('localFiles.size.mb',{size:(n/MiB).toFixed(1)}):t('localFiles.size.gb',{size:(n/GiB).toFixed(1)});

export function createFileList(node,t,columns,checkWidth){
 const list=node('div'),header=node('div');
 list.className='nd-list nd-sunken nd-scroll';
 list.setAttribute('role','listbox');
 Object.assign(list.style,{position:'relative',overflowY:'auto',display:'flex',flexDirection:'column',boxSizing:'border-box'});
 header.setAttribute('aria-hidden','true');
 header.dataset.localFilesHeader='true';
 Object.assign(header.style,{flex:'none',position:'sticky',top:'-2px',zIndex:'1',display:'flex',gap:'0 6px',padding:'1px 3px',background:'#d4d0c8',color:'#000',boxShadow:'inset -1px -1px #808080,inset 1px 1px #fff'});
 function cell(text,basis,name){
  const c=node('span',text);
  c.dataset.column=name;
  Object.assign(c.style,{flex:basis,minWidth:'0',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',textAlign:name==='size'?'right':'left'});
  return c;
 }
 if(checkWidth)header.append(cell('',checkWidth,'check'));
 for(const [name,basis] of columns)header.append(cell(t('localFiles.column.'+name),basis,name));
 function appendCells(row,texts){
  row.style.display='flex';
  row.style.gap='0 6px';
  columns.forEach(([column,basis],i)=>row.append(cell(texts[i],basis,column)));
 }
 return {list,header,appendCells};
}

export function selectFileOption(row,selected,disclosure=false){
 row.setAttribute(disclosure?'aria-pressed':'aria-selected',String(selected));
 row.tabIndex=selected?0:-1;
 row.style.background=selected?'#0a246a':'#fff';
 row.style.color=selected?'#fff':row.dataset.off==='true'?'#808080':'#000';
}

export function fileOption(node,label,selected,choose,disclosure=false){
 const b=node('button',label);
 b.type='button';
 if(!disclosure)b.setAttribute('role','option');
 selectFileOption(b,selected,disclosure);
 Object.assign(b.style,{flex:'none',font:'inherit',letterSpacing:'inherit',textAlign:'left',border:'0',borderRadius:'0',margin:'0',padding:'1px 3px',minHeight:'15px',cursor:'default',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'});
 b.addEventListener('click',choose);
 return b;
}

export function fileListDestination(key,box,header,rows,at){
 if(!rows.length)return -1;
 const page=Math.max(1,Math.floor((box.clientHeight-header.offsetHeight)/rows[0].offsetHeight)||1);
 switch(key){
  case 'ArrowDown':return Math.min(rows.length-1,at+1);
  case 'ArrowUp':return Math.max(0,at-1);
  case 'Home':return 0;
  case 'End':return rows.length-1;
  case 'PageDown':return Math.min(rows.length-1,at+page);
  case 'PageUp':return Math.max(0,at-page);
  default:return -1;
 }
}
