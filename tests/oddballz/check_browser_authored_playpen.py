"""Exercise authored eggs on the normal Oddballz page in Chromium.

Run from the checkout with python -m tests.oddballz.check_browser_authored_playpen.
Use --egg-aging for the Local Files import and IndexedDB revisit.
Requires Node and Playwright Chromium. The generated bundle lives only in the
temporary directory served by this check.
"""
import argparse
import json
import time

from playwright.sync_api import expect, sync_playwright

from tests.oddballz.authored_playpen_server import authored_playpen_server
from tests.oddballz.check_browser_oddballz_playpen import (
    DATA, DRAWN, LEGACY_CIVIL_TIME, LOOK, SIZES, TIMER_SPEED, choose_menu_command, enter,
    one_update, paused, playpen_client_point, send_touch, touch_arrived,
)

STORED_EGG = """async() => {
  const {openOddballzStorage}=await import('/oddballz/storage.js');
  const storage=await openOddballzStorage();
  try {
    const {integers}=await storage.readCreatureProfiles();
    return [20,55,56,57,6].map(id => integers.get('1/0/'+id) ?? null);
  } finally {storage.close();}
}"""


def exercise(page, origin):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.add_init_script(TIMER_SPEED)
    page.clock.install(time=LEGACY_CIVIL_TIME)
    page.goto(origin + '/oddballz/')
    enter(page)
    page.wait_for_function(DRAWN, timeout=20000)
    paused(page)
    look = page.evaluate(LOOK)
    assert not look['hidden'] and not look['note'], look
    width, height = look['size']
    sx, sy = width - 72 - 20, height - 32 - 40
    assert look['shelf'] == f'{sx},{sy}', look
    home, neighbor, floor = (sx + 19, sy + 15), (sx + 27, sy + 15), (80, 100)
    outside = {'': '', 'AA': '1/0:AA', 'BB': '1/1:BB'}
    canvas = page.locator('#oddballz-playpen')

    def check(egg, home_colour, floor_colour, neighbor_colour=72):
        actual = canvas.evaluate("""(canvas, points) => ({
          egg:canvas.dataset.egg, out:canvas.dataset.out,
          pixels:points.map(([x,y])=>Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data))
        })""", [home, neighbor, floor])
        colours = (home_colour, neighbor_colour, floor_colour)
        assert actual == {'egg': egg, 'out': outside[egg], 'pixels': [[v, v, v, 255] for v in colours]}, actual

    def move(point):
        page.mouse.move(*playpen_client_point(look, *point))
        one_update(page)

    check('', 71, 5)
    move(home)
    page.mouse.down()
    one_update(page)
    check('AA', 93, 5)
    move(floor)
    check('AA', 23, 93)

    # Release the right button over the neighbor while the left button is
    # still down. The release point reaches the crate before another update.
    page.mouse.down(button='right')
    one_update(page)
    page.evaluate("""() => {
      window.addEventListener('mouseup', e => {
        window.authoredHandoffRelease = [e.isTrusted, e.button, e.buttons];
      }, {capture:true, once:true});
    }""")
    page.mouse.move(*playpen_client_point(look, *neighbor))
    page.mouse.up(button='right')
    assert page.evaluate('() => window.authoredHandoffRelease') == [True, 2, 1]
    one_update(page)
    check('', 71, 5)
    one_update(page)
    check('', 71, 5)
    page.mouse.up()
    one_update(page)
    check('', 71, 5)
    # Pickup two pixels left of Birch's centre leaves the shell a little
    # ahead of the pointer during the horizontal throw.
    move((neighbor[0] - 2, neighbor[1]))
    page.mouse.down()
    one_update(page)
    check('BB', 71, 5, neighbor_colour=94)

    # Birch has shell artwork only, so it stays available for the recatch.
    throw_y = floor[1]
    move((width - 55, throw_y))
    one_update(page)
    page.mouse.move(*playpen_client_point(look, width - 1, throw_y))
    page.mouse.up()
    one_update(page)

    def shell_columns():
        return canvas.evaluate("""(canvas,y) => {
          const rgba=canvas.getContext('2d').getImageData(0,y,canvas.width,1).data;
          const columns=[];
          for(let x=0;x<canvas.width;x++) {
            if(rgba[4*x]===94 && rgba[4*x+1]===94 && rgba[4*x+2]===94 && rgba[4*x+3]===255) columns.push(x);
          }
          return columns;
        }""", throw_y)

    wall = shell_columns()
    assert wall == list(range(width - 6, width)), ('throw missed the right wall', wall, page.evaluate(DATA))
    one_update(page)
    reflected = shell_columns()
    assert len(reflected) == 6 and reflected == list(range(reflected[0], reflected[0] + 6)), reflected
    assert reflected[-1] < wall[0], ('shell did not reflect left from the wall', wall, reflected)
    intercept = (reflected[3], throw_y)
    page.mouse.move(*playpen_client_point(look, *intercept))
    page.mouse.down(button='right')
    one_update(page)
    floor = (floor[0] + 40, floor[1] + 20)
    move(floor)
    check('BB', 71, 94, neighbor_colour=23)
    assert not shell_columns(), ('Birch stayed on the throw line after the recatch', intercept)
    move(neighbor)
    page.mouse.up(button='right')
    one_update(page)
    check('', 71, 5)

    # Hold Alder still for a second sample on the floor before the release.
    move(home)
    page.mouse.down()
    one_update(page)
    check('AA', 93, 5)
    move(floor)
    one_update(page)
    held = page.evaluate(DATA)
    assert held['states'] == '28,84' and not held['creature'], held
    page.mouse.up()
    one_update(page)

    check_alder_hatch(page)
    # Use the newborn's painted bounds for a real right-button pickup. Its
    # first active pointer update follows the emergence cue.
    newborn = page.evaluate(LOOK)
    left, top, right, bottom = map(int, newborn['creature'].split(','))
    width, height = newborn['size']
    hand = ((max(0, left) + min(width - 1, right)) // 2,
            (max(0, top) + min(height - 1, bottom)) // 2)
    assert 0 <= hand[0] < width and 0 <= hand[1] < height, newborn
    page.mouse.move(*playpen_client_point(newborn, *hand))
    page.mouse.down(button='right')
    one_update(page)
    lifted = page.evaluate(LOOK)
    assert lifted['states'].endswith(',35') and lifted['egg'] == 'AA', lifted
    # Move horizontally toward the half of the canvas with more room. The
    # dangling pose can change its vertical bounds independently of the hand.
    dx = 48 if hand[0] < width // 2 else -48
    page.mouse.move(*playpen_client_point(lifted, hand[0] + dx, hand[1]))
    one_update(page)
    carried = page.evaluate(DATA)
    assert carried['states'].endswith(',35') and carried['creatures'] == 'AA:' + carried['creature'], carried
    assert carried['out'] == '1/0:AA', carried
    carried_left = int(carried['creature'].split(',')[0])
    lift_left = int(lifted['creature'].split(',')[0])
    assert (carried_left - lift_left) * dx > 0, (lifted, carried)
    page.mouse.up(button='right')
    # The shell keeps the previous button sample for one native update.
    one_update(page)
    one_update(page)
    released = page.evaluate(DATA)
    assert not released['states'].endswith(',35'), released
    assert released['creature'] and released['creatures'] == 'AA:' + released['creature'], released
    assert released['out'] == '1/0:AA', released
    end = page.evaluate(LOOK)
    assert (end['rect'], end['size'], end['shelf']) == (look['rect'], look['size'], look['shelf']), end
    assert not errors, errors


def check_alder_hatch(page):
    # A bundle without a Brain bank can open the shell on the release update.
    released = page.evaluate(DATA)
    assert released['out'] == '1/0:AA' and released['states'] in ('28,84', '28,83'), released
    # The opening pose and the newborn's first lazy state are separate native
    # publications. Read after each simulated update so a short pose is visible.
    opening = False
    for _ in range(1500):
        state = page.evaluate(DATA)
        if state['states'] == '28,83' and state['creature'] and state['frame'] in ('1', '2'):
            opening = True
        if state['states'].startswith('9,') and state['creature']:
            break
        one_update(page)
    else:
        raise AssertionError(('Alder did not emerge from its shell', state))
    assert opening, ('missing Alder opening pose', state)
    assert state['egg'] == 'AA' and state['out'] == '1/0:AA', state
    assert state['creatures'] == 'AA:' + state['creature'], state

    bounds = [int(n) for n in state['creature'].split(',')]
    # The four coat colours (111, 135, 147, 159) are depth-shaded, then
    # quantized through the four-bit-per-channel palette lookup. These gray
    # coat entries are distinct from the floor, the crate and every egg frame.
    grays = page.locator('#oddballz-playpen').evaluate("""(canvas, [left,top,right,bottom]) => {
      const x=Math.max(0,left), y=Math.max(0,top);
      const w=Math.min(right+1,canvas.width)-x, h=Math.min(bottom+1,canvas.height)-y;
      if (w<=0 || h<=0) return {};
      const rgba=canvas.getContext('2d').getImageData(x,y,w,h).data;
      const grays={};
      for (let i=0;i<rgba.length;i+=4) {
        const c=rgba[i];
        if (rgba[i+1]===c && rgba[i+2]===c && rgba[i+3]===255) grays[c]=(grays[c]||0)+1;
      }
      return grays;
    }""", bounds)
    ink = [grays[str(c)] for c in (102, 119, 136, 153) if str(c) in grays]
    assert len(ink) >= 2 and sum(ink) >= 16, ('Alder coat pixels missing', grays, bounds, state)


def exercise_touch_hatch(page, origin, *, lose_capture=False):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.add_init_script(TIMER_SPEED)
    page.clock.install(time=LEGACY_CIVIL_TIME)
    page.goto(origin + '/oddballz/', timeout=20000)
    enter(page)
    page.wait_for_function(DRAWN, timeout=20000)
    paused(page)
    canvas = page.locator('#oddballz-playpen')
    assert canvas.is_visible(), page.evaluate(LOOK)
    one_update(page)
    look = page.evaluate(LOOK)
    assert not look['hidden'] and not look['note'], look
    sx, sy = map(int, look['shelf'].split(','))
    home, carried, floor = (sx + 19, sy + 15), (80, 100), (120, 120)
    points = [playpen_client_point(look, *point) for point in (home, carried, floor)]
    assert canvas.evaluate(
        '(canvas, points) => points.every(([x,y]) => document.elementFromPoint(x,y)===canvas)', points
    ), (points, look)
    canvas.evaluate("""(canvas, observeLoss) => {
      const events = window.authoredTouchEvents = [];
      const types = ['pointerdown', 'pointerup', 'pointercancel'];
      if (observeLoss) types.push('lostpointercapture');
      for (const type of types) {
        canvas.addEventListener(type, e => events.push([
          e.type, e.pointerType, e.isTrusted, e.isPrimary, e.pointerId, canvas.hasPointerCapture(e.pointerId)
        ]));
      }
    }""", lose_capture)

    def check_pickup(out, colours):
        actual = canvas.evaluate("""(canvas, points) => ({
          out:canvas.dataset.out,
          pixels:points.map(([x,y])=>Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data))
        })""", [home, carried, floor])
        assert actual == {'out': out, 'pixels': [[v, v, v, 255] for v in colours]}, actual

    session = page.context.new_cdp_session(page)

    def contact(kind, point):
        x, y = playpen_client_point(look, *point)
        send_touch(session, kind, x, y)
        assert touch_arrived(page, look, {'x': x, 'y': y}), (kind, point, page.evaluate(DATA))
        one_update(page)

    def await_events(count):
        deadline = time.monotonic() + 2
        events = page.evaluate('window.authoredTouchEvents')
        while len(events) < count and time.monotonic() < deadline:
            time.sleep(0.01)
            events = page.evaluate('window.authoredTouchEvents')
        return events

    try:
        check_pickup('', (71, 5, 5))
        contact('touchStart', home)
        check_pickup('1/0:AA', (93, 5, 5))
        events = page.evaluate('window.authoredTouchEvents')
        assert len(events) == 1, events
        down = events[0]
        assert down[:4] == ['pointerdown', 'touch', True, True] and down[5], down
        contact('touchMove', carried)
        check_pickup('1/0:AA', (23, 93, 5))
        contact('touchMove', floor)
        check_pickup('1/0:AA', (23, 5, 93))
        # Give the hand a stationary sample so the release is a drop.
        one_update(page)
        held = page.evaluate(DATA)
        assert held['states'] == '28,84' and not held['creature'], held
        up = ['pointerup', 'touch', True, True, down[4], False]
        if lose_capture:
            drift = (160, 120)
            drift_client = playpen_client_point(look, *drift)
            assert canvas.evaluate('(canvas,[x,y])=>document.elementFromPoint(x,y)===canvas', drift_client)
            # Release the browser's capture while the contact is still down.
            # A real move processes the pending loss before dispatching that move.
            assert canvas.evaluate("""(canvas,id)=>{
              if(!canvas.hasPointerCapture(id))return false;
              canvas.addEventListener('pointermove',e=>window.authoredTouchEvents.push([
                e.type,e.pointerType,e.isTrusted,e.isPrimary,e.pointerId,canvas.hasPointerCapture(e.pointerId),e.buttons
              ]),{once:true});
              canvas.releasePointerCapture(id);return !canvas.hasPointerCapture(id);
            }""", down[4]), down
            send_touch(session, 'touchMove', *drift_client)
            lost = ['lostpointercapture', 'touch', True, True, down[4], False]
            drift_event = ['pointermove', 'touch', True, True, down[4], False, 1]
            handoff = [down, lost, drift_event]
            events = await_events(len(handoff))
            assert events == handoff, events

            def check_released():
                state, colours = canvas.evaluate("""(canvas,points)=>[
                  {...canvas.dataset},points.map(([x,y])=>Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data))
                ]""", [floor, drift])
                assert state['pointer'] == held['pointer'] and state['out'] == '1/0:AA', state
                assert colours[0] in ([93, 93, 93, 255], [68, 68, 68, 255]) and colours[1] == [5, 5, 5, 255], colours

            one_update(page)
            check_released()
            # The egg cannot open while the game still considers it held.
            # Keep the browser contact down until we see the hatch enter.
            for _ in range(1500):
                state = page.evaluate(DATA)
                if state['states'] == '28,83':
                    break
                one_update(page)
            else:
                raise AssertionError(('capture loss did not release the egg', state))
            assert page.evaluate('window.authoredTouchEvents') == handoff
            send_touch(session, 'touchEnd', *drift_client)
            events = await_events(len(handoff) + 1)
            assert events == [*handoff, up], events
            one_update(page)
            check_released()
        else:
            send_touch(session, 'touchEnd', *playpen_client_point(look, *floor))
            events = await_events(2)
            assert events == [down, up], events
            one_update(page)
            check_alder_hatch(page)
    finally:
        session.detach()
    assert not errors, errors


def exercise_egg_aging(page, origin):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.add_init_script(TIMER_SPEED)
    page.clock.install(time=LEGACY_CIVIL_TIME)
    page.goto(origin + '/oddballz/')

    def open_playpen():
        enter(page)
        page.wait_for_function(DRAWN, timeout=20000)
        look = page.evaluate(LOOK)
        assert not look['hidden'] and not look['note'] and not look['creature'], look
        return look

    look = open_playpen()
    choose_menu_command(page, 'file', 61601)
    files = page.locator('[data-browser-options="local-files"]')
    files.locator('[data-local-files-folder="profiles"]').click(timeout=10000)
    files.locator('[data-local-files-row]').filter(has_text='Alder').click(timeout=10000)
    files.locator('input[type=file]').set_input_files({
        'name': 'visit.ini', 'mimeType': 'text/plain',
        'buffer': b'[ODDBALLZ]\r\nAge=94\r\nLast Day=18\r\nLast Month=11\r\nLast Year=126\r\n',
    })
    files.get_by_role('button', name='Replace', exact=True).click(timeout=10000)
    expect(files.get_by_role('log')).to_contain_text('has its values now.', timeout=10000)
    imported = page.evaluate(STORED_EGG)
    assert imported == [94, 18, 11, 126, None], imported
    files.get_by_role('button', name='Close window', exact=True).click(timeout=10000)
    files.wait_for(state='hidden', timeout=10000)

    def until(predicate, description, max_updates=180):
        for _ in range(max_updates):
            state = page.evaluate(DATA)
            if predicate(state):
                return state
            one_update(page)
        raise AssertionError((description, state, errors))

    def visit(look, age, day):
        paused(page)
        sx, sy = map(int, look['shelf'].split(','))
        width, height = look['size']
        assert (sx, sy) == (width - 256 - 20, height - 32 - 40), look

        def move(x, y):
            page.mouse.move(*playpen_client_point(look, x, y))
            one_update(page)

        move(sx + 19, sy + 15)
        page.mouse.down()
        one_update(page)
        assert page.evaluate(DATA)['out'] == '1/0:AA'
        move(130, 100)
        one_update(page)
        page.mouse.up()
        one_update(page)
        # The egg tests for a wobble on two of 101 random draws per update.
        # Allow both visits the same hatch window as the authored mouse and touch checks.
        hatched = until(
            lambda state: state['creature'] and state['states'].split(',')[0] != '28',
            'saved egg did not hatch', max_updates=1500,
        )
        assert hatched['out'] == '1/0:AA' and hatched['creatures'].startswith('AA:'), hatched
        assert not hatched['states'].startswith('9,'), hatched
        left, top, right, bottom = map(int, hatched['creature'].split(','))
        move((left + right) // 2, (top + bottom) // 2)
        page.mouse.down(button='right')
        one_update(page)
        held = page.evaluate(DATA)
        assert held['states'].endswith(',35'), held
        move(sx + 40, sy - 80)
        one_update(page)
        page.mouse.up(button='right')
        until(lambda state: not state['out'] and not state['creature'], 'egg did not return to the tray')
        pixel = page.locator('#oddballz-playpen').evaluate(
            "(canvas, [x,y]) => Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data)",
            [sx + 19, sy + 15],
        )
        assert pixel == [71, 71, 71, 255], pixel
        for _ in range(20):
            saved = page.evaluate(STORED_EGG)
            if saved[:4] == [age, day, 11, 126] and saved[4] is not None:
                return
            one_update(page)
        raise AssertionError(('returned egg profile did not commit', saved, errors))

    visit(look, 94, 18)
    page.clock.resume()
    page.clock.set_system_time('2026-11-19T12:05:00Z')
    page.evaluate("()=>localStorage.setItem('oddballz.backup-reminders','false')")
    page.reload()
    look = open_playpen()
    reopened = page.evaluate(STORED_EGG)
    assert reopened[:4] == [94, 18, 11, 126] and reopened[4] is not None, reopened
    visit(look, 100, 19)
    assert not errors, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--egg-aging', action='store_true')
    args = parser.parse_args()
    with authored_playpen_server(egg_aging=args.egg_aging) as (origin, _), sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=['--disable-gpu'])
        try:
            page = browser.new_page(viewport={'width': 640, 'height': 480}, timezone_id='UTC', locale='en-US')
            if args.egg_aging:
                exercise_egg_aging(page, origin)
            else:
                exercise(page, origin)
                page.close()
                for lose_capture in (False, True):
                    phone = browser.new_page(**SIZES['phone'], timezone_id='UTC', locale='en-US')
                    exercise_touch_hatch(phone, origin, lose_capture=lose_capture)
                    phone.close()
        finally:
            browser.close()
    result = {'authoredEggAgingInIndexedDB': 'passed'} if args.egg_aging else {
        'authoredEggDragAndReturn': 'passed', 'authoredTwoButtonHandoff': 'passed', 'authoredAlderHatch': 'passed',
        'authoredNewbornPickup': 'passed', 'authoredEggThrowAndCatch': 'passed', 'authoredTouchHatch': 'passed', 'authoredTouchCaptureLoss': 'passed',
    }
    print(json.dumps(result))


if __name__ == '__main__':
    main()
