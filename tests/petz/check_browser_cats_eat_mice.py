"""Cats hunt and eat mice (port addition, off by default): the Behavior Options box and the hunt.

The box: Options > Behavior Options > Catz > Goals lists "Cats hunt and eat mice" among the cats' goals, marked
"(Reframed)", off (General Options must no longer show it, nor a Pets group). Ticking it applies at once
(world.nativeCatsEatMice) and stores petz-port.cats-eat-mice, unticking it does the same at once, the window has no
OK, Cancel restores, the caption X and Escape keep, a reload keeps it. A browser with its saved choice on starts
ticked and can turn it off across a reload. A deployment that hides
menu.options.behavior_options.cats_eat_mice shows no such line in the Catz Goals list; one that disables it shows a
box that cannot be changed.

The hunt (--part hunt): the check adopts a Persian and then a Maine Coon through Pick A Pet (Adopt Now puts the
first away), ticks the box, and for each cat sets Liveliness (85 and 95) and Fullness (5) with Cheat Options'
own commands and teaches it the two Mice by the game's LearnAboutSprite (530170, the call a finished
investigation makes: a goal about a sprite is offered only to a pet that knows it). The game then runs at Game
Speed 3x with the pointer parked; each watch starts once a Mouse is out of its hole (after a room entry both may stay
in for minutes; a pet may also leave the room by the Door on its own, which ends the check with that reason). The
cat below the threshold must be asked about a Mouse (five times) and never take the eat goal toward one; the cat
above it must take the eat goal toward a Mouse, within --updates updates. Natural catches and meals are counted
until then (uncommon: a pounce is mostly replaced before its catch cue; the cat has also eaten a Mouse by itself).
The catch is then CONSTRUCTED, as tests/petz/native-cat-mouse-hunt-original.test.mjs constructs it: while the eat goal
is on top with Plan 92 toward a Mouse that is out, the check makes State 32's catch cue calls (4f729e AttachSprite
on ball 20, repeated until AttachSprite's own rules accept; 4f72ad SetUsed) and the jump Plan 92 makes after a
catch under the eat goal (56ae86, phase 24). From there the game runs by itself and must eat the Mouse within
--meal-updates (a caught Mouse not yet in the cat's mouth is let go when the cat starts to walk, StateLocomote
524b80; the catch is then made again, at most four times): an eaten Mouse is one of five MouseSprites still, in outer state 1 inside a Lair's Host, the cat
holds nothing and its Fullness rose. Its fear (100 after the catch) is then set to 0 through the Mouse's own
setter and whether it comes out again within --return-updates is reported (a pet near its hole keeps it in).
Last, the box is unticked; once the eat goals the cat took while it was on have ended (the switch does not end them;
they end by themselves), the same hungry cat is watched again: asked about a Mouse, it refuses, takes no eat goal
toward one and eats none.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_cats_eat_mice --runtime worker --part all
"""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, open_general, control, menu, DIALOG
from tests.petz.native_application_context import application_worker, native, wait_native
from tests.petz.check_browser_native_goto import AREA
from tests.petz.check_browser_rehoming import adopt, to_adoption_center
from tests.petz.built_pets import names

ROOT = Path(__file__).parents[2]
KEY = 'petz-port.cats-eat-mice'
CONTROL = 'menu.options.behavior_options.cats_eat_mice'
LABEL = 'Cats Hunt And Eat Mice'
EXTENSION = DIALOG + ' [data-port-general-options]'
PANEL = '[data-browser-options="behavior"]'
FLAG = 'R=>R.owners.world.nativeCatsEatMice'
STORED = f"()=>localStorage.getItem('{KEY}')"


def flag(page, expected):
    wait_native(page, '(R,C,G,want)=>R.owners.world.nativeCatsEatMice===want', expected)


