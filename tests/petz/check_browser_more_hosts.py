"""Most hosts at once on the production page: two hosts in one room (set in Options > Hosts Options, called through
Cheat Options > Rooms > Hosts).

Its own servers on free ports with skipPregame (a fresh profile starts in the Adoption Center); no pet is needed.
- Deployment default: on a server configured with Most hosts at once 2 and Hosts visit even with many pets out
  (PETZ_MAX_HOSTS=2, PETZ_HOSTS_WITH_MANY_PETS=true) a fresh profile starts with both, in Hosts Options and the game,
  and closing Hosts Options does not store them as the player's choice (the defaults stay defaults).
- Carried over: a choice stored by Cheat Options before the settings moved (petz-port.host-visits: 2 and on) is what a
  profile starts with, in Hosts Options and the game, and Hosts Options keeps it with the room choices.
- Defaults: Most hosts at once 1 (of 1 and 2), the many-pets option off, no Visiting host drop-down, and no setting
  left in Cheat Options' Hosts group. In Hosts Options both apply in the game at once (the window has no OK); set back
  to the defaults it opened with they are not stored as a choice; changed, they are kept with the room choices
  (petz-port.host-options) when it closes: after a reload they
  are as chosen.
- Arabia at 2: Pharoah (the Siamese host) is called, then Jones (the Mutt), through the panel. With one here the
  drop-down offers only the other kind; with both here Call says as many hosts as Most hosts at once in Hosts Options
  allows are here and Visiting host lists both. In the game both are live host characters of the pet roster (66a85c),
  each with its kind, in Arabia; Arabia's pointer (+c6c) holds the newer. The Banner shows both arrival banners (a
  sampler where the game runs records what the Banner shows).
- Phone sizes 390x844 and 844x390 (each window opened at the desktop size, then the page resized): Visiting host and
  Hosts Options' two settings are at least 44 pixels high and on the screen once scrolled to; the Hosts Options
  window stays within the screen and its rows scroll.
- The Case camera: Petz Photo (dialog 135) photographs a host; Take Next Petz Photo goes to the other host and back
  (the original reads an uninitialized slot for a second host); Take Both Petz Photo; Cancel.
- Leaving for the Family Room: both hosts are removed and freed, none follows, Arabia's pointer is empty and no
  arrival banner waits.
- Back in Arabia: both are called in one go, between two updates, by the cheat's own Call (the second arrival banner
  waits for the first, then shows); Send back
  with Jones chosen in Visiting host starts his leaving steps only; Hosts Options' No hosts for Arabia removes both
  (one leaving, one here); then Original hosts only again.
- Most hosts at once 1 again (Hosts Options) is the original: one host is called, Call says one host visits at a time,
  and with the room's own visits made certain (world.acceptNativeHostCharacterRolls, the draws still made) no second host comes
  in 200 updates.
- Closing the game leaves nothing behind.
A host can leave by itself (the room's pass-through goal 42 on arrival, or its leaving steps): wherever both are
needed, one that has gone is called again, and the departure is kept in the evidence with the hosts' goals as they
changed (a sampler where the game runs).
Evidence and screenshots go to --out/<runtime> (default local/host-cheats/more-check).
--runtime main|worker (default worker)."""
import argparse, hashlib, json, threading, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu
from tests.petz.check_browser_native_goto import AREA, BUTTON, PETS_AT, travel, press
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native, application_worker, wait_native
ROOT = Path(__file__).parents[2]
PANEL = '[data-browser-options="cheat"]'
HOSTS_PANEL = '[data-browser-options="hosts"]'
DIALOG = '[data-native-dialog-id="135"]'
BUSY = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
NAMES = {'arabia-cat': 'Pharoah (Siamese)', 'arabia-dog': 'Jones (Mutt)'}
BREEDS = {'cat': 'Siamese.cat', 'dog': 'Mutt.dog'}
SETTINGS = "R=>({limit:R.owners.world.nativeHostLimit,manyPets:R.owners.world.nativeHostsWithManyPets})"
# Hosts Options' stored record and the one Cheat Options kept before the settings moved.
STORED = "()=>[localStorage.getItem('petz-port.host-options'),localStorage.getItem('petz-port.host-visits')].map(t=>t&&JSON.parse(t))"
# The hosts as the game holds them: the live host characters of the pet roster (66a85c/66a860) with the kind each
# was made as and its leaving steps (+4b8a, goal 34 at 99 toward the utility sprite), every pet actor marked as a
# host (+3e14) in any state, Arabia's pointer (+c6c) and visit flag (+c84), whether the room let a host go from its
# pointer, whether an arrival banner waits, the two settings and the update count (Shell +368).
HOSTS = r"""async(R,C,G)=>{const L=await import('/petz/native-room-host-list.js'),B=await import('/petz/native-breed-startup-values.js');
 const {world,heap,windows,manager}=R.owners,area=world.global66a820,b=area.field32a,name=String.fromCharCode(...b.slice(0,b.indexOf(0))),held=name==='Arabia'?area.fieldc6c.fieldc:null,link=held||null;
 const client=windows.clientElement(world.getShlGlobals().field540),view=[client.clientWidth,client.clientHeight],roster=[];
 for(let i=0;i<(world.global66a860|0);i++){const a=heap.readPointer(world.global66a85c,i*4);if(a)roster.push(a);}
 const pet=a=>{try{const t=a.execution.field0;return B.isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);}catch{return false;}};
 const marked=manager.actors.slice(0,manager.actorCount).filter(a=>a&&pet(a)&&(a.execution.flag3e14&255)!==0).map(a=>({id:a.execution.field3694&65535,deleting:a.execution.flag1c8&255,inArea:a.execution.field3b64===area}));
 const hosts=L.nativeRoomHosts(world).map(a=>{const s=a.execution,r=[s.field140,s.field144,s.field148,s.field14c],goals=s.field3d50.field14.filter(g=>g&&g.field4>0);
  return{id:s.field3694&65535,kind:L.nativeRoomHostKind(a),breed:B.getNativeBreedVtableEvidence(s.field0)?.name??null,inArea:s.field3b64===area,inRoster:roster.includes(a),linked:a===link,countdown:s.field4928,
   onScreen:r[2]>0&&r[0]<view[0]&&r[3]>0&&r[1]<view[1],flag4b8a:s.flag4b8a&255,goal34:goals.some(g=>g.field4===34&&g.field38===99&&g.field8?.fieldc===s.field4aec),
   passThrough:goals.some(g=>g.field4===42),goals:goals.map(g=>[g.field4,g.field38,g.field3c])};});
 return{area:name,hosts,marked,link:link?link.execution.field3694&65535:null,parked:L.nativeRoomHostsParked(world,area),bannersWaiting:L.nativeRoomHostBannersWaiting(world),
  limit:world.nativeHostLimit,manyPets:world.nativeHostsWithManyPets,visit:name==='Arabia'?area.flagc84&255:null,updates:world.getShlGlobals().field368|0};}"""
