"""Focused read-only desktop/mobile checks for composed-pose and legacy sizing presets."""

import argparse
import json

from playwright.sync_api import expect, sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)


def check_frame_pose(page):
    field = page.locator("#tug-execution-snapshot")
    expect(page.locator("#tug-load-pickup-pose")).to_be_enabled(timeout=30000)
    field.evaluate("field => { field.closest('details').open = true; }")
    run = page.locator("#tug-execution-form button")
    trace = page.locator("#tug-execution-trace")
    error = page.locator("#error")
    result = page.locator("#tug-execution-result")
    for width in (390, 1280):
        page.set_viewport_size({"width": width, "height": 1000})
        for kind in ("pickup", "swat"):
            for mode in ("radii", "pose", "cartesian", "lifecycle", "initialize", "actor-cache"):
                page.locator(f"#tug-load-{kind}-{mode}").click()
                entered = field.input_value()
                assert len(entered) < 65536 and "\n" not in entered
                run.click()
                expect(error).to_be_hidden()
                count = {"actor-cache": 12, "initialize": 12, "lifecycle": 10, "cartesian": 7}.get(mode, 3)
                composed = {"actor-cache": 9, "initialize": 9, "lifecycle": 8, "cartesian": 6}.get(mode, 3)
                expect(result).to_contain_text(f"{count} native sized frames")
                projection = json.loads(trace.text_content())
                frames = projection["frameSizing"]["frames"]
                if mode in ("cartesian", "lifecycle", "initialize", "actor-cache"):
                    expect(result).to_contain_text(f"{count} Cartesian cache requests")
                    expect(result).to_contain_text(f"{composed} native composed poses")
                    assert [frame["slot"] for frame in frames[:7]] == [0, 0, 1, 2, 3, 0, 1]
                    assert [frame["hit"] for frame in frames[:7]] == [False, True, False, False, False, False, False]
                    assert frames[0]["points"] == frames[1]["points"] == frames[6]["points"]
                    assert frames[0]["points"][0] == ([-138, -55, -74] if kind == "pickup" else [-139, -51, -83])
                    assert len(projection["frameSizing"]["cartesian"]["composition"]) == 4
                    assert frames[0]["rect"] == frames[0]["cachedRect"]
                    if mode in ("lifecycle", "initialize", "actor-cache"):
                        assert [frame["slot"] for frame in frames[7:10]] == [2, 3, 3]
                        assert [frame["hit"] for frame in frames[7:10]] == [False, False, True]
                        native = projection["frameSizing"]["cartesian"]["lifecycle"]["base"]
                        assert native["resources"] == {"toy": {"references": 8}, "partner": {"references": 8}}
                        assert native["retained"]["4"]["records"] == ["partner"]
                        assert native["allocations"]["liveGeometry"] == 4
                        assert all(not event["observation"] for event in projection["frameSizing"]["cartesian"]["retainedEvents"])
                        if mode in ("initialize", "actor-cache"):
                            assert [frame["slot"] for frame in frames[10:]] == [0, 0]
                            assert [frame["hit"] for frame in frames[10:]] == [False, True]
                            assert frames[0]["points"] == frames[10]["points"]
                            assert all(frame["radii"][67:] == [2, 5] for frame in frames)
                            assert native["allocations"]["freedVectors"] == 4
                            if mode == "initialize":
                                assert all(frame["radiusTail"] == 32639 for frame in native["constructedFrames"])
                            stages = projection["frameSizing"]["cartesian"]["initialization"]
                            if mode == "actor-cache":
                                assert stages[0] == {"name": "setupFrameCache", "nodeKey": "base",
                                                     "capacities": [512, 512, 512, 512]}
                                cache = native["nativeFrameCache"]
                                assert cache["allocations"]["frameBytes"] == 5440
                                assert cache["allocations"]["scratchBytes"] == 954
                                assert cache["memory"][0]["fieldc"] == 1
                                assert cache["memory"][0]["allocationFlags"] == 0x2002
                                assert cache["memory"][0]["handleMatchesScratch"]
                                assert cache["memory"][0]["lockedPointerMatchesScratch"]
                                assert all(frame["radiusLast"] == 32639 for frame in cache["frames"])
                                assert cache["scratch"][0]["sizeChangeCapacity"] == 67
                                assert cache["scratch"][0]["sizeChangeCount"] == 0
                                stages = stages[1:]
                            assert [stage["name"] for stage in stages] == ["initializeAddedBallz", "initializeAddedBallz", "loadTextures"]
                else:
                    assert frames[0] == frames[1]
                    assert [frame["radii"][67:] for frame in frames] == [[29, 34], [29, 34], [33, 39]]
                if mode == "pose":
                    expect(result).to_contain_text("3 native composed poses")
                    assert [frame["tilt"] for frame in frames] == [4, 4, 4]
                    assert frames[0]["points"][0] == ([-139, -56, -74] if kind == "pickup" else [-139, -52, -83])
                    assert frames[0]["trailingBytes"][67:] == [frames[0]["trailingBytes"][0]] * 2
                    assert "pose cache" in projection["boundary"]
                assert projection["playback"]["evaluations"][-1]["result"]["outstandingLocks"] == 0
                assert field.input_value() == entered
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), width
                if mode in ("pose", "cartesian", "lifecycle", "initialize", "actor-cache"):
                    malformed = json.loads(entered)
                    if mode == "actor-cache":
                        malformed["runtimeInputs"]["cartesianPose"]["base"]["scratchAllocationFill"] = 256
                        expected_error = "fill byte"
                    elif mode == "initialize":
                        malformed["runtimeInputs"]["cartesianPose"]["base"]["frameAllocationFill"] = 256
                        expected_error = "fill byte"
                    elif mode in ("cartesian", "lifecycle"):
                        malformed["runtimeInputs"]["cartesianPose"]["base"]["states"]["base"].pop()
                        expected_error = "77 unsigned"
                    else:
                        malformed["runtimeInputs"]["frameSizing"]["base"]["state"]["field1c"] = "1"
                        expected_error = "requires first extension"
                    field.fill(json.dumps(malformed, separators=(",", ":")))
                    run.click()
                    expect(error).to_contain_text(expected_error)
                    expect(trace).to_have_text("")
                    page.locator(f"#tug-load-{kind}-{mode}").click()
                    expect(error).to_be_hidden()
                    run.click()
                    expect(result).to_contain_text(f"{composed} native composed poses")
            page.locator(f"#tug-load-{kind}-live-cartesian").click()
            entered = field.input_value()
            assert len(entered) < 65536 and "\n" not in entered
            run.click()
            expect(error).to_be_hidden()
            expect(result).to_contain_text("5 Cartesian cache requests")
            expect(result).to_contain_text("3 native composed poses")
            projection = json.loads(trace.text_content())
            frames = projection["frameSizing"]["frames"]
            assert len(frames) == 5
            assert [frame["slot"] for frame in frames] == [0, 1, 1, 2, 2]
            assert [frame["hit"] for frame in frames] == [False, False, True, False, True]
            assert all(frame["frame"] == 8 and frame["count"] == 69 for frame in frames)
            expected = (
                ([-168, -100, 180, 83], [-161, 143, 304], [-168, -102, 180, 84], [-161, 149, 310])
                if kind == "pickup" else
                ([-169, -89, 169, 100], [-154, 145, 299], [-170, -86, 171, 103], [-154, 154, 308])
            )
            assert frames[0]["rect"] == expected[0] and frames[0]["depth"] == expected[1]
            assert all(frame["rect"] == expected[2] and frame["depth"] == expected[3] for frame in frames[1:])
            assert [row["executionState"] for row in projection["frameSizing"]["cartesian"]["evaluations"]] == [
                "current", "next", "next", "next", "current"]
            final = projection["playback"]["evaluations"][-1]
            assert final["result"]["outstandingLocks"] == 0
            actor = final["actorFields"]
            for fields in (("field3188", "field318c", "field3190", "field3194"),
                           ("field32bc", "field32c0", "field32c4", "field32c8")):
                assert [actor[name] for name in fields] == expected[2]
            for fields in (("field3198", "field319c", "field31a0"), ("field32cc", "field32d0", "field32d4")):
                assert [actor[name] for name in fields] == expected[3]
            assert actor["field3100"] == actor["field3234"] == 1
            assert actor["flag2d48"] == actor["flag2d49"] == 1
            assert actor["field3168"] == {"retainedToken": 1}
            assert actor["field329c"] == {"retainedToken": 6}
            assert field.input_value() == entered
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), width
            malformed = json.loads(entered)
            del malformed["sprites"]["actor"]["execution"]["field30b8"]
            field.fill(json.dumps(malformed, separators=(",", ":")))
            run.click()
            expect(error).to_contain_text("Native Cartesian pose cache requires field30b8.")
            expect(trace).to_have_text("")
            page.locator(f"#tug-load-{kind}-live-cartesian").click()
            run.click()
            expect(error).to_be_hidden()
            expect(result).to_contain_text("5 Cartesian cache requests")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page()
        errors, writes = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: writes.append(request.url) if request.method not in ("GET", "HEAD") else None)
        page.goto(args.url.rstrip("/") + "/scripts")
        storage = "() => [Object.entries(localStorage), Object.entries(sessionStorage)]"
        before = page.evaluate(storage)
        check_frame_pose(page)
        assert page.evaluate(storage) == before
        assert not errors, errors
        assert not writes, writes
        browser.close()
    print("PASS: cat/dog native actor cache allocation, initialization/rebuild, retained ownership, buffers/invalidation, Cartesian composition, legacy poses/sizing and read-only desktop/mobile UI.")


if __name__ == "__main__":
    main()
