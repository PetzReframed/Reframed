"""Exercise three independent babies through the hosted house controls."""
from datetime import datetime, timedelta, timezone
import re

from tests.babyz.baby_fixture import TWIN_CODE, baby_name
from tests.shared import browser_launch_guard  # noqa: F401
from playwright.sync_api import expect


DIALOG_OPENERS = {
    "options": ("settings", "#house-options-button", "#house-options", None),
    "cleanup": ("settings", "#house-cleanup-button", "#house-cleanup", None),
    "adopt": ("babies-menu", "#house-adopt-open", "#house-adopt", None),
    "babies": ("babies-menu", "#house-manage-babies-open", "#house-babies", "household"),
    "playmates": ("babies-menu", "#house-manage-babies-open", "#house-babies", "playmates"),
    "grandma": ("babies-menu", "#house-manage-babies-open", "#house-babies", "grandma"),
    "code": ("babies-menu", "#house-adopt-open", "#house-adopt", "code"),
    "speech": ("tools-menu", "#house-speech-open", "#house-speech", None),
    "help": ("help-menu", "#house-help-open", "#house-help", None),
    "welcome": ("help-menu", "#house-welcome-open", "#babyz-welcome-dialog", None),
}


def wait_house_ready(page):
    """Wait until the lazy house payload has mounted, run its modules and fired babyz-house-ready."""
    expect(page.locator("#babyz-start-host")).to_have_count(0, timeout=60000)
    expect(page.locator("html")).to_have_attribute("data-babyz-house-ready", "true", timeout=60000)


def start_babyz(page, *, touch=False, dismiss_first_start=True):
    """Verify the Petz/Oddballz-style start screen and launch Babyz Reframed."""
    host = page.locator("#babyz-start-host")
    expect(host).to_be_visible()
    expect(page.locator("section.house-room")).to_have_count(0)
    run = host.get_by_role("button", name="Run")
    expect(run).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    if touch:
        run.tap()
    else:
        run.click()
    wait_house_ready(page)
    house = page.locator("#babyz-house")
    expect(house).to_have_attribute("data-welcome", re.compile(r"^(open|skipped)$"), timeout=15000)
    if house.get_attribute("data-welcome") == "open":
        welcome = page.locator("#babyz-welcome-dialog")
        expect(welcome).to_be_visible()
        play = page.locator("#babyz-welcome-play")
        expect(play).to_be_visible()
        if touch:
            play.tap()
        else:
            play.click()
        expect(welcome).to_be_hidden()
        expect(house).to_have_attribute("data-welcome", "closed")
    if dismiss_first_start:
        first_start = page.locator("#house-first-start")
        if first_start.is_visible():
            explore = page.locator("#house-first-start-explore")
            if touch:
                explore.tap()
            else:
                explore.click()
            expect(first_start).to_be_hidden()


def open_menu(page, name):
    if name in DIALOG_OPENERS:
        menu, button, dialog_id, tab = DIALOG_OPENERS[name]
        dialog = page.locator(dialog_id)
        if not dialog.is_visible():
            open_menu(page, menu)
            page.locator(button).click()
        expect(dialog).to_be_visible()
        if tab in ("household", "playmates", "grandma"):
            dialog.locator(f'[data-manager-tab="{tab}"]').click()
            expect(dialog.locator(f'[data-manager-panel="{tab}"]')).to_be_visible()
        elif tab == "code":
            adv = dialog.locator("#babyz-creator-advanced-toggle")
            if not adv.is_checked():
                adv.check()
            dialog.locator('[data-creator-tab="advanced"]').click()
            expect(dialog.locator("#babyz-code")).to_be_visible()
        return
    panel = page.locator(f"#house-{name}")
    if not panel.is_visible():
        page.locator(f'button[popovertarget="house-{name}"]').click()
    expect(panel).to_be_visible()
    assert panel.evaluate("""menu => {
      const box = menu.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth + 1 && box.top >= 0 && box.bottom <= innerHeight + 1
        && menu.scrollWidth <= menu.clientWidth + 1;
    }"""), name