# Keeps the room's hosts (and the room) where the game runs, to look at them after they are gone: an allocation the
# heap has freed fails every read.
STASH = r"""async(R,C,G)=>{const L=await import('/petz/native-room-host-list.js'),w=R.owners.world;G.moreHosts={hosts:L.nativeRoomHosts(w),area:w.global66a820};return G.moreHosts.hosts.map(a=>a.execution.field3694&65535);}"""
STASHED = r"""async(R,C,G)=>{const L=await import('/petz/native-room-host-list.js'),{world,heap}=R.owners,m=G.moreHosts;
 const hosts=m.hosts.map(a=>{try{heap.bytes(a,0x3694,2);}catch{return'freed';}const s=a.execution;return{id:s.field3694&65535,host:s.flag3e14&255,deleting:s.flag1c8&255};});
 let link;try{link=m.area.fieldc6c.fieldc?'held':null;}catch(e){link='unreadable: '+e.message;}
 return{hosts,link,parked:L.nativeRoomHostsParked(world,m.area),bannersWaiting:L.nativeRoomHostBannersWaiting(world)};}"""
# Each host's banner events (+3650, +3654 records of 576 bytes): the text and the fields the Banner's eligibility
# test reads (+208 kind, +20c edition, +210 species, +214 game), with the Shell fields they are tested against.
RECORDS = r"""async(R,C,G)=>{const L=await import('/petz/native-room-host-list.js'),{world,heap}=R.owners,s=world.getShlGlobals();
 const text=(p,o)=>{const b=heap.bytes(p,o,256),n=b.indexOf(0);return String.fromCharCode(...b.subarray(0,n<0?256:n));},int=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 return{shell:{edition:s.field30,game:s.field274,species:s.field278},hosts:L.nativeRoomHosts(world).map(a=>{const e=a.execution;
  return{id:e.field3694&65535,kind:L.nativeRoomHostKind(a),records:Array.from({length:e.field3654},(_,i)=>({text:text(e.field3650,i*576),kind:int(e.field3650,i*576+0x208),edition:int(e.field3650,i*576+0x20c),species:int(e.field3650,i*576+0x210),game:int(e.field3650,i*576+0x214)}))};})};}"""
# A sampler where the game runs (every 20 ms, read only): what the Banner shows (+3c60), the mailbox s_BEvent 647d28
# (its text and whether it is taken, +208 = -1) and whether an arrival banner waits; a row whenever one changes.
SAMPLE = r"""async(R,C,G)=>{const L=await import('/petz/native-room-host-list.js'),{world,heap}=R.owners;
 const text=(p,o)=>{const b=heap.bytes(p,o,256),n=b.indexOf(0);return String.fromCharCode(...b.subarray(0,n<0?256:n));};
 if(G.moreHostsBanner)G.clearInterval(G.moreHostsBanner.timer);
 const state={rows:[],error:null},sample=()=>{try{const banner=world.global66a240,mail=world.global647d28,b=heap.bytes(mail,0x208,4);
  const row={at:world.getShlGlobals().field368|0,shown:banner?text(banner,0x3c60):null,mail:text(mail,0),taken:new DataView(b.buffer,b.byteOffset,4).getInt32(0,true)===-1,waiting:L.nativeRoomHostBannersWaiting(world)},last=state.rows.at(-1);
  if(!last||last.shown!==row.shown||last.mail!==row.mail||last.taken!==row.taken||last.waiting!==row.waiting)state.rows.push(row);}catch(e){state.error=String(e?.stack??e);}};
 sample();G.moreHostsBanner={timer:G.setInterval(sample,20),state};return true;}"""
