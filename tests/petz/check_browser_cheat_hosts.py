"""Cheat Options > Rooms > Hosts on the production page: Call and Send back through the public panel.

Its own server on a free port with skipPregame (a fresh profile starts in the Adoption Center); no pet is needed.
- The Adoption Center has no hosts: the Hosts group says so and Call and Send back are off.
- Arabia: Pharoah (the Siamese host) is chosen in the drop-down and called. At once the line says he is arriving,
  Call says one host visits at a time (Most hosts at once is 1 in Hosts Options) and Send back that he is still
  arriving. In the game he is in Arabia's host
  link (+c6c), a scene host (+3e14) of the Siamese module hosted by Arabia, with the visit flag (+c84) set. The
  line then follows him in, without Refresh, to "is here" with him on screen.
- Send back: the line says he is leaving; in the game he has +4b8a and goal 34 at 99 toward his utility sprite,
  which stands past a screen edge. He walks off and is removed (the link is empty, the visit flag stays set).
  The original walk out can stop short (goal 34 ends with the host partly on screen and it stays): when the line
  says the host is here again, Send back is pressed again, at most three presses in all, each recorded.
- The room's own visits go on: with the scene travel check's hook (world.acceptNativeHostCharacterRolls, the draws
  still made) Arabia's own RunUpdate and MakeHostCharacter bring a host again; it is sent back too, unless it
  leaves by itself first. A press the game refuses because the host left the view by itself just before (the
  line is read twice a second) is recorded and pressed again once the line says the host is here.
- Phone sizes 390x844 and 844x390: the Hosts drop-down and buttons are at least 44 pixels high and on the screen.
- The Hosts group has no Most hosts at once or Hosts visit even with many pets out (they are in Hosts Options).
- Policy keys, on a second server whose keys come from a .env through server.shared.runtime_config: host_call hidden (no Call,
  no drop-down) and host_send disabled ("Disabled for this game."); the game refuses both requests. The same .env
  names the two host settings by their earlier Cheat Options keys (max_hosts hidden, hosts_many_pets disabled): Hosts
  Options leaves Most hosts at once out and shows Hosts visit even with many pets out disabled.
Evidence and screenshots go to --out/<runtime> (default local/host-cheats/check).
--runtime main|worker (default worker)."""
import argparse, hashlib, json, re, tempfile, threading, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.runtime_config import load_runtime_config
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native, application_worker
ROOT = Path(__file__).parents[2]
PANEL = '[data-browser-options="cheat"]'
# Arabia's host (Area +c6c XTSmartPtr, target +c78) and visit flag (+c84), as the panel's game side reads them.
HOST = r"""async R=>{const {getNativeBreedVtableEvidence}=await import('/petz/native-breed-startup-values.js');const {world,windows}=R.owners,area=world.global66a820,h=area.fieldc6c?.fieldc??null,client=windows.clientElement(world.getShlGlobals().field540),view=[client.clientWidth,client.clientHeight],visit=area.flagc84&255;
 if(!h)return{host:null,visit,view};let live=true;try{h.execution.field3694;}catch{live=false;}if(!live)return{host:'freed',visit,view};
 const s=h.execution,u=s.field4aec?.execution,r=[s.field140,s.field144,s.field148,s.field14c];
 return{host:{id:s.field3694&65535,flag3e14:s.flag3e14&255,breed:getNativeBreedVtableEvidence(s.field0)?.name??null,inArea:s.field3b64===area,deleting:s.flag1c8&255,countdown:s.field4928,flag4b8a:s.flag4b8a&255,rect:r,
  onScreen:r[2]>0&&r[0]<view[0]&&r[3]>0&&r[1]<view[1],goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>({id:g.field4,priority:g.field38,utility:g.field8?.fieldc===s.field4aec,phase:g.field3c})),utility:u?[u.field140,u.field144,u.field148,u.field14c]:null},visit,view};}"""