def create_starter_baby(page, role, *, appearance="", touch=False):
    name = baby_name(role)
    first_start = page.locator("#house-first-start")
    if first_start.is_visible():
        create_btn = page.locator("#house-first-start-create")
        if touch:
            create_btn.tap()
        else:
            create_btn.click()
        expect(first_start).to_be_hidden()
        expect(page.locator("#house-adopt")).to_be_visible()
    else:
        open_menu(page, "adopt")
    page.locator('[data-creator-tab="basics"]').click()
    page.locator("#house-adopt-name").fill(name)
    page.locator("#house-adopt-appearance").select_option(appearance)
    submit = page.locator("#house-adopt button[type=submit]")
    if touch:
        submit.tap()
    else:
        submit.click()
    expect(page.locator("#babyz-certificate")).to_be_visible()
    confirm = page.locator("#adoption-confirm")
    with page.expect_navigation(timeout=60000):
        if touch:
            confirm.tap()
        else:
            confirm.click()
    wait_house_ready(page)
    expect(page.locator("#babyz-stock-name")).to_have_value(name)
    return name


def apply_guests(page, names, playing, room="Playroom"):
    open_menu(page, "playmates")
    form = page.locator("#babyz-playmates")
    expect(form.locator("input[type=checkbox]")).to_have_count(2)
    for name in names:
        option = form.get_by_label(name, exact=True)
        assert option.is_checked() != playing, name
        option.set_checked(playing)
    with page.expect_navigation(timeout=60000):
        form.locator("button[type=submit]").click()
    wait_house_ready(page)
    expect(page.locator("#house-room")).to_have_text(room)


def see_group(page, names, room="Playroom"):
    scene = page.locator(f'.scene[data-room="{room}"]')
    scene.evaluate('room => room.scrollIntoView({block: "center"})')
    expect(scene.locator("use[data-house-baby]")).to_have_count(1 + len(names))
    labels = scene.locator("svg[data-playmate]").evaluate_all('views => views.map(v => v.getAttribute("aria-label"))')
    assert sorted(labels) == sorted(names), labels
    # Wait for the returning baby to enter the room. A hidden definition can still have a
    # valid href, so require painted paths and the physical centre of each baby.
    page.wait_for_function("""([room, count]) => {
      const scene = document.querySelector('.scene[data-room="' + room + '"]');
      const box = scene.getBoundingClientRect(), centres = [];
      for (const prefix of ["", "playmate1-", "playmate2-"].slice(0, count)) {
        const pose = scene.querySelector('use[data-house-baby="' + prefix + '"]');
        const id = pose.getAttribute("href")?.slice(1);
        if (!id || (prefix ? !id.startsWith(prefix) : id.startsWith("playmate"))) return false;
        const frame = document.getElementById(id), rect = pose.getBoundingClientRect();
        if (!frame?.querySelector("path[d]") || !rect.width || !rect.height) return false;
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        if (x < box.left || x > box.right || y < box.top || y > box.bottom) return false;
        if (centres.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 20)) return false;
        centres.push([x, y]);
      }
      return true;
    }""", arg=[room, 1 + len(names)], timeout=15000)
    return scene