SAMPLED = "(R,C,G)=>G.moreHostsBanner?.state??null"
UNSAMPLE = "(R,C,G)=>{const b=G.moreHostsBanner;if(!b)return null;G.clearInterval(b.timer);delete G.moreHostsBanner;return b.state;}"
# The hosts' goals as they change (every 100 ms, read only; goal id@priority/phase, +4b8a, left edge), and when a host
# is no longer a live host: what a host that leaves by itself was doing.
WATCH = r"""async(R,C,G)=>{const L=await import('/petz/native-room-host-list.js'),{world}=R.owners;
 if(G.moreHostsWatch)G.clearInterval(G.moreHostsWatch.timer);
 const state={rows:[],error:null},last=new Map(),sample=()=>{try{const at=world.getShlGlobals().field368|0,seen=new Set();
  for(const a of L.nativeRoomHosts(world)){const s=a.execution,id=s.field3694&65535,goals=s.field3d50.field14.filter(g=>g&&g.field4>0).map(g=>g.field4+'@'+g.field38+'/'+g.field3c).join(' '),key=(s.flag4b8a&255)+'|'+goals;seen.add(id);
   if(last.get(id)!==key&&state.rows.length<3000){last.set(id,key);state.rows.push({at,id,flag4b8a:s.flag4b8a&255,goals,x:s.field140});}}
  for(const id of[...last.keys()])if(!seen.has(id)){last.delete(id);state.rows.push({at,id,gone:true});}}catch(e){state.error=String(e?.stack??e);}};
 sample();G.moreHostsWatch={timer:G.setInterval(sample,100),state};return true;}"""
WATCHED = "(R,C,G)=>G.moreHostsWatch?.state??null"
UNWATCH = "(R,C,G)=>{const w=G.moreHostsWatch;if(!w)return null;G.clearInterval(w.timer);delete G.moreHostsWatch;return w.state;}"
# Both called in one go, between two updates, by the cheat's own Call (browser-cheat-hosts.js, which reads the settings
# Hosts Options gave the game and changes neither): after each, whether an arrival banner waits. The second arrives before the Banner can show the first.
CALL_BOTH = r"""async(R,C,G)=>{const L=await import('/petz/native-room-host-list.js'),{createBrowserCheatHosts}=await import('/petz/browser-cheat-hosts.js'),{browserCheatCurrentRoom}=await import('/petz/browser-cheat-room-context.js');
 const w=R.owners.world,settings=()=>({limit:w.nativeHostLimit,manyPets:w.nativeHostsWithManyPets}),before=settings(),hosts=createBrowserCheatHosts(w),room=browserCheatCurrentRoom(w),waiting=[];
 for(const id of['arabia-cat','arabia-dog']){hosts.call(room,id);waiting.push(L.nativeRoomHostBannersWaiting(w));}
 return{waiting,before,after:settings()};}"""
ROLLS_ON = "R=>{R.owners.world.acceptNativeHostCharacterRolls=true;return true;}"
ROLLS_OFF = "R=>{delete R.owners.world.acceptNativeHostCharacterRolls;return true;}"
# Petz Photo: DlgGlobals +28 (open), +38 (type), +24 (window), the photo 65975c and the photographed pet (Shell +2c8).
PHOTO = r"""R=>{const {world,heap}=R.owners,d=world.getNativeApplicationGlobals(),t=heap.readPointer(world.getShlGlobals(),0x2c8),open=d.flag28;
 return{open,type:d.field38,window:d.field24!==null&&d.field24!==0,photo:world.global65975c!==0&&world.global65975c!==null&&world.global65975c!==undefined,target:open&&t?t.execution.field3694&65535:null};}"""
