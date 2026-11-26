"""Saved traits, associations and native attitude projections from read-only pet snapshots.

The snapshots are the male dog and the male cat after each has lived with the female of its species
(tests/petz/native-lived-in-pet-fixture.js, built through tests/petz/built_pets.py): the game's own updates give
them an event history and learned associations (goal and sprite keys), which a newly adopted pet has not yet."""

import json
from struct import unpack_from

from playwright.sync_api import expect, sync_playwright

from tests.petz.built_pets import build_pets, test_pets_dir

ROOT = "http://127.0.0.1:8000"
# The lived-in dog and cat, built once under the test pets' folder and taken again on later runs: {file name: Path}.
PETS = {row['file'].name: row['file'] for row in build_pets(test_pets_dir() / 'lived-in', {'role': 'maleDog', 'lived': True},
                                                           {'role': 'maleCat', 'lived': True}, reuse=True)}
# The original's class names of some goals (Goal constructors): an independent check of the page's label table, which
# names the learned goal keys below.
KNOWN_GOAL_LABELS = {
    20000: "No specific goal", 20074: "GoalPropUsed", 20016: "GoalChewOnSprite",
    20004: "GoalAffectionToCursor", 20025: "GoalEat", 20034: "GoalGravityGame",
    20031: "GoalGiveGiftSolo", 20085: "GoalSharpenClawsOnSprite", 20106: "GoalWatchClouds",
    20035: "GoalGreetPet", 20030: "GoalFollowSprite", 20039: "GoalGroom",
    20013: "GoalCatNap", 20006: "GoalBeOnLedge",
}


def reseal(data: bytearray) -> bytes:
    payload_end = data.index(b"PFMAGICPETZIII\0")
    data[798:800] = (sum(data[816:payload_end]) & 65535).to_bytes(2, "little")
    data[796:798] = b"\0\0"
    data[796:798] = (sum(data[:816]) & 65535).to_bytes(2, "little")
    return bytes(data)


def matrix_reference(data: bytes, start: int, end: int) -> dict:
    position = start

    def number(fmt: str, size: int) -> int:
        nonlocal position
        value = unpack_from(fmt, data, position)[0]
        position += size
        assert position <= end
        return value

    def vector() -> list[int]:
        count = number("<i", 4)
        assert 0 <= count <= (end - position) // 4
        return [number("<i", 4) for _ in range(count)]

    def guid() -> str:
        nonlocal position
        result = data[position:position + 16].hex()
        position += 16
        assert position <= end
        return result

    sprites = []
    for _ in range(number("<i", 4)):
        offset = position
        sprites.append({"offset": offset, "indices": vector(), "guidHex": guid(), "id": number("<h", 2)})
    goals = []
    for _ in range(number("<i", 4)):
        offset = position
        goals.append({"offset": offset, "indices": vector(), "id": number("<h", 2)})
    values, timestamps = vector(), vector()
    affinities = []
    for _ in range(number("<i", 4)):
        offset = position
        affinities.append({"offset": offset, "guidHex": guid(), "field10": number("<i", 4),
                           "field14": number("<i", 4), "field18": number("<i", 4),
                           "field1c": number("<i", 4), "flag20": number("<B", 1)})
    assert position == end
    return {"offset": start, "endOffset": end, "spriteKeys": sprites, "goalKeys": goals,
            "values": values, "timestamps": timestamps, "affinities": affinities}