def open_behavior(page):
    """Options > Behavior Options, loaded (its boxes are enabled once the game's choices have arrived), on its Catz tab."""
    menu(page, '^Behavior Options'); panel = page.locator(PANEL); panel.wait_for(state='visible', timeout=60000)
    panel.locator('[data-behavior-goal]:not([disabled])').first.wait_for(state='attached', timeout=60000)
    tab = panel.get_by_role('tab', name='Catz', exact=True); tab.click(); assert tab.get_attribute('aria-selected') == 'true', tab.get_attribute('aria-selected')
    return panel


def close_behavior(panel, button):
    panel.get_by_role('button', name=button, exact=True).click(); panel.wait_for(state='detached', timeout=60000)


def set_option(page, on):
    """Tick or untick the box in Behavior Options (it applies at once) and close the window."""
    panel = open_behavior(page); box = panel.get_by_label(LABEL, exact=True)
    if on: box.check()
    else: box.uncheck()
    flag(page, on); close_behavior(panel, 'Close window'); flag(page, on)


def box_checks(browser, origins, runtime, out_dir):
    out = {}
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, storage_state={
        'cookies': [], 'origins': [{'origin': origins['stored_on'], 'localStorage': [{'name': KEY, 'value': 'true'}]}],
    })
    try:
        page, errors, poll, tick = start(context, origins['plain'], runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        assert page.evaluate(STORED) is None and native(page, FLAG) is False
        # General Options no longer has the box, nor a Pets group.
        open_general(page); extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        assert extension.get_by_label(LABEL, exact=True).count() == 0 and extension.locator('[data-options-group="pets"]').count() == 0
        page.locator(DIALOG).screenshot(path=str(out_dir / f'general-options-{runtime}.png'))
        control(page, 2).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        # Behavior Options: a line of the Catz tab's Goals list, marked (Reframed), and of no other tab; the port's rules
        # for every kind are Extra Options, below the tabs, with no buttons but each line's "?".
        panel = open_behavior(page); box = panel.get_by_label(LABEL, exact=True)
        assert panel.locator('[data-behavior-reframed]').count() == 1 and panel.locator('[data-behavior-reframed="all"] > legend').inner_text() == 'Extra Options'
        assert panel.locator('[data-behavior-reframed="all"] button:not([data-behavior-info])').count() == 0
        assert box.count() == 1 and not box.is_checked() and box.is_enabled()
        assert panel.locator('[data-behavior-list="catz"]').get_by_label(LABEL, exact=True).count() == 1
        mark = panel.locator('[data-behavior-list="catz"] #' + box.get_attribute('aria-describedby'))
        assert mark.inner_text() == '(Reframed)' and mark.get_attribute('data-reframed') == 'true'
        assert box.is_visible(); panel.screenshot(path=str(out_dir / f'behavior-options-catz-{runtime}.png'))
        panel.get_by_role('tab', name='Dogz', exact=True).click(); assert not box.is_visible(); panel.get_by_role('tab', name='Catz', exact=True).click()
        box.check(); flag(page, True); poll("k=>localStorage.getItem(k)==='true'", KEY)  # a change applies (and is stored) at once
        box.uncheck(); flag(page, False); poll("k=>localStorage.getItem(k)==='false'", KEY)  # and so does the change back
        assert panel.get_by_role('button', name='OK', exact=True).count() == 0 and panel.get_by_role('button', name='Cancel', exact=True).count() == 1
        box.check(); flag(page, True)
        close_behavior(panel, 'Cancel')
        flag(page, False); assert page.evaluate(STORED) == 'false', 'Cancel restores the opening value'
        panel = open_behavior(page); box = panel.get_by_label(LABEL, exact=True); assert not box.is_checked()
        box.check(); flag(page, True)
        close_behavior(panel, 'Close window')
        flag(page, True); assert page.evaluate(STORED) == 'true', 'the caption X keeps it'
        assert not errors, errors
        page.close()
        page, errors, poll, tick = start(context, origins['plain'], runtime)
        assert native(page, FLAG) is True and page.evaluate(STORED) == 'true', 'a reload keeps the choice'
        panel = open_behavior(page); box = panel.get_by_label(LABEL, exact=True); assert box.is_checked()
        box.uncheck(); flag(page, False)
        page.keyboard.press('Escape'); panel.wait_for(state='detached', timeout=60000)   # Escape keeps, as the caption X does
        flag(page, False); poll("k=>localStorage.getItem(k)==='false'", KEY)
        assert native(page, FLAG) is False and not errors, errors
        out['plain'] = 'off by default; on the Catz tab only; live both ways; Cancel restores; the caption X, Escape and a reload keep it'
        page.close()

        page, errors, poll, tick = start(context, origins['stored_on'], runtime)
        assert page.evaluate(STORED) == 'true' and native(page, FLAG) is True, 'the saved player choice applies at startup'
        panel = open_behavior(page); box = panel.get_by_label(LABEL, exact=True); assert box.is_checked()
        box.uncheck(); flag(page, False)
        close_behavior(panel, 'Close window')
        assert page.evaluate(STORED) == 'false', 'unticking stores the player choice'
        assert not errors, errors
        page.close(); page, errors, poll, tick = start(context, origins['stored_on'], runtime)
        assert page.evaluate(STORED) == 'false' and native(page, FLAG) is False and not errors, errors
        out['stored_on'] = 'ticked from the saved player choice; unticking stays off after a reload'
        page.close()

        page, errors, poll, tick = start(context, origins['hidden'], runtime)
        panel = open_behavior(page)
        assert panel.get_by_label(LABEL, exact=True).count() == 0 and panel.locator('[data-behavior-list="catz"] [data-behavior-switch]').count() == 0 and native(page, FLAG) is False
        close_behavior(panel, 'Close window')
        assert not errors, errors
        out['hidden'] = 'no line in the Catz Goals list'
        page.close()

        page, errors, poll, tick = start(context, origins['disabled'], runtime)
        panel = open_behavior(page); box = panel.get_by_label(LABEL, exact=True)
        assert box.count() == 1 and not box.is_checked() and not box.is_enabled()
        close_behavior(panel, 'Close window')
        assert native(page, FLAG) is False and page.evaluate(STORED) is None and not errors, errors
        out['disabled'] = 'a box that cannot be changed'
        page.close()
    finally:
        context.close()
    return out


# Where the game runs: what the test sets on its cat, and counters on the rule's two seams (the real module answers).
PREPARE = """async(R,C,G,[name,liveliness,fullness])=>{
 const {createNativeCatMouseFood}=await import('/petz/native-cat-mouse-food.js'),{NATIVE_MOUSE_SPRITE_TABLES}=await import('/petz/native-mouse-sprite-construction.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const {createNativePersonalityStartup}=await import('/petz/native-personality-startup.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE}=await import('/petz/native-reference-link.js');
 const {world,heap}=R.owners,m=world.global66a810,scene=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(Boolean);
 const named=a=>{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)));};
 const pet=(await R.cheatOptions.snapshot()).pets.find(p=>p.name===name);if(!pet)throw Error('The cat is not out: '+name);
 await R.cheatOptions.apply({action:'set-trait',petId:pet.id,trait:0,value:liveliness});await R.cheatOptions.apply({action:'set-need',petId:pet.id,need:1,value:fullness});
 const actor=scene().find(a=>isNativeBreedVtable(a.execution?.field0)&&named(a)===name),mice=scene().filter(a=>a.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root&&a.execution.flag3d5c===0);
 for(const mouse of mice){const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const n of[0,4,8,12])views.pointers.add(n);
  const ref=views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.assign(ref,mouse);createNativePersonalityStartup(world).learn(actor.execution.field3d44,ref);links.destroy(ref,0);heap.releaseStackStorage(raw);}
 const food=createNativeCatMouseFood(world),seen=G.catMouse={actor,mice,name,asked:0,yes:0,meals:[]};
 world.isNativeCatMouseFood=(cat,sprite)=>{const answer=food.isMouseFoodFor(cat,sprite);if(cat===seen.actor&&seen.mice.includes(sprite)){seen.asked++;if(answer)seen.yes++;}return answer;};
 world.takeNativeEatenMouseHome=sprite=>{const home=food.eaten(sprite);if(home)seen.meals.push({tick:R.snapshot().tick,mouse:seen.mice.indexOf(sprite),state:sprite.execution.field3d04,outer:sprite.execution.field3d48.field4,inLair:sprite.execution.field3b64!==world.global66a820});return home;};
 return{id:pet.id,mice:mice.length,option:world.nativeCatsEatMice};}"""
WATCH = """async(R,C,G)=>{const {NATIVE_MOUSE_SPRITE_TABLES}=await import('/petz/native-mouse-sprite-construction.js'),{nativePetzInfoTraits}=await import('/petz/native-petz-info-storage.js');
 const {world,heap}=R.owners,seen=G.catMouse,m=world.global66a810,isMouse=a=>a?.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root;
 const mice=()=>seen.mice.map(a=>[a.execution.field3d48.field4,a.execution.field3d04,a.execution.field140,a.execution.field144]);
 // A pet may leave the room by the Door on its own; its actor is then gone from the scene.
 if(!heap.pointerWords(m.field4c).slice(0,m.field50).includes(seen.actor))return{tick:R.snapshot().tick,present:false,asked:seen.asked,yes:seen.yes,meals:seen.meals,mice:mice()};
 const s=seen.actor.execution,goals=s.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field40?.field4??-1,g.field40?.field38??-1,isMouse(g.field8?.fieldc)]);
 return{tick:R.snapshot().tick,present:true,goals,state:seen.actor.stateMachine.field4,heldMouse:isMouse(s.field330c),fullness:nativePetzInfoTraits(s.field4b64.field9b0.field0)[1].field4,asked:seen.asked,yes:seen.yes,meals:seen.meals,
  mouseSprites:heap.pointerWords(m.field4c).slice(0,m.field50).filter(isMouse).length,mice:mice()};}"""

# One try of the constructed catch (synchronous after its imports): returns whether the cat holds a Mouse.
CATCH = """async(R,C,G)=>{const seen=G.catMouse,M=seen.modules??={pounce:(await import('/petz/native-pet-state-pouncing.js')).createNativePetStatePouncing,contact:(await import('/petz/native-petting-contact.js')).createNativePettingContact,plan:(await import('/petz/native-plan-stalk-attack-sprite.js')).createNativePlanStalkAttackSprite,mouse:(await import('/petz/native-mouse-sprite-construction.js')).NATIVE_MOUSE_SPRITE_TABLES.root};
 const {world,heap}=R.owners,m=world.global66a810,actor=seen.actor,isMouse=a=>a?.execution?.field0===M.mouse,out=held=>({held,tries:seen.tries??0,tick:R.snapshot().tick});
 if(!heap.pointerWords(m.field4c).slice(0,m.field50).includes(actor))return{...out(false),gone:true};
 const s=actor.execution;if(isMouse(s.field330c))return out(true);
 const top=s.field3d50.field14.find(g=>g.field4>0),mouse=top?.field8?.fieldc;
 if(!(top&&top.field4===23&&top.field40?.field4===92&&isMouse(mouse)&&top.field40.field38<16&&!s.field330c))return out(false);
 const pouncing=M.pounce(world),ball=M.contact(actor,world).getModelBall(20);
 if(Number(pouncing.invoke(actor,s.field0,0x38c,mouse,ball,100000))===0)return out(false);
 seen.tries=(seen.tries??0)+1;pouncing.invoke(actor,s.field0,0x394,mouse,ball,0,-1,0,1,0);if(s.field330c!==mouse)return out(false);
 pouncing.invoke(mouse,mouse.execution.field0,0x274,actor);const manager=s.field3d50;M.plan(world).managerVirtual(actor,manager,manager.field0,0x68,top.field40,24);return out(true);}"""
# The eaten Mouse's own biorhythm 1 (fear, +3d4c, 44 bytes each): read through +c, set through +10 when a value is given.
FEAR = """async(R,C,G,value)=>{const {createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativePetBiorhythmUpdate}=await import('/petz/native-pet-biorhythm-update.js');
 const {world,heap}=R.owners,seen=G.catMouse,mouse=seen.mice[seen.meals.at(-1).mouse],views=createNativeHeapRecordViews(heap,heap.readPointer(mouse,0x3d4c));views.pointers.add(44);
 const trait=views.record(44,44),update=createNativePetBiorhythmUpdate(world),before=update.traitVirtual(trait,trait.field0,0xc);if(value!==null)update.traitVirtual(trait,trait.field0,0x10,value);
 return{before,after:update.traitVirtual(trait,trait.field0,0xc),mouse:seen.meals.at(-1).mouse};}"""


def eat_constructed(page, tick, meal_updates, return_updates, attempts=4):
    """The constructed catch, then the game by itself to the meal and what follows it. A caught Mouse that is not yet
    in the cat's mouth is let go when the cat starts to walk (StateLocomote 524b80 keeps only what is on ball 2 or 3),
    and the next goal often makes it walk; the catch is then made again, at most `attempts` times, all within
    `meal_updates` updates."""
    out = {'attempts': []}; started = tick(); row = None
    for _ in range(attempts):
        first = tick(); caught = None
        while tick() - first < 3000:
            caught = native(page, CATCH); assert not caught.get('gone'), ('the cat left the room', caught)
            if caught['held']: break
            page.wait_for_timeout(100)
        assert caught['held'], ('the constructed catch never held', out, caught)
        attempt = {'catch': {**caught, 'after': tick() - first}}; out['attempts'].append(attempt)
        fullness = [native(page, WATCH)['fullness']]; first = tick(); states = []
        while tick() - started < meal_updates:
            page.wait_for_timeout(100); row = native(page, WATCH); assert row['present'], ('the cat left the room', out, row); fullness.append(row['fullness'])
            if row['state'] in (24, 36) and row['state'] not in states: states.append(row['state'])
            assert row['mouseSprites'] == 5, row
            if row['meals'] or not row['heldMouse']: break
        attempt.update(states=states, after=tick() - first, eaten=bool(row['meals']))
        if row['meals']: out['fullness'] = [min(fullness[-40:]), row['fullness']]; break
        if tick() - started >= meal_updates: break
    out['mealAfter'] = tick() - started
    assert row is not None and len(row['meals']) == 1, ('the caught Mouse was not eaten', out, row)
    meal = row['meals'][0]; assert meal['outer'] == 1 and meal['inLair'], meal
    page.wait_for_timeout(1500); row = native(page, WATCH)
    assert not row['heldMouse'] and row['mouseSprites'] == 5 and row['mice'][meal['mouse']][0] == 1, row
    assert row['fullness'] >= out['fullness'][0] + 2, ('Fullness did not rise', out, row)  # 3 to 6 at the eat cue; it falls again with time
    # Back later: its fear is 100 from the catch (in for about 8.7 minutes of game time); at 0 it may come out again.
    fear = native(page, FEAR, 0); out['fear'] = fear; assert fear['before'] >= 50, fear
    first = tick(); out['cameOutAfter'] = None
    while tick() - first < return_updates:
        page.wait_for_timeout(200); row = native(page, WATCH)
        if row['mice'][meal['mouse']][1] != 1: out['cameOutAfter'] = tick() - first; break
    assert row['mouseSprites'] == 5 and not row['meals'][1:], row
    return out


def watch_cat(page, poll, tick, name, updates, stop_at_meal, wait_out=9000, enough=None):
    """Waits until a Mouse is out of its hole (at most `wait_out` updates: after a room entry both may stay in for
    minutes), then runs the game for at most `updates` updates, until enough(seen, row) holds, and returns what the cat
    did toward the Mice. A pet may leave the room by the Door on its own; that ends the check with its reason."""
    seen = {'name': name, 'eatMouse': 0, 'stalkMouse': 0, 'states': [], 'catches': 0, 'samples': 0}
    first = tick(); row = native(page, WATCH)
    while row['present'] and all(m[0] == 1 for m in row['mice']) and tick() - first < wait_out:
        page.wait_for_timeout(200); row = native(page, WATCH)
    assert row['present'], ('the cat left the room before a Mouse came out', name, tick() - first, row)
    assert any(m[0] != 1 for m in row['mice']), ('no Mouse came out of its hole', tick() - first, row)
    seen['mouseOutAfter'] = tick() - first
    first = tick(); held = False; row = None
    while tick() - first < updates:
        page.wait_for_timeout(150); row = native(page, WATCH); seen['samples'] += 1
        assert row['present'], ('the cat left the room', name, tick() - first, seen, row)
        if any(g[0] == 23 and g[3] for g in row['goals']): seen['eatMouse'] += 1; seen.setdefault('firstEatMouse', row['tick'] - first)
        if any(g[1] == 92 and g[3] for g in row['goals']): seen['stalkMouse'] += 1
        if row['state'] in (31, 32, 24, 36) and row['state'] not in seen['states']: seen['states'].append(row['state'])
        if row['heldMouse'] and not held: seen['catches'] += 1; seen.setdefault('firstCatch', row['tick'] - first)
        held = row['heldMouse']
        assert row['mouseSprites'] == 5, row
        if stop_at_meal and row['meals']: break
        if enough and enough(seen, row): break
    seen.update(updates=tick() - first, asked=row['asked'], yes=row['yes'], meals=row['meals'], fullness=row['fullness'], mice=row['mice'], goals=row['goals'])
    return seen


def hunt(browser, origin, runtime, out_dir, updates, require_meal, meal_updates, return_updates):
    out = {}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime and native(page, AREA) == 'Adoption Center'
        # The lazy cat, then the lively one, named by role (tests/petz/test-pets.js ADOPTION_NAMES).
        for breed, role, liveliness, budget in (('Persian', 'adopted', 85, min(updates, 3000)), ('Maine Coon', 'secondAdopted', 95, updates)):
            name = names()[role]
            if native(page, AREA) != 'Adoption Center': to_adoption_center(page, poll, tick)
            adopt(page, poll, tick, breed, name, 'Tester'); assert native(page, AREA) == 'Family Room'
            if not native(page, FLAG): set_option(page, True)
            prepared = native(page, PREPARE, [name, liveliness, 5]); assert prepared['mice'] == 2 and prepared['option'] is True, prepared
            native(page, 'R=>R.gameSpeed.choose(3)'); page.mouse.move(1100, 120)
            # Enough: the cat below the threshold refused a Mouse five times; the one above it took the eat goal toward one
            # (with --require-meal it is watched until it has eaten a Mouse by itself, or for --updates updates).
            enough = (lambda s, r: r['asked'] >= 5) if liveliness < 90 else None if require_meal else (lambda s, r: s['eatMouse'] > 0 and r['yes'] > 0)
            seen = watch_cat(page, poll, tick, name, budget, liveliness >= 90, enough=enough); out[role] = seen
            native(page, 'R=>R.gameSpeed.choose(1)')
            page.screenshot(path=str(out_dir / f'hunt-{runtime}-{role}.png'))
            assert not errors, errors
            assert seen['asked'] > 0, ('the eat goal was never asked about a Mouse', seen)
            if liveliness < 90:
                assert seen['yes'] == 0 and seen['eatMouse'] == 0 and not seen['meals'], ('a cat below the threshold hunted for food', seen)
            else:
                assert seen['yes'] > 0 and seen['eatMouse'] > 0, ('the cat above the threshold never took the eat goal toward a Mouse', seen)
                for meal in seen['meals']: assert meal['outer'] == 1 and meal['inLair'], meal
                if require_meal: assert seen['meals'], ('no meal', seen)
                if not seen['meals']:
                    native(page, PREPARE, [name, liveliness, 5]); native(page, 'R=>R.gameSpeed.choose(3)')
                    out['constructed'] = eat_constructed(page, tick, meal_updates, return_updates); native(page, 'R=>R.gameSpeed.choose(1)')
                    page.screenshot(path=str(out_dir / f'hunt-{runtime}-{role}-after-meal.png')); assert not errors, errors
                # The option off: the same hungry cat takes no eat goal toward a Mouse. An eat goal it took while the
                # option was on is not ended by the switch (it ends by itself); the check waits for such goals to end,
                # then watches.
                set_option(page, False)
                native(page, PREPARE, [name, liveliness, 5]); native(page, 'R=>R.gameSpeed.choose(3)')
                first = tick(); row = native(page, WATCH)
                while row['present'] and any(g[0] == 23 and g[3] for g in row['goals']) and tick() - first < 3000:
                    page.wait_for_timeout(200); row = native(page, WATCH)
                assert row['present'] and not any(g[0] == 23 and g[3] for g in row['goals']), ('an eat goal toward a Mouse stayed after the switch', tick() - first, row)
                out['offGoalsEndedAfter'] = tick() - first
                native(page, PREPARE, [name, liveliness, 5])
                off = watch_cat(page, poll, tick, name, 1500, False, enough=lambda s, r: r['asked'] >= 5); out['off'] = off; native(page, 'R=>R.gameSpeed.choose(1)')
                assert off['asked'] > 0 and off['yes'] == 0 and off['eatMouse'] == 0 and not off['meals'] and not errors, ('the option off', off, errors)
    finally:
        context.close()
    return out


def serve(assets, config):
    base = handler_for(assets, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, **config})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', default=str(ROOT / 'local' / 'cat-mouse' / 'browser'))
    parser.add_argument('--part', choices=['box', 'hunt', 'all'], default='box')
    parser.add_argument('--updates', type=int, default=6000, help='most game updates the cat above the threshold is watched for, until it takes the eat goal toward a Mouse, before the catch is constructed')
    parser.add_argument('--meal-updates', type=int, default=6000, help='most game updates from the constructed catch to the meal')
    parser.add_argument('--return-updates', type=int, default=3000, help='game updates the eaten Mouse is watched for coming out again')
    parser.add_argument('--require-meal', action='store_true')
    args = parser.parse_args()
    out_dir = Path(args.out); out_dir.mkdir(parents=True, exist_ok=True)
    assets = load_project_assets()
    configs = {'plain': {}, 'stored_on': {}, 'hidden': {'hidden': [CONTROL]}, 'disabled': {'disabled': [CONTROL]}}
    servers = {name: serve(assets, config) for name, config in configs.items()}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                origins = {name: f'http://127.0.0.1:{s.server_port}' for name, s in servers.items()}
                result = {'runtime': args.runtime}
                if args.part in ('box', 'all'): result['box'] = box_checks(browser, origins, args.runtime, out_dir)
                if args.part in ('hunt', 'all'): result['hunt'] = hunt(browser, origins['plain'], args.runtime, out_dir, args.updates, args.require_meal, args.meal_updates, args.return_updates)
                print(json.dumps({'stage': 'cats-eat-mice-accepted', 'result': result}), flush=True)
            finally:
                browser.close()
    finally:
        for s in servers.values(): s.shutdown(); s.server_close()


if __name__ == '__main__':
    main()