SIZE = "R=>R.owners.world.global66ab54.execution.field3c60"


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime, 'checks': {}}
    page = errors = poll = tick = None

    def save(): (out / 'evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    def panel(): return page.locator(PANEL)
    def group(): return panel().locator('fieldset').filter(has=page.locator('legend', has_text='Hosts'))
    def line(): return group().locator('p[role=status]')
    def button(name): return group().get_by_role('button', name=name, exact=True)
    def field(name): return group().get_by_label(name, exact=True)
    def options(name): return field(name).evaluate("e=>[...e.options].map(o=>[o.value,o.textContent])")
    def reasons(): return {'call': page.locator('#cheat-host-call-reason').inner_text(), 'send': page.locator('#cheat-host-send-reason').inner_text()}
    def summary(): return panel().locator('p[role=status]').first.inner_text()
    def alert(): return panel().locator('[role=alert]').inner_text()
    def settled(): poll(BUSY)
    def open_rooms():
        if not panel().count():
            menu(page, '^Cheat Options'); panel().wait_for(state='visible', timeout=60000)
        settled(); tab = panel().get_by_role('tab', name='Rooms', exact=True); tab.click(); assert tab.get_attribute('aria-selected') == 'true'
        group().wait_for(state='visible')
    def close_panel():
        if panel().count(): panel().get_by_role('button', name='Close window', exact=True).last.click(); panel().wait_for(state='detached')
    def panel_state():
        visiting = field('Visiting host')
        return {'line': line().inner_text(), 'reasons': reasons(), 'call': button('Call').is_enabled(), 'send': button('Send back').is_enabled(), 'choices': options('Host'),
                'settings': field('Most hosts at once').count() + field('Hosts visit even with many pets out').count(),
                'visiting': options('Visiting host') if visiting.is_visible() else None}
    def record(name, value, shot=True):
        result['checks'][name] = value
        if shot: page.screenshot(path=str(out / (name + '.png')))
        save(); print(runtime, name, flush=True)
    def wait_for(check, seconds, what):
        until = time.monotonic() + seconds
        while True:
            if errors: raise RuntimeError('\n'.join(errors))
            value = check()
            if value: return value
            if time.monotonic() > until: raise AssertionError({'timeout': what, 'hosts': native(page, HOSTS)})
            page.wait_for_timeout(150)
    def wait_ticks(n): poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
    def answer_notice(seconds):
        # Arabia's first-visit help ("Click on the vase to play the mini-game.") is a message box to answer.
        until = time.monotonic() + seconds
        while time.monotonic() < until:
            notice = page.locator('dialog[role=alertdialog][open]')
            if notice.count(): text = notice.first.inner_text(); notice.first.get_by_role('button').first.click(); notice.first.wait_for(state='detached'); return text
            page.wait_for_timeout(100)
        return None
    def go(room):
        current = native(page, AREA)
        if current != 'Adoption Center': steady(0x3ca4)
        travel(page, poll, tick, *(('global66aacc', 0x3c90) if current == 'Adoption Center' else ('global66ab54', 0x3ca4)), room)
        return answer_notice(15 if room == 'Arabia' else 2)
    def hosts_panel(): return page.locator(HOSTS_PANEL)
    def open_hosts_options():
        close_panel(); menu(page, r'^Hosts Options'); hosts_panel().wait_for()
        page.wait_for_function("()=>{const s=document.querySelector('[data-browser-options=hosts] [data-host-room=arabia]');return s&&!s.disabled}")
        return hosts_panel()
    def visit_settings():
        most = hosts_panel().get_by_label('Most hosts at once', exact=True)
        return {'most': most.input_value(), 'mostChoices': most.evaluate("e=>[...e.options].map(o=>[o.value,o.textContent])"), 'manyPets': hosts_panel().get_by_label('Hosts visit even with many pets out', exact=True).is_checked()}
    def set_visits(most=None, many=None):
        # Hosts Options' two settings: the game has them at once, and Close keeps them. The Rooms tab opens again if it
        # was open.
        was_open = bool(panel().count()); p = open_hosts_options()
        if most is not None: p.get_by_label('Most hosts at once', exact=True).select_option(str(most))
        if many is not None: p.get_by_label('Hosts visit even with many pets out', exact=True).set_checked(many)
        p.get_by_role('button', name='Close', exact=True).click(); p.wait_for(state='detached')
        if most is not None: wait_native(page, f"R=>R.owners.world.nativeHostLimit==={most}")
        if many is not None: wait_native(page, f"R=>R.owners.world.nativeHostsWithManyPets==={'true' if many else 'false'}")
        if was_open: open_rooms()
    def call(host_id):
        field('Host').select_option(host_id); button('Call').click(); settled(); assert alert() == '', alert()
        assert summary() == NAMES[host_id] + ' is on the way.', summary()
    def hosts_options(mode):
        close_panel()
        menu(page, r'^Hosts Options'); options_panel = page.locator(HOSTS_PANEL); options_panel.wait_for()
        page.wait_for_function("()=>{const s=document.querySelector('[data-host-room=arabia]');return s&&!s.disabled}")
        options_panel.locator('[data-host-room="arabia"]').select_option(mode); options_panel.get_by_role('button', name='Close', exact=True).click(); options_panel.wait_for(state='detached')
        wait_native(page, f"R=>R.owners.world.nativeHostOptions.get('arabia')==='{mode}'")
    def ensure_both(label):
        # Both hosts here and staying, each of its kind and breed, in Arabia and in the pet roster. A host can leave by
        # itself (the room's pass-through goal 42 on arrival, or its leaving steps): once it is gone it is called
        # again, and the departure is recorded with the hosts' goals as they changed.
        for _ in range(4):
            until = time.monotonic() + 180
            while True:
                if errors: raise RuntimeError('\n'.join(errors))
                now = native(page, HOSTS)
                staying = [h for h in now['hosts'] if not h['flag4b8a'] and not h['passThrough']]
                if len(staying) == 2 and sorted(h['kind'] for h in staying) == ['cat', 'dog'] and all(h['inArea'] and h['inRoster'] and h['breed'] == BREEDS[h['kind']] and h['countdown'] == 0 and h['onScreen'] for h in staying): return now
                if len(now['hosts']) < 2: break
                assert time.monotonic() < until, {'timeout': label, 'hosts': now}
                page.wait_for_timeout(200)
            result.setdefault('departures', []).append({'label': label, 'hosts': now, 'watch': native(page, WATCHED)}); save()
            was_open = bool(panel().count()); open_rooms()
            for kind in [k for k in ('cat', 'dog') if k not in {h['kind'] for h in now['hosts']}]: call('arabia-' + kind)
            if not was_open: close_panel()
        raise AssertionError({'hosts kept leaving': label, 'departures': result['departures'][-4:]})
    def here_line(now, leaving=()):
        return ' '.join(NAMES['arabia-' + h['kind']] + (' is leaving.' if h['kind'] in leaving else ' is here.') for h in present_order(now))
    def present_order(now):
        # The line's order: the hosts the pointer let go, then the pointer's own (the newest).
        return [h for h in now['hosts'] if not h['linked']] + [h for h in now['hosts'] if h['linked']]
    def banners(records, rows):
        # The first text the Banner showed from each host's events (None while not shown).
        texts = {h['kind']: {r['text'] for r in h['records']} for h in records['hosts']}
        return {kind: next((r['shown'] for r in rows if r['shown'] in mine), None) for kind, mine in texts.items()}
    def both_banners(records, label):
        assert not set.intersection(*({r['text'] for r in h['records']} for h in records['hosts'])), records
        state = wait_for(lambda: (s := native(page, SAMPLED)) and (s['error'] or all(banners(records, s['rows']).values())) and s, 120, label + ': both arrival banners shown')
        state = native(page, UNSAMPLE); assert not state['error'], state['error']
        return {'shown': banners(records, state['rows']), 'rows': state['rows'], 'records': records}
    def steady(offset):
        # The Case slides after its size changes, and a host standing over a button would take the press (and be
        # picked up): wait until the button stands still with no pet over it.
        until = time.monotonic() + 60; last = None
        while True:
            point = native(page, BUTTON, ['global66ab54', offset, None]); middle = [(point['rect'][0] + point['rect'][2]) // 2, (point['rect'][1] + point['rect'][3]) // 2]
            covered = native(page, PETS_AT, middle)
            if not covered and point['rect'] == last: return
            assert time.monotonic() < until, {'button': hex(offset), 'covered': covered, 'rect': point['rect'], 'before': last}
            last = point['rect']; page.wait_for_timeout(300)
    def case_press(offset): steady(offset); press(page, poll, tick, 'global66ab54', offset)
    def camera():
        # The camera (Case button 2 at size 2) opens Petz Photo; a press the sliding Case missed is pressed again.
        if native(page, SIZE) != 2: case_press(0x3cd4); wait_native(page, "R=>R.owners.world.global66ab54.execution.field3c60===2")
        for attempt in range(3):
            case_press(0x3c94)
            try: page.locator(DIALOG).wait_for(state='visible', timeout=15000); return attempt + 1
            except Exception:
                if attempt == 2: raise AssertionError({'photo': 'Petz Photo did not open', 'state': native(page, PHOTO), 'hosts': native(page, HOSTS)})
    def control(id): return page.locator(f'{DIALOG} [data-native-control-id="{id}"]')

    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime

        # Defaults, then the two settings in Hosts Options: previewed in the game at once, Cancel puts the defaults back
        # (not stored as a choice), OK keeps them with the room choices, and after a reload they are as chosen. Cheat
        # Options' Hosts group has no setting.
        assert native(page, AREA) == 'Adoption Center'
        open_rooms(); cheat = panel_state(); open_hosts_options()
        defaults = {'hostsOptions': visit_settings(), 'game': native(page, SETTINGS), 'cheat': cheat}
        record('defaults', defaults)
        assert defaults['game'] == {'limit': 1, 'manyPets': False} and defaults['hostsOptions'] == {'most': '1', 'mostChoices': [['1', '1'], ['2', '2']], 'manyPets': False}, defaults
        assert cheat['settings'] == 0 and cheat['visiting'] is None and cheat['reasons'] == {'call': 'No hosts visit this room.', 'send': 'No hosts visit this room.'}, defaults
        hosts_panel().get_by_label('Most hosts at once', exact=True).select_option('2'); hosts_panel().get_by_label('Hosts visit even with many pets out', exact=True).set_checked(True)
        wait_native(page, "R=>R.owners.world.nativeHostLimit===2&&R.owners.world.nativeHostsWithManyPets===true")
        # Set back to the defaults the window opened with, the two are not stored as a choice.
        hosts_panel().get_by_label('Most hosts at once', exact=True).select_option('1'); hosts_panel().get_by_label('Hosts visit even with many pets out', exact=True).set_checked(False)
        wait_native(page, "R=>R.owners.world.nativeHostLimit===1&&R.owners.world.nativeHostsWithManyPets===false")
        hosts_panel().get_by_role('button', name='Close', exact=True).click(); hosts_panel().wait_for(state='detached'); page.wait_for_timeout(1000)
        set_back = {'stored': page.evaluate(STORED), 'game': native(page, SETTINGS)}; record('setBack', set_back, shot=False)
        assert set_back['stored'][0]['mostAtOnce'] is None and set_back['stored'][0]['withManyPets'] is None and set_back['stored'][1] is None, set_back
        set_visits(most=2, many=True); page.wait_for_timeout(1000)
        stored = page.evaluate(STORED)
        assert [stored[0]['mostAtOnce'], stored[0]['withManyPets'], stored[0]['rooms']['arabia'], stored[1]] == [2, True, 'original', None], stored
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        open_rooms(); cheat = panel_state(); open_hosts_options()
        kept = {'hostsOptions': visit_settings(), 'game': native(page, SETTINGS), 'stored': stored, 'cheat': cheat}
        record('kept', kept)
        assert kept['game'] == {'limit': 2, 'manyPets': True} and kept['hostsOptions']['most'] == '2' and kept['hostsOptions']['manyPets'] is True and kept['cheat']['visiting'] == [['', 'No host is here']], kept
        hosts_panel().get_by_role('button', name='Close', exact=True).click(); hosts_panel().wait_for(state='detached')
        set_visits(many=False)

        # Arabia at 2: Pharoah, then Jones.
        result['notice'] = go('Arabia')
        open_rooms()
        if native(page, HOSTS)['hosts']:  # a host came by itself already: No hosts, then the original hosts again
            result['clearedNatural'] = native(page, HOSTS); hosts_options('none'); wait_for(lambda: not native(page, HOSTS)['hosts'], 30, 'natural host removed'); hosts_options('original'); open_rooms()
        assert options('Host') == [['arabia-dog', 'Jones (Mutt)'], ['arabia-cat', 'Pharoah (Siamese)']] and button('Call').is_enabled(), panel_state()
        native(page, SAMPLE); native(page, WATCH)
        call('arabia-cat')
        one = {'panel': panel_state(), 'game': native(page, HOSTS)}; record('one-called', one)
        assert one['panel']['line'] == 'Pharoah (Siamese) is arriving.' and one['panel']['choices'] == [['arabia-dog', 'Jones (Mutt)']] and one['panel']['call'] and one['panel']['reasons']['call'] == '', one
        # In Arabia's pointer, or already let go from it by the room's twentieth-tick host test (at 2 the pointer lets its
        # host go while fewer than two are here, so that MakeHostCharacter can fill it again; a read can fall after it).
        assert [h['kind'] for h in one['game']['hosts']] == ['cat'] and one['game']['hosts'][0]['linked'] != one['game']['parked'], one
        call('arabia-dog')
        two = {'panel': panel_state(), 'game': native(page, HOSTS)}; record('two-called', two)
        assert not two['panel']['call'] and two['panel']['reasons']['call'] == 'As many hosts as Most hosts at once in Hosts Options allows are here.' and two['panel']['choices'] == [['', 'Every host of this room is here']], two
        assert sorted(h['kind'] for h in two['game']['hosts']) == ['cat', 'dog'] and two['game']['link'] == next(h['id'] for h in two['game']['hosts'] if h['kind'] == 'dog') and two['game']['parked'] and two['game']['visit'] == 1, two
        assert two['panel']['visiting'] == [['arabia-cat', 'Pharoah (Siamese)'], ['arabia-dog', 'Jones (Mutt)']] and two['panel']['line'].startswith('Pharoah (Siamese) is ') and ' Jones (Mutt) is ' in two['panel']['line'], two
        records = native(page, RECORDS); result['checks']['records'] = records
        here = ensure_both('first visit')
        wait_for(lambda: line().inner_text() == here_line(native(page, HOSTS)), 15, 'the line names both as here')
        record('both-here', {'game': here, 'panel': panel_state()})
        record('banners', both_banners(records, 'first visit'), shot=False)

        # Phone sizes (each window opened at the desktop size, then the page resized as a phone turns): Visiting host,
        # then Hosts Options' two settings, at least 44 pixels high and on the screen once scrolled to; the Hosts
        # Options window within the screen, its rows scrolling.
        phone = {}
        on_screen = lambda b, width, height: b['height'] >= 43.5 and b['x'] >= 0 and b['x'] + b['width'] <= width + 0.5 and b['y'] >= 0 and b['y'] + b['height'] <= height + 0.5
        for width, height in ((390, 844), (844, 390)):
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(500)
            element = field('Visiting host'); element.scroll_into_view_if_needed(); page.wait_for_timeout(100); boxes = {'Visiting host': element.bounding_box()}
            page.screenshot(path=str(out / f'phone-{width}x{height}.png')); phone[f'{width}x{height}'] = boxes
            assert on_screen(boxes['Visiting host'], width, height), (width, height, boxes)
        page.set_viewport_size({'width': 1200, 'height': 900}); page.wait_for_timeout(300); p = open_hosts_options()
        for width, height in ((390, 844), (844, 390)):
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(500); boxes = {}
            for name, element in (('Most hosts at once', p.get_by_label('Most hosts at once', exact=True)), ('Hosts visit even with many pets out', p.get_by_label('Hosts visit even with many pets out', exact=True).locator('xpath=..'))):
                element.scroll_into_view_if_needed(); page.wait_for_timeout(100); boxes[name] = element.bounding_box()
            page.screenshot(path=str(out / f'phone-hosts-options-{width}x{height}.png'))
            window = p.locator('[role=dialog]').bounding_box(); body = p.locator('[role=dialog] > .nd-scroll').evaluate("e=>({client:e.clientHeight,scroll:e.scrollHeight,overflowY:getComputedStyle(e).overflowY,top:e.scrollTop})")
            phone[f'hosts-options-{width}x{height}'] = {**boxes, 'window': window, 'body': body}
            assert all(on_screen(b, width, height) for b in boxes.values()), (width, height, boxes)
            assert window['y'] >= -0.5 and window['y'] + window['height'] <= height + 0.5 and body['overflowY'] == 'auto' and body['scroll'] > body['client'] and body['top'] > 0, phone[f'hosts-options-{width}x{height}']
        record('phone', phone, shot=False)
        page.set_viewport_size({'width': 1200, 'height': 900}); page.wait_for_timeout(300)
        p.get_by_role('button', name='Close', exact=True).click(); p.wait_for(state='detached')

        # Petz Photo with two hosts: one, the other, back, both. A host that left while the camera was pressed (the
        # dialog then offers no other pet) is called again and the photo taken again.
        for attempt in range(3):
            ids = sorted(h['id'] for h in ensure_both('photo')['hosts'])
            presses = camera()
            shots = {'attempt': attempt + 1, 'presses': presses, 'first': native(page, PHOTO), 'buttons': {hex(i): control(i).is_enabled() for i in (0x41c, 0x41d, 0x41e)}}
            if shots['buttons']['0x41d']: break
            result.setdefault('photoRetries', []).append({'shots': shots, 'hosts': native(page, HOSTS), 'watch': native(page, WATCHED)}); save()
            page.locator(f'{DIALOG} .nd-close').click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)  # no Cancel: the close box
        page.screenshot(path=str(out / 'photo.png'))
        # Take Next Petz Photo (the original's Take Other Petz Photo; 418900 type 1, then DlgGlobals +38 = 0): the other host, then the first again.
        control(0x41d).click(); wait_ticks(5); shots['other'] = native(page, PHOTO)
        control(0x41d).click(); wait_ticks(5); shots['back'] = native(page, PHOTO)
        control(0x41e).click(); wait_ticks(5); shots['both'] = native(page, PHOTO)
        page.locator(f'{DIALOG} .nd-close').click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000); shots['closed'] = native(page, PHOTO)
        record('photo', shots, shot=False)
        assert shots['buttons'] == {'0x41c': True, '0x41d': True, '0x41e': True}, shots
        assert shots['first']['photo'] and shots['first']['type'] == 0 and shots['first']['target'] in ids, shots
        assert shots['other']['photo'] and shots['other']['type'] == 0 and sorted([shots['first']['target'], shots['other']['target']]) == ids, shots
        assert shots['back']['target'] == shots['first']['target'] and shots['both']['type'] == 2 and shots['both']['photo'], shots
        assert shots['closed']['open'] == 0 and not shots['closed']['window'] and not shots['closed']['photo'], shots
        case_press(0x3cd4); wait_native(page, "R=>R.owners.world.global66ab54.execution.field3c60!==2")

        # Leaving: both removed and freed, none follows, nothing waits.
        ids = sorted(h['id'] for h in ensure_both('leaving')['hosts'])
        stashed = native(page, STASH); assert sorted(stashed) == ids, stashed
        result['checks']['toFamilyRoom'] = go('Family Room')
        result['watch'] = native(page, UNWATCH)
        gone = wait_for(lambda: (s := native(page, STASHED)) and s['hosts'] == ['freed', 'freed'] and s, 60, 'both hosts freed after leaving')
        family = native(page, HOSTS); record('left', {'stashed': gone, 'familyRoom': family})
        assert gone['link'] is None and not gone['parked'] and not gone['bannersWaiting'] and family['hosts'] == [] and family['marked'] == [], result['checks']['left']

        # Back in Arabia: both in one go, Send back for Jones only, then Hosts Options' No hosts.
        go('Arabia'); open_rooms()
        if native(page, HOSTS)['hosts']:
            result['clearedNaturalAgain'] = native(page, HOSTS); hosts_options('none'); wait_for(lambda: not native(page, HOSTS)['hosts'], 30, 'natural host removed'); hosts_options('original'); open_rooms()
        native(page, SAMPLE); native(page, WATCH)
        called = native(page, CALL_BOTH)
        records = native(page, RECORDS); again = {'called': called, 'game': native(page, HOSTS), 'records': records}
        record('both-in-one-go', again)
        assert called['waiting'][1] is True and called['before'] == called['after'] == {'limit': 2, 'manyPets': False} and sorted(h['kind'] for h in again['game']['hosts']) == ['cat', 'dog'], again
        record('banners-in-one-go', both_banners(records, 'second visit'), shot=False)
        ensure_both('second visit')
        wait_for(lambda: line().inner_text() == here_line(native(page, HOSTS)), 15, 'the line names both as here again')
        field('Visiting host').select_option('arabia-dog'); button('Send back').click(); settled(); assert alert() == '', alert()
        sent = {'summary': summary(), 'panel': panel_state(), 'game': native(page, HOSTS)}; record('send-jones', sent)
        assert sent['summary'] == 'Jones (Mutt) is leaving.' and sent['panel']['line'] == here_line(sent['game'], leaving=('dog',)), sent
        assert {h['kind']: (h['flag4b8a'], h['goal34']) for h in sent['game']['hosts']} == {'cat': (0, False), 'dog': (1, True)}, sent
        stashed = native(page, STASH); assert len(stashed) == 2, stashed
        hosts_options('none')
        removed = wait_for(lambda: (s := native(page, STASHED)) and all(h == 'freed' for h in s['hosts']) and s, 60, 'both hosts removed by No hosts')
        open_rooms(); after = {'stashed': removed, 'game': native(page, HOSTS), 'panel': panel_state()}; record('no-hosts', after)
        assert after['game']['hosts'] == [] and after['game']['marked'] == [] and after['stashed']['link'] is None and not after['stashed']['parked'], after
        assert after['panel']['line'] == 'No host is here.' and after['panel']['reasons']['call'] == 'Hosts Options is set to No hosts for this room.', after
        hosts_options('original'); open_rooms(); result['watch2'] = native(page, UNWATCH)

        # Most hosts at once 1 (Hosts Options): the original, one host at a time.
        set_visits(most=1); call('arabia-cat')
        single = {'panel': panel_state(), 'game': native(page, HOSTS)}; record('default-one', single)
        assert single['panel']['reasons']['call'] == 'One host visits at a time (Most hosts at once is 1 in Hosts Options).' and not single['panel']['call'] and single['panel']['visiting'] is None, single
        assert single['panel']['choices'] == [['arabia-dog', 'Jones (Mutt)'], ['arabia-cat', 'Pharoah (Siamese)']] and single['panel']['line'] == 'Pharoah (Siamese) is arriving.', single
        assert [(h['kind'], h['linked']) for h in single['game']['hosts']] == [('cat', True)] and not single['game']['parked'] and single['game']['limit'] == 1, single
        native(page, ROLLS_ON)
        try:
            begin = native(page, HOSTS)['updates']; most = 0; samples = 0
            while (now := native(page, HOSTS))['updates'] < begin + 200:
                if errors: raise RuntimeError('\n'.join(errors))
                most = max(most, len(now['hosts'])); samples += 1
                assert len(now['hosts']) <= 1 and not now['parked'], now
                page.wait_for_timeout(300)
        finally: native(page, ROLLS_OFF)
        record('default-one-held', {'updates': [begin, now['updates']], 'mostAtOnce': most, 'samples': samples, 'game': now})
        close_panel()
        result['close'] = close_game(page, poll); assert not errors, errors; result['status'] = 'passed'
    except Exception:
        result['status'] = 'failed'; result['error'] = traceback.format_exc()
        if page and not page.is_closed():
            try: page.screenshot(path=str(out / 'failure.png')); result['failureState'] = native(page, HOSTS); result['failureBanner'] = native(page, SAMPLED); result['failureWatch'] = native(page, WATCHED)
            except Exception: result['cleanupError'] = traceback.format_exc()
        raise
    finally: save(); context.close()