def lift(page, scene, prefix):
    pose = scene.locator(f'use[data-house-baby="{prefix}"]')
    # Aim at a real ball in the pickup square and clear of both other babies. The
    # paused page clock keeps the pose still between choosing the point and pressing.
    for _ in range(30):
        point = pose.evaluate("""pose => {
          if (pose.getAttribute("display") === "none") return null;
          const scene = pose.closest(".scene");
          const data = document.getElementById(pose.getAttribute("href").slice(1)).dataset;
          if (!data.grabCenter || !data.hitBalls) return null;
          const [gx, gy] = data.grabCenter.split(",").map(Number);
          const other = [...scene.querySelectorAll("use[data-house-baby]")].filter(p => p !== pose)
            .map(p => p.getBoundingClientRect());
          const matrix = pose.getScreenCTM(), offsets = [-2, 0, 2];
          // A press rounded to whole pixels can land on a nearby toy or
          // on the edge of the baby in front.
          function clear(x, y) {
            const hit = document.elementFromPoint(x, y);
            return hit?.closest(".scene") === scene &&
              !hit.closest("input,button,.movable-toy,.diaper-genie,#babyz-chest,#house-controls");
          }
          for (const [, x, y, radius] of JSON.parse(data.hitBalls).sort((a, b) => b[3] - a[3])) {
            if (radius < 4 || Math.abs(gx - x) > 70 || Math.abs(gy - y) > 70) continue;
            const p = new DOMPoint(x, y).matrixTransform(matrix);
            const px = Math.round(p.x), py = Math.round(p.y);
            if (other.some(r => r.left - 2 <= px && px <= r.right + 2 && r.top - 2 <= py && py <= r.bottom + 2)) continue;
            if (offsets.every(dx => offsets.every(dy => clear(px + dx, py + dy)))) return [px, py];
          }
          return null;
        }""")
        if point:
            break
        page.clock.run_for(120)
    assert point, (prefix, pose.get_attribute("href"), pose.get_attribute("transform"))
    held = scene.locator('use[data-house-baby][data-held="true"]')
    page.mouse.move(*point)
    button = "right" if prefix == "playmate1-" else "left"
    page.mouse.down(button=button)
    try:
        expect(held).to_have_count(1)
        expect(held).to_have_attribute("data-house-baby", prefix)
        before = pose.get_attribute("transform")
        page.mouse.move(point[0] + 15, point[1] + 35)
        expect(pose).not_to_have_attribute("transform", before)
        page.clock.run_for(90)
        expect(held).to_have_count(1)
        expect(held).to_have_attribute("data-house-baby", prefix)
        frame = pose.get_attribute("href")[1:]
        assert frame.startswith(prefix) if prefix else not frame.startswith("playmate"), frame
        assert page.locator(f'[id="{frame}"] path[d]').count(), frame
    finally:
        page.mouse.up(button=button)
    expect(held).to_have_count(0)


