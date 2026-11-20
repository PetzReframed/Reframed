"""Bounded real Go To visits: natural Wild West spawns and committed checkpoints.

No RNG, actor state, native options, or gameplay decisions are overridden.
Each newly sampled branch is followed by an abrupt page refresh and real entry.
"""
import json
import struct
import time
from tests.petz import check_browser_native_wild_west_inventory as inventory
from tests.petz.check_browser_native_options import start, EFFECTIVE_STORAGE
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.native_application_context import native

COMMITTED = """()=>{"""+EFFECTIVE_STORAGE+r"""
 const registry=[...values].find(([k])=>/:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4\.00\.00$/i.test(k));
 if(!registry)throw Error('Missing native registry');const rows=JSON.parse(registry[1]).values;
 const read=name=>{const row=rows.find(r=>r.name===name.toUpperCase());if(!row)return null;
 if(row.type!==1)return row.bytes;const path=String.fromCharCode(...row.bytes).split('\0')[0].toLowerCase(),key='petz-native.application.v1-files:lkv:'+path;
 if(!values.has(key))throw Error('Missing committed LKV '+key);return JSON.parse(values.get(key));};
 return{count:read("Host Wild West's ListSize"),rows:read("Host Wild West's AlpoInfo"),generation:localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')!==null};
}"""

from tests.petz.native_manual_close import request_close

def saved_rows(page,state):
    stored=page.evaluate(COMMITTED)
    assert stored['generation'] and stored['count'] is not None,stored
    count=struct.unpack('<i',bytes(stored['count']))[0]
    raw=bytes(stored['rows'] or [])
    assert count>=0 and len(raw)==count*0x2b4,(count,len(raw))
    rows=[]
    for i in range(count):
        row=raw[i*0x2b4:(i+1)*0x2b4]
        rows.append({'path':row[:0x104].split(b'\0')[0].decode('latin1'),'id':struct.unpack_from('<H',row,0x20c)[0]})
    feeder=[r for r in state['toys'] if r['module']=='Toyz/Bird Feeder.toy']
    assert len(feeder)==1 and len(rows)==1,(state,rows)
    assert rows[0]['path'].replace('\\','/').lower().endswith('/toyz/bird feeder.toy') and rows[0]['id']==feeder[0]['id'],(state,rows)
    for name in ('found','tortoise','tumbleweed'):
        actor=state['slots'][name]
        if actor and not actor.get('retired'):assert actor['id'] not in [r['id'] for r in rows],(name,actor,rows)
    return rows

def run(browser,origin,args):
    assert 1<=args.visits<=20,'Use a bounded visit count from 1 to 20'
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page,errors,_,tick=start(context,origin,args.runtime)
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
        def poll(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                state=page.evaluate(SNAPSHOT)
                if state['error'] or errors:raise RuntimeError(state['error'] or '\n'.join(errors))
                notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
                if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for '+expression)
        observed=set();records=[];refreshes=[]
        for visit in range(1,args.visits+1):
            state=inventory.enter(page,poll,tick)
            selected={name for name in ('found','tortoise','tumbleweed') if state['slots'][name] and not state['slots'][name].get('retired')}
            stored=saved_rows(page,state)
            record={'visit':visit,'selected':sorted(selected),'state':state,'committedRows':stored}
            records.append(record);print(json.dumps({'stage':'wild-west-natural-sample',**record}),flush=True)
            new=selected-observed;observed.update(selected)
            if new:
                page.screenshot(path=f'local/wild-west-optional-{args.runtime}-{visit}.png')
                page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
                poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
                fresh=inventory.enter(page,poll,tick);fresh_rows=saved_rows(page,fresh)
                # A fresh document may naturally select a new temporary owner.
                # Any find/Tortoise present must be precisely its InitTemp slot.
                for kind,name in [('wwfind','found'),('tortoise','tortoise')]:
                    expected=fresh['slots'][name]
                    actual=[r['token'] for r in fresh['toys'] if r['kind']==kind]
                    assert actual==([] if expected is None else [expected['token']]),(fresh,name,actual)
                proof={'visit':visit,'branches':sorted(new),'fresh':fresh,'committedRows':fresh_rows}
                refreshes.append(proof);print(json.dumps({'stage':'wild-west-natural-refresh',**proof}),flush=True)
            if observed=={'found','tortoise','tumbleweed'}:break
            if visit<args.visits:
                travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
                retired=native(page,inventory.RETIRED)
                assert all(retired['freed']) and all(retired['clear']),retired
        request_close(page)
        alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='Yes',exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=150)
        closed=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v==0 for v in closed['heap'].values()) and closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
        assert not errors,errors
        print(json.dumps({'stage':'wild-west-natural-accepted','runtime':args.runtime,'visits':len(records),'observed':sorted(observed),'unsampled':sorted({'found','tortoise','tumbleweed'}-observed),'refreshProofs':len(refreshes),'closed':closed}),flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage':'wild-west-natural-failure','errors':errors,'snapshot':page.evaluate('entryModule.applicationSession.snapshot()')}),flush=True)
                page.screenshot(path=f'local/wild-west-optional-{args.runtime}-failure.png')
            except Exception:pass
        raise
    finally:context.close()

if __name__=='__main__':inventory.main(run_case=run,configure=lambda parser:parser.add_argument('--visits',type=int,default=20))