def hosts_options_values(page):
    """Opens Hosts Options and reads its two visit settings (the panel stays open)."""
    menu(page, r'^Hosts Options'); hosts = page.locator(HOSTS_PANEL); hosts.wait_for()
    page.wait_for_function("()=>{const s=document.querySelector('[data-browser-options=hosts] [data-host-room=arabia]');return s&&!s.disabled}")
    return hosts, {'most': hosts.get_by_label('Most hosts at once', exact=True).input_value(), 'manyPets': hosts.get_by_label('Hosts visit even with many pets out', exact=True).is_checked()}


def run_deployment(browser, origin, runtime, out):
    """PETZ_MAX_HOSTS=2 and PETZ_HOSTS_WITH_MANY_PETS=true: a fresh profile starts with both, in Hosts Options and the
    game; Cheat Options shows Visiting host and no setting; OK in Hosts Options stores no choice (the defaults stay)."""
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        result['game'] = native(page, SETTINGS)
        menu(page, '^Cheat Options'); panel = page.locator(PANEL); panel.wait_for(state='visible', timeout=60000); poll(BUSY)
        panel.get_by_role('tab', name='Rooms', exact=True).click()
        group = panel.locator('fieldset').filter(has=page.locator('legend', has_text='Hosts')); group.wait_for(state='visible')
        result['cheat'] = {'visiting': group.get_by_label('Visiting host', exact=True).is_visible(), 'settings': group.get_by_label('Most hosts at once', exact=True).count() + group.get_by_label('Hosts visit even with many pets out', exact=True).count()}
        page.screenshot(path=str(out / 'deployment-panel.png'))
        panel.get_by_role('button', name='Close window', exact=True).last.click(); panel.wait_for(state='detached')
        hosts, result['hostsOptions'] = hosts_options_values(page); page.screenshot(path=str(out / 'deployment-hosts-options.png'))
        hosts.get_by_role('button', name='Close', exact=True).click(); hosts.wait_for(state='detached'); page.wait_for_timeout(1000)
        result['stored'] = page.evaluate(STORED)
        assert result['game'] == {'limit': 2, 'manyPets': True} and result['hostsOptions'] == {'most': '2', 'manyPets': True} and result['cheat'] == {'visiting': True, 'settings': 0}, result
        assert result['stored'][0]['mostAtOnce'] is None and result['stored'][0]['withManyPets'] is None, ('the defaults are not stored as a choice', result)
        result['close'] = close_game(page, poll); assert not errors, errors; result['status'] = 'passed'
    except Exception:
        result['status'] = 'failed'; result['error'] = traceback.format_exc(); raise
    finally: (out / 'deployment-evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8'); context.close()