def check_playmates(browser, house, *, visit, name_baby, seat_in_kitchen):
    """Adopt twins alongside a stock baby in an isolated profile, visit and return to solo play."""
    page = browser.new_page(viewport={"width": 1280, "height": 1080})
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.clock.install()
        page.goto(house, timeout=60000)
        start_babyz(page, dismiss_first_start=False)
        expect(page.locator("#house-first-start")).to_be_visible()
        expect(page.locator("#house-room")).to_have_text("Playroom")
        first = create_starter_baby(page, "playroom")
        active, twin = baby_name("leader"), baby_name("sibling")
        open_menu(page, "code")
        page.locator("#babyz-code").fill(TWIN_CODE)
        page.locator("#babyz-code-load").click()
        page.locator('[data-creator-tab="basics"]').click()
        page.locator("#house-adopt-name").fill(active)
        page.locator("#babyz-code-twin").fill(twin)
        page.locator("#house-adopt button[type=submit]").click()
        expect(page.locator("#adoption-names")).to_have_text(active + " and " + twin)
        with page.expect_navigation(timeout=60000):
            page.locator("#adoption-confirm").click()
        wait_house_ready(page)
        expect(page.locator("#babyz-stock-name")).to_have_value(active)
        guests = (first, twin)
        pair = page.locator('.scene[data-room="Playroom"]')
        expect(pair.locator("use[data-house-baby]")).to_have_count(2)
        expect(pair.locator("svg[data-playmate]")).to_have_attribute("aria-label", twin)
        expect(pair.locator("use[data-playmate]")).to_be_visible()
        expect(page.locator("#second-chair")).not_to_have_attribute("display", "none")
        # The house joins the playmates on the document event. Read their private groups
        # when the mounted house is ready, before either entry clock can advance.
        page.add_init_script("""document.addEventListener("babyz-bind-playmate", ({detail}) => {
            window.guestDocument = detail.doc;
        }, {once: true});
        document.addEventListener("babyz-house-ready", () => {
            window.guestEntries = [1, 2].map(index => {
                const selector = '.scene[data-room="Playroom"] use[data-playmate="playmate' + index + '-"]';
                const href = document.querySelector(selector)?.getAttribute("href");
                const frame = href && document.getElementById(href.slice(1));
                return frame && [href, frame.dataset.states, !!frame.dataset.liveFrame, !!frame.dataset.pickupSequence];
            });
        }, {once: true})""")
        apply_guests(page, (first,), True)
        entries = page.evaluate("window.guestEntries")
        assert entries == [["#playmate1-idle-2-0", "2,2", True, True],
                           ["#playmate2-idle-4-0", "4,4", True, True]], entries
        scene = see_group(page, guests)
        now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
        page.clock.pause_at(now + timedelta(seconds=1))
        for prefix in ("", "playmate1-", "playmate2-"):
            lift(page, scene, prefix)
        page.clock.resume()
        # Rename one live playmate. Returning to the same group must not reopen the house.
        open_menu(page, "babies")
        page.locator("#babyz-stock-list").select_option(label=twin)
        renamed = baby_name("renamed")
        field = page.locator("#babyz-stock-new-name")
        expect(field).to_have_value(twin)
        field.fill(renamed)
        page.locator("#babyz-stock-rename button").click()
        expect(page.locator("#babyz-stock-list option:checked")).to_have_text(renamed)
        expect(page.locator("#babyz-stock-name")).to_have_value(active)
        expect(page.locator("#babyz-playmates").get_by_label(renamed, exact=True)).to_be_checked()
        page.keyboard.press("Escape")
        twin = renamed
        guests = (first, twin)
        see_group(page, guests)
        open_menu(page, "help")
        learning = page.locator("#babyz-progress summary")
        expect(learning).to_have_count(3)
        assert sorted(learning.all_text_contents()) == sorted(f"What can {name} do?" for name in (active, *guests))
        for index in range(3):
            learning.nth(index).click()
        # Exercise the same per-baby event that carries a passing request. Keep the
        # reads and the clear together so a live decision cannot change between them.
        assert page.evaluate("""() => {
            const target = window.guestDocument;
            const name = target.getElementById("babyz-storage").dataset.adoptionName;
            const cards = [...document.querySelectorAll("#babyz-progress details[open]")];
            const send = concept => target.dispatchEvent(new CustomEvent("babyz-request", {detail: {concept}}));
            const texts = () => cards.map(card => card.innerText);
            send(-1);
            const before = texts();
            send(31);
            const asked = texts();
            send(-1);
            const after = texts();
            const changed = cards.filter((card, i) => asked[i] !== before[i]);
            return cards.length === 3 && changed.length === 1 &&
                changed[0].querySelector("summary").textContent === "What can " + name + " do?" &&
                asked[cards.indexOf(changed[0])].includes("pick them up") && before.every((text, i) => text === after[i]);
        }""")
        page.keyboard.press("Escape")
        audience = page.locator("#babyz-say-to")
        open_menu(page, "speech")
        expect(audience).to_be_visible()
        expect(audience.locator("option")).to_have_count(4)
        hints = page.locator("#babyz-say-progress")
        page.locator("#babyz-say-word").select_option(label="ball")
        for name in (active, *guests):
            expect(hints).to_contain_text(name + " —")
        audience.select_option(label=twin)
        expect(hints).to_contain_text(twin + " —")
        for name in (active, first):
            expect(hints).not_to_contain_text(name + " —")
        page.keyboard.press("Escape")
        # The pictured house sends the whole group to the next room.
        visit(page, "Nursery")
        see_group(page, guests, "Nursery")
        expect(scene.locator('use[data-playmate][display="none"]')).to_have_count(2)
        for room in ("Attic", "Back Yard", "Family Room", "Clothes Closet", "Kitchen", "Playroom"):
            visit(page, room)
            visited = see_group(page, guests, room)
            if room == "Kitchen":
                expect(visited.locator("#second-chair")).to_be_visible()
                expect(visited.locator("#second-chair [data-second-chair-frame]")).to_have_count(12)
        expect(audience.locator("option:checked")).to_have_text(twin)

        # Reopen the house without the temporary state a previous tab could pass on.
        page.evaluate("sessionStorage.clear()")
        page.reload(timeout=60000)
        start_babyz(page)
        expect(page.locator("#babyz-stock-name")).to_have_value(active)
        see_group(page, guests)
        apply_guests(page, guests, False)
        open_menu(page, "speech")
        expect(audience).to_be_hidden()
        expect(page.locator("#babyz-say-one")).to_be_visible()
        # All three still live here, even with the playmates unchecked.
        expect(page.locator("#second-chair")).not_to_have_attribute("display", "none")
        expect(scene.locator("use[data-house-baby]")).to_have_count(1)
        pose = page.locator("#room-entry-pose")
        expect(pose).to_be_visible()
        expect(page.locator("#babyz-stock-name")).to_have_value(active)

        # Sitting through a group change must skip the lane shift and the
        # second entrance. The room itself is rebuilt for each selection.
        page.keyboard.press("Escape")
        visit(page, "Kitchen")
        kitchen = page.locator('.scene[data-room="Kitchen"]')
        pose = seat_in_kitchen(page)
        page.clock.resume()
        for playing in (True, False):
            apply_guests(page, (first,), playing, "Kitchen")
            expect(kitchen.locator("use[data-house-baby]")).to_have_count(1 + int(playing))
            assert pose.evaluate("""pose => {
              const frame = document.getElementById(pose.getAttribute("href").slice(1));
              const [bx, by] = frame.dataset.landingBall.split(",").map(Number);
              const [x, y] = pose.closest(".scene").dataset.chairSit.split(",").map(Number);
              const {e, f} = pose.transform.baseVal.getItem(0).matrix;
              return frame.id.startsWith("chair-") && e + bx === x && f + by === y;
            }"""), (pose.get_attribute("href"), pose.get_attribute("transform"))
        visit(page, "Playroom")
        # Leave room for the pickup and the first part of the flight before the
        # drawing clears the left edge and the house loads a different baby.
        scene = see_group(page, ())
        page.wait_for_function("""() => {
          const pose = document.querySelector("#room-entry-pose");
          const rect = pose.getBoundingClientRect();
          return rect.width && rect.left > pose.closest(".scene").getBoundingClientRect().left;
        }""")

        # Send the baby on screen. Freeze the clock to see the hands and the
        # moving seat anchor before the house switches to the next baby in place.
        page.evaluate("window.__grandmaStayLoaded = true")
        now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
        page.clock.pause_at(now + timedelta(seconds=1))
        open_menu(page, "grandma")
        expect(page.locator("#babyz-grandma-home option:checked")).to_have_text(active)
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator("#babyz-grandma-send").click()
        expect(page.locator("#house-babies")).to_be_hidden()
        expect(scene.locator("[data-pickup-hand]")).to_have_count(2)
        anchor = """pose => {
          const frame = document.getElementById(pose.getAttribute("href").slice(1));
          const [x, y] = frame.dataset.landingBall.split(",").map(Number);
          const point = new DOMPoint(x, y).matrixTransform(pose.getCTM());
          return [point.x, point.y];
        }"""
        x, y = pose.evaluate(anchor)
        page.clock.run_for(240)
        expect(scene.locator("[data-pickup-hand]")).to_have_count(2)
        left, up = pose.evaluate(anchor)
        assert left < x and up < y, (x, y, left, up)
        page.clock.resume()
        expect(page.locator("#babyz-stock-list option")).to_have_count(2, timeout=15000)
        expect(scene.locator("[data-pickup-hand]")).to_have_count(0, timeout=15000)
        expect(page.locator("#babyz-grandma-list option:checked")).to_have_text(active)
        assert page.evaluate("window.__grandmaStayLoaded === true")
        assert not errors, errors[:5]
    finally:
        page.close()