STATUS = "R=>R.cheatOptions.hostStatus()"


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime, 'checks': {}}; page = None
    def save(): (out / 'evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        panel = page.locator(PANEL)
        group = panel.locator('fieldset').filter(has=page.locator('legend', has_text='Hosts'))
        line = group.locator('p[role=status]')
        def settled():
            poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        def open_rooms():
            if not panel.count():
                menu(page, '^Cheat Options'); panel.wait_for(state='visible', timeout=60000)
            settled(); tab = panel.get_by_role('tab', name='Rooms', exact=True); tab.click(); assert tab.get_attribute('aria-selected') == 'true'
            group.wait_for(state='visible')
        def close_panel():
            panel.get_by_role('button', name='Close window', exact=True).last.click(); panel.wait_for(state='detached')
        def reasons(): return {'call': page.locator('#cheat-host-call-reason').inner_text(), 'send': page.locator('#cheat-host-send-reason').inner_text()}
        def button(name): return group.get_by_role('button', name=name, exact=True)
        def wait_line(text, seconds=120):
            until = time.monotonic() + seconds
            while time.monotonic() < until:
                if errors: raise RuntimeError('\n'.join(errors))
                if line.inner_text() == text: return
                page.wait_for_timeout(100)
            raise AssertionError({'line': line.inner_text(), 'expected': text, 'native': native(page, HOST)})
        def record(name, value, shot=True):
            result['checks'][name] = value
            if shot: page.screenshot(path=str(out / (name + '.png')))
            save(); print(runtime, name, flush=True)

        # A room without hosts says so; nothing is offered.
        assert native(page, AREA) == 'Adoption Center'
        open_rooms()
        record('no-hosts', {'line': line.inner_text(), 'reasons': reasons(), 'callDisabled': button('Call').is_disabled(), 'sendDisabled': button('Send back').is_disabled(),
                            'choices': group.get_by_label('Host', exact=True).evaluate("e=>[...e.options].map(o=>o.textContent)")})
        assert result['checks']['no-hosts']['reasons'] == {'call': 'No hosts visit this room.', 'send': 'No hosts visit this room.'}, result
        assert result['checks']['no-hosts']['callDisabled'] and result['checks']['no-hosts']['sendDisabled'] and result['checks']['no-hosts']['choices'] == ['No hosts visit this room']
        # The two host settings are Hosts Options' now.
        settings = {name: group.get_by_label(name, exact=True).count() for name in ('Most hosts at once', 'Hosts visit even with many pets out')}; result['checks']['no-hosts']['settings'] = settings
        assert settings == {'Most hosts at once': 0, 'Hosts visit even with many pets out': 0}, settings
        close_panel()

        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Arabia')
        # Arabia's first-visit help ("Click on the vase to play the mini-game.", Area RunUpdate 'Arabia Help') is answered.
        until = time.monotonic() + 15
        while time.monotonic() < until:
            notice = page.locator('dialog[role=alertdialog][open]')
            if notice.count(): result['notice'] = notice.first.inner_text(); notice.first.get_by_role('button').first.click(); notice.first.wait_for(state='detached'); break
            page.wait_for_timeout(100)
        # Send back until the host is gone. Each press records what the host does until it is removed (the link
        # empty) or, if something else takes over and it stays (the line says it is here again), until then; the
        # check then presses again, as a player would, at most three times in all. The line is read twice a second,
        # so a host can leave the view by itself (a departure of its own) between the line and the press: the game
        # then refuses with the host's state, the refusal is recorded and the check waits for the line again. A
        # host the room brought itself (may_leave) can also leave altogether before it is sent.
        def send_until_gone(label, first_press=None, may_leave=False):
            presses = []; refusals = 0
            while True:
                until = time.monotonic() + 120
                while line.inner_text() != label + ' is here.':
                    if errors: raise RuntimeError('\n'.join(errors))
                    if may_leave and not presses and native(page, HOST)['host'] in (None, 'freed'): return [{'leftByItself': True, 'tick': tick(), 'refusals': refusals}]
                    assert time.monotonic() < until, {'line': line.inner_text(), 'expected': label + ' is here.', 'native': native(page, HOST)}
                    page.wait_for_timeout(100)
                button('Send back').click(); settled()
                refused = panel.locator('[role=alert]').inner_text()
                if refused:
                    assert refused in (label + ' is still arriving.', label + ' is already leaving.') and refusals < 5, (refused, refusals)
                    refusals += 1; result.setdefault('refusedPresses', []).append({'refused': refused, 'tick': tick(), 'native': native(page, HOST)}); save()
                    # The line is not read again at a refusal: before it is taken as "is here" once more, wait until
                    # it has caught up with the game (its next read) or the game itself says the host is here.
                    stale = time.monotonic() + 10
                    while line.inner_text() == label + ' is here.' and (((native(page, STATUS) or {}).get('hosts') or {}).get('current') or {}).get('state') != 'present' and time.monotonic() < stale: page.wait_for_timeout(100)
                    continue
                press = {'tick': tick(), 'summary': panel.locator('p[role=status]').first.inner_text(), 'line': line.inner_text(), 'reasons': reasons(), 'native': native(page, HOST), 'timeline': []}
                if first_press and not presses: first_press(press)
                presses.append(press); save()
                until = time.monotonic() + 120
                while True:
                    now = native(page, HOST)
                    if now['host'] in (None, 'freed'): press['gone'] = now; press['goneTick'] = tick(); return presses
                    h = now['host']; row = {'tick': tick(), 'flag4b8a': h['flag4b8a'], 'goals': [(g['id'], g['priority']) for g in h['goals']], 'rect': h['rect'], 'line': line.inner_text()}
                    if not press['timeline'] or {k: v for k, v in row.items() if k not in ('tick', 'rect')} != {k: v for k, v in press['timeline'][-1].items() if k not in ('tick', 'rect')}: press['timeline'].append(row)
                    if row['line'] == label + ' is here.': break
                    assert time.monotonic() < until, {'notGone': now}
                    page.wait_for_timeout(200)
                assert len(presses) < 3, {'leaveGivenUp': presses}
        open_rooms()
        first = native(page, STATUS) or {}
        if (first.get('hosts') or {}).get('current'):
            result['naturalBeforeCall'] = send_until_gone(re.sub(r' is (arriving|here|leaving)\.$', '', line.inner_text()))
        assert [o for o in group.get_by_label('Host', exact=True).evaluate("e=>[...e.options].map(o=>[o.value,o.textContent])")] == [['arabia-dog', 'Jones (Mutt)'], ['arabia-cat', 'Pharoah (Siamese)']]
        assert button('Call').is_enabled() and button('Send back').is_disabled() and reasons() == {'call': '', 'send': 'No host is here.'}, reasons()

        # Call: the host comes through Arabia's MakeHostCharacter and is arriving.
        group.get_by_label('Host', exact=True).select_option('arabia-cat'); button('Call').click(); settled()
        assert panel.locator('[role=alert]').inner_text() == '', panel.locator('[role=alert]').inner_text()
        called = {'summary': panel.locator('p[role=status]').first.inner_text(), 'line': line.inner_text(), 'reasons': reasons(), 'callDisabled': button('Call').is_disabled(), 'sendDisabled': button('Send back').is_disabled(), 'native': native(page, HOST), 'tick': tick()}
        record('called-arriving', called)
        assert called['summary'] == 'Pharoah (Siamese) is on the way.' and called['line'] == 'Pharoah (Siamese) is arriving.', called
        assert called['callDisabled'] and called['sendDisabled'] and called['reasons'] == {'call': 'One host visits at a time (Most hosts at once is 1 in Hosts Options).', 'send': 'Pharoah (Siamese) is still arriving.'}, called
        h = called['native']['host']
        assert h['flag3e14'] == 1 and h['breed'] == 'Siamese.cat' and h['inArea'] and called['native']['visit'] == 1 and (h['countdown'] > 0 or not h['onScreen']), called
        # The live line follows the host in, without Refresh.
        # The line is read twice a second and the host's rectangle changes with every step: right at the edge the game
        # can have him wholly outside again when the check reads it. Line, reasons and game must agree within ten
        # seconds; a line that went back to "arriving" meanwhile is waited for again.
        agree = lambda h: h['sendEnabled'] and h['reasons'] == {'call': 'One host visits at a time (Most hosts at once is 1 in Hosts Options).', 'send': ''} and h['native']['host']['onScreen']
        until = time.monotonic() + 10
        while True:
            wait_line('Pharoah (Siamese) is here.')
            here = {'reasons': reasons(), 'sendEnabled': button('Send back').is_enabled(), 'native': native(page, HOST), 'tick': tick()}
            if agree(here) or time.monotonic() > until: break
            page.wait_for_timeout(100)
        record('called-here', here)
        assert agree(here), here

        # Send back: the original leaving steps, then removal off screen.
        def first_press(leaving):
            record('sent-leaving', leaving)
            assert leaving['summary'] == 'Pharoah (Siamese) is leaving.' and leaving['line'] == 'Pharoah (Siamese) is leaving.', leaving
            assert leaving['reasons']['send'] == 'Pharoah (Siamese) is already leaving.', leaving
            lh, view = leaving['native']['host'], leaving['native']['view']
            assert lh['flag4b8a'] == 1 and any(g['id'] == 34 and g['priority'] == 99 and g['utility'] for g in lh['goals']), leaving
            assert lh['utility'][2] <= 0 or lh['utility'][0] >= view[0], ('the utility sprite stands past a side edge', leaving)
        result['checks']['sent-presses'] = send_until_gone('Pharoah (Siamese)', first_press)
        wait_line('No host is here.', 10); gone = native(page, HOST)
        record('sent-gone', {'native': gone, 'presses': len(result['checks']['sent-presses']), 'reasons': reasons(), 'callEnabled': button('Call').is_enabled(), 'tick': tick()})
        assert gone['visit'] == 1 and button('Call').is_enabled() and reasons()['call'] == '', result['checks']['sent-gone']

        # The room's own visits go on after a called one (its own MakeHostCharacter, every twentieth tick, 80% skip after a visit).
        native(page, "R=>{R.owners.world.acceptNativeHostCharacterRolls=true;return true;}")
        try:
            until = time.monotonic() + 180
            while (natural := native(page, HOST))['host'] is None:
                if time.monotonic() > until: raise AssertionError('no natural visit after the called one')
                page.wait_for_timeout(250)
        finally: native(page, "R=>{delete R.owners.world.acceptNativeHostCharacterRolls;return true;}")
        label = {'Mutt.dog': 'Jones (Mutt)', 'Siamese.cat': 'Pharoah (Siamese)'}[natural['host']['breed']]
        record('natural-visit', {'native': natural, 'tick': tick()})
        result['checks']['natural-sent'] = send_until_gone(label, may_leave=True); save()
        wait_line('No host is here.', 10)

        # Phone sizes: every Hosts control at least 44 pixels high and on the screen.
        phone = {}
        for width, height in ((390, 844), (844, 390)):
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(500)
            boxes = {}
            for name, element in (('Host', group.get_by_label('Host', exact=True)), ('Call', button('Call')), ('Send back', button('Send back'))):
                element.scroll_into_view_if_needed(); page.wait_for_timeout(100); boxes[name] = element.bounding_box()
            page.screenshot(path=str(out / f'phone-{width}x{height}.png'))
            phone[f'{width}x{height}'] = boxes
            assert all(b['height'] >= 43.5 and b['x'] >= 0 and b['x'] + b['width'] <= width + 0.5 and b['y'] >= 0 and b['y'] + b['height'] <= height + 0.5 for b in boxes.values()), (width, height, boxes)
        record('phone', phone, shot=False)
        page.set_viewport_size({'width': 1200, 'height': 900}); page.wait_for_timeout(300); close_panel()
        result['close'] = close_game(page, poll); assert not errors, errors; result['status'] = 'passed'
    except Exception:
        result['status'] = 'failed'; result['error'] = traceback.format_exc()
        if page:
            try: page.screenshot(path=str(out / 'failure.png')); result['failureState'] = native(page, HOST)
            except Exception: result['cleanupError'] = traceback.format_exc()
        raise
    finally: save(); context.close()


def run_policy(browser, origin, runtime, out):
    """host_call hidden and host_send disabled: the panel leaves Call out, keeps Send back off with its reason, and the
    game refuses both requests (a hidden key is not allowed either). The earlier keys of the two host settings
    (max_hosts hidden, hosts_many_pets disabled) apply to Hosts Options' rows."""
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        menu(page, '^Cheat Options'); panel = page.locator(PANEL); panel.wait_for(state='visible', timeout=60000)
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        panel.get_by_role('tab', name='Rooms', exact=True).click()
        group = panel.locator('fieldset').filter(has=page.locator('legend', has_text='Hosts')); group.wait_for(state='visible')
        result['panel'] = {'call': group.get_by_role('button', name='Call', exact=True).count(), 'host': group.get_by_label('Host', exact=True).count(),
                           'sendDisabled': group.get_by_role('button', name='Send back', exact=True).is_disabled(), 'sendReason': page.locator('#cheat-host-send-reason').inner_text()}
        page.screenshot(path=str(out / 'policy-panel.png'))
        refuse = "async(R,C,G,request)=>{try{await R.cheatOptions.apply(request);return null;}catch(e){return String(e.message);}}"
        result['refusals'] = {'call': native(page, refuse, {'action': 'call-host', 'roomId': 'adoptionCenter', 'hostId': 'arabia-cat'}), 'send': native(page, refuse, {'action': 'send-host', 'roomId': 'adoptionCenter'})}
        assert result['panel'] == {'call': 0, 'host': 0, 'sendDisabled': True, 'sendReason': 'Disabled for this game.'}, result
        assert result['refusals'] == {'call': 'This cheat is disabled for this game.', 'send': 'This cheat is disabled for this game.'}, result
        panel.get_by_role('button', name='Close window', exact=True).last.click(); panel.wait_for(state='detached')
        menu(page, r'^Hosts Options'); hosts = page.locator('[data-browser-options="hosts"]'); hosts.wait_for()
        page.wait_for_function("()=>{const s=document.querySelector('[data-browser-options=hosts] [data-host-room=arabia]');return s&&!s.disabled}")
        result['hostsOptions'] = {'most': hosts.get_by_label('Most hosts at once', exact=True).count(), 'manyPets': hosts.get_by_label('Hosts visit even with many pets out', exact=True).count(),
                                  'manyPetsDisabled': hosts.get_by_label('Hosts visit even with many pets out', exact=True).is_disabled()}
        page.screenshot(path=str(out / 'policy-hosts-options.png'))
        assert result['hostsOptions'] == {'most': 0, 'manyPets': 1, 'manyPetsDisabled': True}, result
        hosts.get_by_role('button', name='Cancel', exact=True).click(); hosts.wait_for(state='detached')
        result['close'] = close_game(page, poll); assert not errors, errors; result['status'] = 'passed'
    except Exception:
        result['status'] = 'failed'; result['error'] = traceback.format_exc(); raise
    finally: (out / 'policy-evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8'); context.close()


def policy_keys():
    """The policy server's keys as a deployment's .env gives them (server.shared.runtime_config), the two host settings by their
    earlier Cheat Options names."""
    with tempfile.TemporaryDirectory() as directory:
        env = Path(directory) / '.env'
        env.write_text('PETZ_UI_HIDDEN=menu.options.cheat_options.host_call,menu.options.cheat_options.max_hosts\n'
                       'PETZ_UI_DISABLED=menu.options.cheat_options.host_send,menu.options.cheat_options.hosts_many_pets\n', encoding='utf-8')
        config = load_runtime_config(env, {})
    return {'hidden': config['hidden'], 'disabled': config['disabled']}


def serve(config):
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, **config})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main():
    p = argparse.ArgumentParser(description=__doc__); p.add_argument('--runtime', choices=['main', 'worker'], default='worker'); p.add_argument('--out', type=Path, default=ROOT / 'local/host-cheats/check'); args = p.parse_args()
    out = args.out / args.runtime; out.mkdir(parents=True, exist_ok=True)
    files = list((ROOT / 'web').rglob('*.js')) + [ROOT / 'web/content/ui-en.json']; pins = {str(f.relative_to(ROOT)): hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
    servers = [serve({}), serve(policy_keys())]
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{servers[0].server_port}', args.runtime, out)
                run_policy(browser, f'http://127.0.0.1:{servers[1].server_port}', args.runtime, out)
            finally: browser.close()
    finally:
        for server in servers: server.shutdown(); server.server_close()
        changed = [name for name, digest in pins.items() if hashlib.sha256((ROOT / name).read_bytes()).hexdigest() != digest]
        (out / 'source-changes.json').write_text(json.dumps(changed), encoding='utf-8'); assert not changed, ('source files changed while the check ran; rerun', changed)
    print(json.dumps({'runtime': args.runtime, 'status': 'passed'}), flush=True)


if __name__ == '__main__':
    main()