def association_reference(matrix: dict, code: int, target: dict | None) -> dict:
    goal = next((key for key in matrix["goalKeys"] if key["id"] == code), None)
    missing = {"value": 0, "timestamp": 0, "indices": []}
    if goal is None:
        return missing
    if target is not None:
        sprite = next((key for key in matrix["spriteKeys"]
                       if key["id"] == target["id"] and key["guidHex"] == target["guidHex"]), None)
        if sprite is not None:
            for index in sprite["indices"]:
                if index in goal["indices"]:
                    return {"value": matrix["values"][index], "timestamp": 0, "indices": [index]}
        return missing
    links = goal["indices"]
    assert links, "Native empty goal key would divide by zero"
    total = (sum(matrix["values"][index] for index in links) + 2**31) % 2**32 - 2**31
    value = (abs(total) // len(links)) * (-1 if total < 0 else 1)
    return {"value": value, "timestamp": max([0, *(matrix["timestamps"][index] for index in links)]),
            "indices": links}


def attitude_reference(association: dict) -> dict:
    total = (50 + association["value"] + 2**31) % 2**32 - 2**31
    return {"value": min(100, max(0, total)), "similarity": 50, "signedSum": total, "association": association}


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context(viewport={"width": 1280, "height": 1000})
    context.add_init_script("""
        localStorage.setItem('petz-online.prototype.v1', 'prototype sentinel');
        localStorage.setItem('petz-online.original-copy.v1', 'original sentinel');
    """)
    page = context.new_page()
    requests, errors = [], []
    page.on("request", lambda request: requests.append(request))
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"{ROOT}/pets")
    expect(page.locator("#pet-behavior-mode")).not_to_be_checked()
    expect(page.locator("#association-attitude-mode")).not_to_be_checked()
    expect(page.locator("#association-goal-codes option")).to_have_count(110)
    expect(page.locator("#association-backyard-mode")).not_to_be_checked()
    expect(page.locator("#association-backyard-mode")).to_be_disabled()
    expect(page.locator("#association-registry-mode")).not_to_be_checked()
    expect(page.locator("#association-registry-index")).to_be_disabled()
    expect(page.locator("#association-registry-index option")).to_have_count(108)
    labels = {int(option.get_attribute("value")): option.text_content() for option in page.locator("#association-goal-codes option").all()}
    assert all(labels[code] == label for code, label in KNOWN_GOAL_LABELS.items()), labels
    for name, path in PETS.items():
        data = path.read_bytes()
        page.locator("#pet-file").set_input_files({"name": name, "mimeType": "application/octet-stream", "buffer": data})
        expect(page.locator("#status")).to_contain_text("pet payload has not been inspected")
        page.locator("#pet-behavior-mode").check()
        expect(page.locator("#status")).to_contain_text("22 delimiter-framed saved behavior records read")
        expect(page.locator("#error")).to_be_hidden()
        expect(page.locator("#pet-behavior-values dt")).to_have_count(22)
        rows = json.loads(page.locator("#pet-behavior-raw").text_content())
        family = data.index(b"PfMaGiCpEtZIII\0")
        marker = data.rfind(b"p.f.magicpetzIII\0", 0, family)
        sprite_count = unpack_from("<i", data, marker + 17)[0]
        count_offset = marker + 21 + 23 * sprite_count
        assert sprite_count == 41 and unpack_from("<i", data, count_offset)[0] == 22
        for index, row in enumerate(rows):
            offset = count_offset + 4 + 23 * index
            base, field08, flag12, field0c, flag10, flag11, modifier, period = unpack_from("<iiBiBBii", data, offset)
            assert row["index"] == index and row["offset"] == offset
            assert [row[key] for key in ("base", "field08", "flag12", "field0c", "flag10", "flag11", "modifier", "period")] == [
                base, field08, flag12, field0c, flag10, flag11, modifier, period]
            assert row["rawHex"] == data[offset:offset + 23].hex()
            assert "stamp" not in row
        page.locator("#pet-association-mode").check()
        expect(page.locator("#status")).to_contain_text("Saved traits and association matrix read")
        matrix = matrix_reference(data, count_offset + 4 + 22 * 23, family)
        assert json.loads(page.locator("#pet-association-raw").text_content()) == matrix
        for key in matrix["goalKeys"]:
            expect(page.locator("#pet-fields")).to_contain_text(f"{key['id']}: {labels[key['id']]}")
        codes = [key["id"] for key in matrix["goalKeys"]] + [32767]
        queries = [[code, target] for code in codes for target in [None, *matrix["spriteKeys"]]]
        actual = page.evaluate("""async ({matrix, queries}) => {
            const {lookupGoalAssociation} = await import('/petz/goal-selection.js');
            return queries.map(([code,target]) => lookupGoalAssociation(matrix,code,target));
        }""", {"matrix": matrix, "queries": queries})
        expected = [association_reference(matrix, code, target) for code, target in queries]
        assert actual == expected
        attitudes = page.evaluate("""async ({matrix, queries}) => {
            const {projectGoalAttitude} = await import('/petz/goal-selection.js');
            return queries.map(([code,target]) => projectGoalAttitude(matrix,code,target));
        }""", {"matrix": matrix, "queries": queries})
        assert attitudes == [attitude_reference(association) for association in expected]
        page.locator("#association-form button").click()
        average = association_reference(matrix, 20000, None)
        expect(page.locator("#association-result")).to_contain_text(
            f"Stored association {average['value']}; returned timestamp {average['timestamp']}")
        expect(page.locator("#association-result")).to_contain_text("Goal 20000: No specific goal.")
        page.locator("#association-target").select_option("0")
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        page.locator("#association-form button").click()
        targeted = association_reference(matrix, 20000, matrix["spriteKeys"][0])
        expect(page.locator("#association-result")).to_contain_text(
            f"Stored association {targeted['value']}; returned timestamp 0")
        expect(page.locator("#association-result")).not_to_contain_text("Projected native personality attitude")
        page.locator("#association-attitude-mode").check()
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        page.locator("#association-form button").click()
        expect(page.locator("#association-result")).to_contain_text(
            f"Projected native personality attitude {attitude_reference(targeted)['value']}; similarity 50;")
        page.locator("#association-target").select_option("-1")
        page.locator("#association-form button").click()
        expect(page.locator("#association-result")).to_contain_text(
            f"Projected native personality attitude {attitude_reference(average)['value']}; similarity 50;")
        expect(page.locator("#association-result")).to_contain_text(f"returned timestamp {average['timestamp']}")
        page.locator("#association-goal-code").fill("32767")
        page.locator("#association-form button").click()
        expect(page.locator("#association-result")).to_contain_text("Projected native personality attitude 50;")
        expect(page.locator("#association-result")).to_contain_text("Goal 32767: Unmapped native key.")
        page.locator("#association-goal-code").fill("40000")
        page.locator("#association-registry-mode").check()
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        expect(page.locator("#association-goal-code")).to_be_disabled()
        expect(page.locator("#association-registry-index")).to_be_enabled()
        for registry_index, code in [(-1, 20000), (0, 20001), (43, 20045), (72, 20074), (83, 20085), (106, 20108)]:
            page.locator("#association-registry-index").select_option(str(registry_index))
            page.locator("#association-form button").click()
            expected_attitude = attitude_reference(association_reference(matrix, code, None))
            expect(page.locator("#association-result")).to_contain_text(f"Default registry index {registry_index}. Goal {code}:")
            expect(page.locator("#association-result")).to_contain_text(
                f"Projected native personality attitude {expected_attitude['value']}; similarity 50;")
            expect(page.locator("#error")).to_be_hidden()
        page.locator("#association-registry-index").select_option("72")
        page.locator("#association-target").select_option("0")
        page.locator("#association-form button").click()
        expected_attitude = attitude_reference(association_reference(matrix, 20074, matrix["spriteKeys"][0]))
        expect(page.locator("#association-result")).to_contain_text(
            f"Projected native personality attitude {expected_attitude['value']}; similarity 50;")
        expect(page.locator("#association-result")).to_contain_text("returned timestamp 0;")
        page.evaluate("""() => {
            const index = document.getElementById('association-registry-index');
            index.value = '';
            index.dispatchEvent(new Event('input', {bubbles:true}));
        }""")
        page.locator("#association-form button").click()
        expect(page.locator("#error")).to_contain_text("Choose an index")
        expect(page.locator("#association-result")).to_have_text("Association lookup failed.")
        page.locator("#association-registry-index").select_option("83")
        page.locator("#association-form button").click()
        page.locator("#association-backyard-mode").check()
        expect(page.locator("#association-registry-index")).to_have_value("83")
        expect(page.locator("#association-registry-index option")).to_have_count(109)
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        page.locator("#association-registry-index").select_option("107")
        page.locator("#association-form button").click()
        expect(page.locator("#association-result")).to_contain_text(
            "Default + Back Yard registry index 107. Goal 20113: GoalDistantDogBarking.")
        expect(page.locator("#association-result")).to_contain_text("Projected native personality attitude 50;")
        page.set_viewport_size({"width": 390, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Default registry controls overflow mobile width"
        page.set_viewport_size({"width": 1280, "height": 1000})
        page.locator("#association-backyard-mode").uncheck()
        expect(page.locator("#association-registry-index")).to_have_value("")
        expect(page.locator("#association-registry-index option")).to_have_count(108)
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        page.locator("#association-form button").click()
        expect(page.locator("#error")).to_contain_text("Choose an index")
        expect(page.locator("#association-result")).to_have_text("Association lookup failed.")
        page.locator("#association-registry-index").select_option("-1")
        page.locator("#association-form button").click()
        expect(page.locator("#error")).to_be_hidden()
        page.locator("#association-registry-mode").uncheck()
        expect(page.locator("#association-backyard-mode")).to_be_disabled()
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        expect(page.locator("#association-goal-code")).to_be_enabled()
        expect(page.locator("#association-goal-code")).to_have_value("40000")
        expect(page.locator("#association-registry-index")).to_be_disabled()
        page.locator("#association-target").select_option("-1")
        page.locator("#association-form button").click()
        expect(page.locator("#error")).to_contain_text("signed 16-bit goal key code")
        expect(page.locator("#association-result")).to_have_text("Association lookup failed.")
        page.locator("#association-goal-code").fill("20000")
        page.locator("#association-form button").click()
        expect(page.locator("#error")).to_be_hidden()
        changed_traits = bytearray(data)
        for index in range(22):
            offset = count_offset + 4 + 23 * index
            changed_traits[offset:offset + 4] = (-1 if index % 2 else 2147483647).to_bytes(4, "little", signed=True)
            changed_traits[offset + 15:offset + 19] = (2147483647).to_bytes(4, "little", signed=True)
            changed_traits[offset + 19:offset + 23] = (-7).to_bytes(4, "little", signed=True)
        page.locator("#pet-file").set_input_files({"name": name, "mimeType": "application/octet-stream", "buffer": reseal(changed_traits)})
        expect(page.locator("#status")).to_contain_text("Saved traits and association matrix read")
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        page.locator("#association-form button").click()
        expect(page.locator("#association-result")).to_contain_text(
            f"Projected native personality attitude {attitude_reference(average)['value']}; similarity 50;")
        expect(page.locator("#error")).to_be_hidden()
        page.set_viewport_size({"width": 390, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Visible trait report overflows mobile width"
        page.set_viewport_size({"width": 1280, "height": 1000})
        page.locator("#association-attitude-mode").uncheck()
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        page.locator("#association-form button").click()
        expect(page.locator("#association-result")).not_to_contain_text("Projected native personality attitude")
        page.locator("#pet-association-mode").uncheck()
        expect(page.locator("#pet-association-details")).to_be_hidden()
        expect(page.locator("#pet-association-raw")).to_have_text("")
        bad_matrix = bytearray(data)
        bad_matrix[matrix["offset"]:matrix["offset"] + 4] = b"\xff" * 4
        page.locator("#pet-file").set_input_files({"name": name, "mimeType": "application/octet-stream", "buffer": reseal(bad_matrix)})
        expect(page.locator("#status")).to_contain_text("22 delimiter-framed saved behavior records read")
        page.locator("#pet-association-mode").check()
        expect(page.locator("#status")).to_have_text("Save inspection failed.")
        expect(page.locator("#error")).to_contain_text("Invalid saved association count")
        expect(page.locator("#pet-association-details")).to_be_hidden()
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
        page.locator("#pet-association-mode").uncheck()
        expect(page.locator("#status")).to_contain_text("22 delimiter-framed saved behavior records read")

        damaged = bytearray(data)
        damaged[marker] ^= 1
        page.locator("#pet-file").set_input_files({"name": name, "mimeType": "application/octet-stream", "buffer": reseal(damaged)})
        expect(page.locator("#status")).to_have_text("Save inspection failed.")
        expect(page.locator("#error")).to_contain_text("Missing behavior descriptor")
        expect(page.locator("#pet-behavior-details")).to_be_hidden()
        expect(page.locator("#pet-behavior-raw")).to_have_text("")
        page.locator("#pet-behavior-mode").uncheck()
        page.locator("#pet-appearance-mode").check()
        expect(page.locator("#status")).to_contain_text("Individual LNZ read")
        expect(page.locator("#error")).to_be_hidden()
        page.locator("#pet-appearance-mode").uncheck()
        expect(page.locator("#status")).to_contain_text("pet payload has not been inspected")
        assert data == path.read_bytes(), "The pet file changed during inspection"

    for mode, reading in [("#pet-behavior-mode", "saved behavior"),
                          ("#pet-association-mode", "saved association inspection")]:
        page.locator("#pet-behavior-mode").uncheck()
        page.locator("#pet-file").set_input_files(str(next(iter(PETS.values()))))  # the dog
        expect(page.locator("#status")).to_contain_text("pet payload has not been inspected")
        page.evaluate("""() => {
            const original = Blob.prototype.arrayBuffer;
            Blob.prototype.arrayBuffer = function() {
                Blob.prototype.arrayBuffer = original;
                return new Promise((resolve, reject) => {
                    window.releasePendingPetRead = () => original.call(this).then(resolve, reject);
                });
            };
        }""")
        page.locator(mode).check()
        expect(page.locator("#status")).to_contain_text(f"Reading local file for {reading}")
        page.locator("#clear").click()
        page.evaluate("async () => { await window.releasePendingPetRead(); }")
        expect(page.locator("#status")).to_have_text("No file selected.")
        expect(page.locator("#error")).to_be_hidden()
        expect(page.locator("#pet-report")).to_be_hidden()
        expect(page.locator("#pet-association-raw")).to_have_text("")
        expect(page.locator("#association-result")).to_have_text("No association lookup run.")
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Inspector overflows mobile width"
    assert not any(request.method != "GET" for request in requests), "Inspection uploaded or wrote data"
    assert page.evaluate("localStorage.getItem('petz-online.prototype.v1')") == "prototype sentinel"
    assert page.evaluate("localStorage.getItem('petz-online.original-copy.v1')") == "original sentinel"
    assert not errors, errors
    browser.close()
    print("PASS: all 44 traits and both complete matrices match source bytes; 310 association and 310 attitude comparisons, trait-independent projection, mode isolation, failure clearing, storage, no uploads, mobile")