def run_carry_over(browser, origin, runtime, out):
    """A choice Cheat Options stored before the settings moved (petz-port.host-visits: 2 and on) is what the profile
    starts with, in the game and Hosts Options, and Hosts Options keeps it with the room choices."""
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime}
    try:
        seed = context.new_page(); seed.goto(origin + '/content/ui-en.json')
        seed.evaluate("()=>localStorage.setItem('petz-port.host-visits',JSON.stringify({version:1,mostAtOnce:2,withManyPets:true}))"); seed.close()
        page, errors, poll, tick = start(context, origin, runtime)
        result['game'] = native(page, SETTINGS)
        hosts, result['hostsOptions'] = hosts_options_values(page); page.screenshot(path=str(out / 'carried-hosts-options.png'))
        hosts.get_by_role('button', name='Close', exact=True).click(); hosts.wait_for(state='detached'); page.wait_for_timeout(1000)
        result['stored'] = page.evaluate(STORED)
        assert result['game'] == {'limit': 2, 'manyPets': True} and result['hostsOptions'] == {'most': '2', 'manyPets': True}, result
        assert result['stored'][0]['mostAtOnce'] == 2 and result['stored'][0]['withManyPets'] is True, ('kept with the room choices', result)
        result['close'] = close_game(page, poll); assert not errors, errors; result['status'] = 'passed'
    except Exception:
        result['status'] = 'failed'; result['error'] = traceback.format_exc(); raise
    finally: (out / 'carry-over-evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8'); context.close()


