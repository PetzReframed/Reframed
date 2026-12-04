"""Mobile General reflow without optional controls, modal stacking and desktop restoration."""
import json, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.petz.check_browser_mobile_layout import SETUP

ROOT=Path(__file__).parents[2]
GENERAL=r'''async extra=>{
 const {installClassicDialogStyle}=await import('/shared/browser-classic-dialog-style.js');installClassicDialogStyle(document);
 const f=fixture,make=(tag,parent,style)=>{const n=document.createElement(tag);Object.assign(n.style,style);parent.append(n);return n;};
 const overlay=make('div',f.workspace,{position:'absolute',inset:'0',zIndex:'100'}),d=make('div',overlay,{position:'absolute',left:'172px',top:'100px',width:'546px',height:'480px',font:'11px Arial'});d.dataset.nativeDialogId='128';d.className='nd-window';
 const caption=make('div',d,{position:'absolute',left:'3px',top:'3px',right:'3px'});caption.className='nd-caption';caption.textContent='General Options';
 const client=make('div',d,{position:'absolute',left:'3px',right:'3px',top:'24px',bottom:'3px',overflow:'hidden'});
 f.commands=[];f.originalControls=new Map();
 const button=(id,text,x,y)=>{const b=make('button',client,{position:'absolute',left:x+'px',top:y+'px',width:'240px',height:'18px'});b.dataset.nativeControlId=String(id);b.className='nd-check';b.textContent=text;b.addEventListener('click',()=>f.commands.push(id));f.originalControls.set(id,b);return b;};
 // Five more groups in a second column: the reflowed column is then taller than a landscape phone's window, as the
 // real dialog's is, so that it has to scroll.
 for(const i of [0,1,2,3,4]){const g=make('div',client,{position:'absolute',left:'270px',top:(6+i*65)+'px',width:'255px',height:'60px'});g.className='nd-group';g.setAttribute('role','group');g.textContent='Group '+(i+4);button(1040+i,'Option '+(i+4),276,25+i*65);}
 for(const [i,id,text]of [[0,1028,'Petz Door Locked'],[1,1019,'Mouse Holes Closed'],[2,1035,'Enabled']]){
  const group=make('div',client,{position:'absolute',left:'6px',top:(6+i*65)+'px',width:'255px',height:'60px'});group.className='nd-group';group.setAttribute('role','group');group.textContent=['Supply Case','Play Scenes','Weather Effects'][i];button(id,text,12,25+i*65);
 }
 button(1139,'Reset',12,210);button(1,'OK',195,420).style.display='none';button(2,'Cancel',270,420);button(9,'Help',345,420); //OK is hidden, as the port's layout hides it
 if(extra){const e=make('div',client,{position:'absolute',inset:'0',pointerEvents:'none'});e.dataset.portGeneralOptions='true';const row=make('label',e,{position:'absolute',left:'12px',top:'65px',width:'240px',height:'18px'});row.textContent='Optional browser setting';}
 f.general={overlay,d,caption,client};f.layout.refresh();
}'''

def main():
    out=ROOT/'local/mobile-general-layout';out.mkdir(parents=True,exist_ok=True)
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'web')));threading.Thread(target=server.serve_forever,daemon=True).start();results=[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                for extra in (False,True):
                    page=browser.new_page(viewport={'width':390,'height':844});page.goto(f'http://127.0.0.1:{server.server_port}/');page.evaluate(SETUP);page.evaluate(GENERAL,extra);page.wait_for_timeout(100)
                    result=page.evaluate('''()=>{const g=fixture.general,b=g.d.querySelector('[data-native-control-id="1019"]'),r=b.getBoundingClientRect(),c=g.caption.getBoundingClientRect();return{row:r.height,font:parseFloat(getComputedStyle(b).fontSize)*r.width/b.offsetWidth,captionVisible:g.caption.contains(document.elementFromPoint(c.x+20,c.y+c.height/2)),modalZ:g.overlay.style.zIndex,barZ:fixture.menu.style.zIndex}}''')
                    assert result['font']>=15.9 and result['row']>=43.9 and result['captionVisible'],result
                    assert result['modalZ']=='100' and result['barZ']=='1',result
                    # Reflow changes presentation only: native control identity and its
                    # original command handler must survive both fitting and scrolling.
                    page.locator('[data-native-control-id="1019"]').click()
                    assert page.evaluate('fixture.commands')==[1019]
                    assert page.locator('[data-native-control-id="1019"]').evaluate('e=>e===fixture.originalControls.get(1019)')
                    page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(100)
                    scroll=page.evaluate('''()=>{const c=fixture.general.client;return{height:c.clientHeight,extent:c.scrollHeight,action:getComputedStyle(c).touchAction};}''')
                    assert scroll['extent']>scroll['height'] and 'pan-y' in scroll['action'],scroll
                    page.locator('[data-native-control-id="9"]').click()
                    assert page.evaluate('fixture.commands')==[1019,9]
                    assert page.evaluate('fixture.general.client.scrollTop')>0,'last native command must remain reachable without an extension spacer'
                    page.evaluate('fixture.general.client.scrollTop=0')
                    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(100)
                    page.evaluate('''()=>{const o=document.createElement('div');Object.assign(o.style,{position:'absolute',inset:'0',zIndex:'101'});const b=document.createElement('button');Object.assign(b.style,{position:'absolute',left:'200px',top:'200px',width:'300px',height:'80px'});b.textContent='Nested modal';o.append(b);fixture.workspace.append(o);fixture.nested=o;}''');page.wait_for_timeout(100)
                    assert page.get_by_role('button',name='Nested modal').evaluate('''e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}'''),'nested native modal must stay above General Options'
                    page.screenshot(path=str(out/f'nested-extra-{extra}.png'));page.evaluate('fixture.nested.remove()')
                    page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(100)
                    assert page.evaluate('fixture.general.d.style.width')=='546px'
                    assert page.locator('[data-native-control-id="1019"]').evaluate('e=>e.style.height')=='18px'
                    assert page.evaluate('fixture.general.client.style.overflow')=='hidden'
                    page.evaluate('fixture.layout.dispose()');assert page.evaluate('fixture.menu.style.zIndex')==''
                    results.append({'extension':extra,**result,'nestedVisible':True,'desktopRestored':True,'nativeHandlersRetained':True,'scroll':scroll});page.close()
            finally:browser.close()
        (out/'evidence.json').write_text(json.dumps(results,indent=2),encoding='utf-8');print(json.dumps(results))
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
