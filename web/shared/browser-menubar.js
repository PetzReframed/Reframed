// Browser presentation shared by the native Petz menu graph and Oddballz's authored menus.
export function presentBrowserMenubar(bar){
 bar.setAttribute('role','menubar');
 Object.assign(bar.style,{display:'flex',height:'22px',background:'ButtonFace',color:'ButtonText',font:'12px Tahoma, sans-serif'});
}

export function presentBrowserMenuItem(item,role='menuitem'){
 item.setAttribute('role',role);
 Object.assign(item.style,{font:'inherit',color:'inherit',background:'ButtonFace',border:'0',padding:'2px 8px',textAlign:'left'});
}

export function presentBrowserMenuPanel(panel){
 panel.setAttribute('role','menu');
 Object.assign(panel.style,{display:'flex',flexDirection:'column',overflow:'auto',padding:'2px',border:'1px solid ButtonShadow',background:'ButtonFace',boxShadow:'2px 2px 3px #0005'});
}

export function bindBrowserMenuDismissal(doc,{isOpen,contains,dismiss}){
 const outside=event=>{if(isOpen()&&!contains(event.target))dismiss(event);};
 const blur=()=>{if(isOpen())dismiss();};
 doc.addEventListener('pointerdown',outside,true);
 doc.addEventListener('focusin',outside,true);
 doc.defaultView?.addEventListener('blur',blur);
 return ()=>{
  doc.removeEventListener('pointerdown',outside,true);
  doc.removeEventListener('focusin',outside,true);
  doc.defaultView?.removeEventListener('blur',blur);
 };
}