def serve(config):
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, **config})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main():
    p = argparse.ArgumentParser(description=__doc__); p.add_argument('--runtime', choices=['main', 'worker'], default='worker'); p.add_argument('--out', type=Path, default=ROOT / 'local/host-cheats/more-check'); args = p.parse_args()
    out = args.out / args.runtime; out.mkdir(parents=True, exist_ok=True)
    files = list((ROOT / 'web').rglob('*.js')) + [ROOT / 'web/content/ui-en.json']; pins = {str(f.relative_to(ROOT)): hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
    servers = [serve({'maxHosts': 2, 'hostsWithManyPets': True}), serve({})]
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True)
            try:
                run_deployment(browser, f'http://127.0.0.1:{servers[0].server_port}', args.runtime, out)
                run_carry_over(browser, f'http://127.0.0.1:{servers[1].server_port}', args.runtime, out)
                run(browser, f'http://127.0.0.1:{servers[1].server_port}', args.runtime, out)
            finally: browser.close()
    finally:
        for server in servers: server.shutdown(); server.server_close()
        changed = [name for name, digest in pins.items() if hashlib.sha256((ROOT / name).read_bytes()).hexdigest() != digest]
        (out / 'source-changes.json').write_text(json.dumps(changed), encoding='utf-8'); assert not changed, ('source files changed while the check ran; rerun', changed)
    print(json.dumps({'runtime': args.runtime, 'status': 'passed'}), flush=True)


if __name__ == '__main__':
    main()
