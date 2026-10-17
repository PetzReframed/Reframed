"""Exercise the complete tug-filter research UI with synthetic inputs only."""

import argparse
import json

from playwright.sync_api import expect, sync_playwright


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 1000})
        errors, writes = [], []

        def record_error(error: Exception) -> None:
            errors.append(str(error))
            print(f"Page error: {error}")

        page.on("pageerror", record_error)
        page.on("request", lambda request: writes.append(request.url)
                if request.method not in ("GET", "HEAD") else None)
        page.goto(f"{args.url}/scripts")
        field = page.locator("#tug-snapshot")
        expect(field).not_to_have_value("", timeout=30000)
        page.get_by_text("Native tug-goal filter probe", exact=True).click()
        initial = field.input_value()
        assert len(initial) < 65536
        snapshot = json.loads(initial)
        storage = "() => [Object.entries(localStorage), Object.entries(sessionStorage)]"
        storage_before = page.evaluate(storage)
        button = page.locator("#tug-form button")
        result = page.locator("#tug-result")
        trace = page.locator("#tug-trace")
        error = page.locator("#error")
        expect(result).to_have_text("No tug filter probe run.")
        button.click()
        expect(result).to_contain_text("Filter 534; priority 98")
        assert json.loads(trace.inner_text())["components"]["bonus"] == 500
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Overflow at {width}px"
            bounds = field.bounding_box()
            assert bounds and bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width
        snapshot["age"] = 5
        field.fill(json.dumps(snapshot))
        expect(result).to_have_text("No tug filter probe run.")
        expect(trace).to_have_text("")
        button.click()
        expect(result).to_contain_text("Rejected: newborn")
        expect(result).to_contain_text("priority unchanged")
        snapshot.update(age=30, eventName=19, primary=None, secondary="partner", random=360)
        field.fill(json.dumps(snapshot))
        button.click()
        expect(result).to_contain_text("Rejected: nearby-pet-chance")
        expect(result).to_contain_text("direct random draw 90")
        snapshot["random"] = 356
        snapshot["observations"].update(found35=None, found29="toy")
        snapshot["sprites"]["toy"]["adjectives"][2] = 29
        field.fill(json.dumps(snapshot))
        button.click()
        expect(result).to_contain_text("Filter 85; priority 98")
        projection = json.loads(trace.inner_text())
        assert len([call for call in projection["calls"] if call["name"] == "findMatchingToy"]) == 2
        snapshot["observations"].update(actorAge=50, partnerAge=30)
        field.fill(json.dumps(snapshot))
        button.click()
        expect(result).to_contain_text("Rejected: adult-relationship-range")
        projection = json.loads(trace.inner_text())
        assert projection["primary"]["id"] == 100 and projection["priority"] is None
        assert json.loads(field.input_value())["primary"] is None
        snapshot["observations"].update(actorAge=30, reverseRelationship08=3)
        field.fill(json.dumps(snapshot))
        button.click()
        expect(result).to_contain_text("Rejected: relationship-field08-range")
        snapshot["observations"].update(reverseRelationship08=1, feelOkay="not a boolean")
        field.fill(json.dumps(snapshot))
        button.click()
        expect(error).to_contain_text("must return a boolean")
        expect(trace).to_have_text("")
        del snapshot["observations"]["feelOkay"]
        field.fill(json.dumps(snapshot))
        button.click()
        expect(error).to_contain_text("must return a boolean")
        snapshot["secondary"] = "missing"
        field.fill(json.dumps(snapshot))
        button.click()
        expect(error).to_contain_text("Unknown tug probe sprite reference")
        field.fill("{")
        button.click()
        expect(result).to_contain_text("Tug filter probe failed")
        expect(error).to_be_visible()
        field.fill(" " * 65537)
        button.click()
        expect(error).to_contain_text("65536-character")
        field.fill(initial)
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Filter 534; priority 98")
        assert field.input_value() == initial
        native = json.loads(initial)
        native["useNativeWillingness"] = True
        native["randomSequence"] = []
        native["observations"].update(okayToDoStuff=False, feelOkay=False, feelFinicky=True)
        field.fill(json.dumps(native))
        button.click()
        expect(result).to_contain_text("Filter 534; priority 98")
        expect(result).to_contain_text("Native willingness; 0 shared random samples")
        projection = json.loads(trace.inner_text())
        assert projection["randomSamples"] == []
        assert [call["name"] for call in projection["willingnessCalls"][:4]] == [
            "amIOKToDoStuff", "getBiorhythm", "getBiorhythm", "getBiorhythm"]
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Native trace overflow at {width}px"
        native["sprites"]["actor"]["willingness"]["finickiness"] = 51
        native["sprites"]["actor"]["willingness"]["biorhythms"]["1"] = 91
        native["randomSequence"] = [96]
        field.fill(json.dumps(native))
        button.click()
        expect(result).to_contain_text("Rejected: secondary-finicky")
        expect(result).to_contain_text("direct random draw not reached")
        expect(result).to_contain_text("1 shared random samples")
        assert json.loads(trace.inner_text())["randomSamples"] == [96]
        native["randomSequence"] = [100]
        field.fill(json.dumps(native))
        button.click()
        expect(result).to_contain_text("Filter 534; priority 98")
        native.update(eventName=19, primary=None, secondary="partner", randomSequence=[0, 0, 0, 360])
        native["sprites"]["actor"]["willingness"].update(finickiness=0, biorhythms={"0": 20, "1": 20, "3": 50})
        field.fill(json.dumps(native))
        button.click()
        expect(result).to_contain_text("Rejected: nearby-pet-chance")
        expect(result).to_contain_text("direct random draw 90")
        expect(result).to_contain_text("4 shared random samples")
        assert json.loads(trace.inner_text())["randomSamples"] == [0, 0, 0, 360]
        native["randomSequence"] = []
        field.fill(json.dumps(native))
        button.click()
        expect(error).to_contain_text("randomSequence exhausted")
        expect(trace).to_have_text("")
        native["sprites"]["actor"]["willingness"]["biorhythms"]["0"] = "20"
        field.fill(json.dumps(native))
        button.click()
        expect(error).to_contain_text("must return a signed integer")
        memory = json.loads(initial)
        memory.update(useNativeWillingness=True, useRelationshipMemory=True, randomSequence=[0, 0])
        entered = json.dumps(memory)
        field.fill(entered)
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Filter 534; priority 98")
        expect(result).to_contain_text("2 relationship evaluations; 2 projected novelty events")
        projection = json.loads(trace.inner_text())
        assert projection["randomSamples"] == [0, 0]
        assert [event["eventName"] for event in projection["noveltyEvents"]] == [22, 22]
        assert field.input_value() == entered
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Memory trace overflow at {width}px"
        memory.update(eventName=19, primary=None, secondary="partner")
        field.fill(json.dumps(memory))
        button.click()
        expect(result).to_contain_text("Filter 85; priority 98")
        expect(result).to_contain_text("5 relationship evaluations; 1 projected novelty events")
        matrix = memory["personality"]["associations"]
        partner = memory["sprites"]["partner"]
        matrix.update(spriteKeys=[{"id": partner["id"], "guidHex": partner["guidHex"], "indices": [0]}],
                      values=[0], timestamps=[0],
                      affinities=[{"guidHex": partner["guidHex"], "field10": 3, "field14": 0,
                                   "field18": 2, "field1c": 7, "flag20": 0}])
        field.fill(json.dumps(memory))
        button.click()
        expect(result).to_contain_text("Rejected: relationship-field08-range")
        assert json.loads(trace.inner_text())["primary"]["id"] == 100
        matrix["affinities"][0]["flag20"] = 255
        field.fill(json.dumps(memory))
        button.click()
        expect(result).to_contain_text("Filter 85; priority 98")
        projection = json.loads(trace.inner_text())
        assert projection["relationshipEvaluations"][0]["affinity"]["temporary"]
        assert projection["relationshipEvaluations"][0]["field0c"] == 7
        del memory["relationshipPersonalities"]["partner"]
        field.fill(json.dumps(memory))
        button.click()
        expect(error).to_contain_text("Missing relationship personality")
        expect(trace).to_have_text("")
        food = json.loads(initial)
        food.update(useNativeWillingness=True, useNativeFoodAcceptance=True, randomSequence=[])
        food["sprites"]["actor"]["willingness"]["finickiness"] = 51
        food["sprites"]["toy"]["adjectives"][7] = 2
        food["sprites"]["toy"]["adjectives"][12] = 1
        descriptor = food["personality"]["spriteDescriptor"]
        descriptor[7]["base"] = 0
        descriptor[40]["base"] = 0
        descriptor[39]["base"] = 2
        field.fill(json.dumps(food))
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Rejected: primary-finicky")
        expect(result).to_contain_text("1 native food evaluations")
        projection = json.loads(trace.inner_text())
        assert projection["randomSamples"] == []
        assert projection["foodEvaluations"][0]["policy"] == 1
        descriptor[39]["base"] = 8
        food["randomSequence"] = [40]
        entered = json.dumps(food)
        field.fill(entered)
        button.click()
        expect(result).to_contain_text("Gates passed")
        projection = json.loads(trace.inner_text())
        assert projection["randomSamples"] == [40]
        assert projection["foodEvaluations"][0]["placement"]["rectangles"][0]["inside"]
        assert field.input_value() == entered
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Food trace overflow at {width}px"
        food["sprites"]["toy"]["foodLocation"]["x"] = 80
        field.fill(json.dumps(food))
        button.click()
        expect(result).to_contain_text("Rejected: primary-finicky")
        assert json.loads(trace.inner_text())["randomSamples"] == []
        food["foodPlacementCandidates"] = []
        field.fill(json.dumps(food))
        button.click()
        projection = json.loads(trace.inner_text())
        assert projection["foodEvaluations"][0]["calls"][-1]["name"] == "getSpriteLocation"
        descriptor[39]["base"] = 0
        field.fill(json.dumps(food))
        button.click()
        expect(error).to_contain_text("would not terminate")
        expect(trace).to_have_text("")
        descriptor[39]["base"] = 2
        food.update(useRelationshipMemory=True, milliseconds=1020, randomSequence=[])
        descriptor[40].update(modifier=10, period=1)
        food["personality"]["associations"].update(
            spriteKeys=[{"id": 100, "guidHex": "0" * 32, "indices": [0]}],
            values=[100], timestamps=[0])
        field.fill(json.dumps(food))
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Rejected: primary-finicky")
        expect(result).to_contain_text("1 relationship evaluations")
        projection = json.loads(trace.inner_text())
        assert projection["spriteDescriptor"][40]["modifier"] == 9
        assert projection["foodEvaluations"][0]["thresholdUpdate"]["value"] == 8
        scene = json.loads(initial)
        scene.update(useNativeWillingness=True, useNativeFoodAcceptance=True, useNativeFoodScene=True,
                     randomSequence=[40], foodPlacementCandidates=[])
        scene["sprites"]["actor"]["willingness"]["finickiness"] = 51
        toy = scene["sprites"]["toy"]
        support = scene["sprites"]["support"]
        toy["adjectives"][7] = 2
        toy["adjectives"][12] = 1
        scene_descriptor = scene["personality"]["spriteDescriptor"]
        scene_descriptor[7]["base"] = 0
        scene_descriptor[40]["base"] = 0
        scene_descriptor[39]["base"] = 8
        entered = json.dumps(scene)
        field.fill(entered)
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Gates passed")
        expect(result).to_contain_text("1 native scene searches")
        projection = json.loads(trace.inner_text())
        assert projection["foodSceneEvaluations"][0]["matches"][0]["id"] == 102
        assert projection["foodSpatialCalls"]
        assert projection["randomSamples"] == [40]
        assert field.input_value() == entered
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Scene trace overflow at {width}px"
        for adjective in (8, 23):
            support["adjectives"][adjective] = 74
            field.fill(json.dumps(scene))
            button.click()
            expect(result).to_contain_text("Rejected: primary-finicky")
            projection = json.loads(trace.inner_text())
            assert projection["foodSceneEvaluations"][0]["matches"] == []
            assert projection["randomSamples"] == []
            support["adjectives"][adjective] = 75
        support["scene"]["deleteFlag"] = 255
        field.fill(json.dumps(scene))
        button.click()
        assert json.loads(trace.inner_text())["foodSceneEvaluations"][0]["screenings"][0]["tests"] == []
        support["scene"]["deleteFlag"] = 0
        toy["scene"]["hostSprite"] = "case"
        support["scene"]["hostSprite"] = "case"
        scene["sprites"]["case"]["scene"]["caseState"] = 0
        field.fill(json.dumps(scene))
        button.click()
        expect(result).to_contain_text("Rejected: primary-finicky")
        projection = json.loads(trace.inner_text())
        assert projection["foodEvaluations"][0]["placement"]["point"] == {"x": 250, "y": 250}
        assert projection["foodEvaluations"][0]["placement"]["rectangles"][0]["inset"]["left"] == 260
        scene["relationshipShell"]["field274"] = 1
        field.fill(json.dumps(scene))
        button.click()
        assert json.loads(trace.inner_text())["foodEvaluations"][0]["placement"]["point"] == {"x": 150, "y": 150}
        scene["relationshipShell"] = None
        field.fill(json.dumps(scene))
        button.click()
        expect(error).to_contain_text("requires shell field274")
        expect(trace).to_have_text("")
        scene.update(useNativeFoodScene=False, foodPlacementCandidates=["support"])
        field.fill(json.dumps(scene))
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Gates passed")
        assert json.loads(trace.inner_text())["foodSceneEvaluations"] is None
        search = json.loads(initial)
        search.update(useNativeWillingness=True, useNativeToySearch=True,
                      eventName=19, primary=None, secondary="partner", randomSequence=[0, 200, 0])
        search["foodScene"]["children"] = ["toy", "partner"]
        search["sprites"]["toy"]["adjectives"][0] = 6
        search["personality"]["associations"].update(
            spriteKeys=[{"id": 100, "guidHex": "0" * 32, "indices": [0]}],
            values=[0], timestamps=[0])
        entered = json.dumps(search)
        field.fill(entered)
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Filter 85; priority 98")
        expect(result).to_contain_text("1 native toy searches")
        projection = json.loads(trace.inner_text())
        assert projection["randomSamples"] == [0, 200, 0]
        assert projection["toySearchEvaluations"][0]["selection"] == {
            "raw": 0, "draw": 0, "count": 1, "index": 0}
        assert field.input_value() == entered
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Toy trace overflow at {width}px"
        search["sprites"]["toy"]["adjectives"][2] = 29
        search["randomSequence"] = [0, 200, 200, 0]
        field.fill(json.dumps(search))
        button.click()
        expect(result).to_contain_text("2 native toy searches")
        projection = json.loads(trace.inner_text())
        assert [entry["reason"] for entry in projection["toySearchEvaluations"]] == ["no-match", "random-candidate"]
        assert projection["randomSamples"] == [0, 200, 200, 0]
        search["sprites"]["toy"]["scene"]["rooted"] = True
        search["randomSequence"] = [0, 200, 200]
        field.fill(json.dumps(search))
        button.click()
        expect(result).to_contain_text("Rejected: no-toy-found")
        assert json.loads(trace.inner_text())["toySearchEvaluations"][0]["rooted"][0]["rooted"] is True
        search["sprites"]["toy"]["scene"]["rooted"] = False
        search["personality"]["associations"]["spriteKeys"] = []
        field.fill(json.dumps(search))
        button.click()
        expect(result).to_contain_text("Rejected: no-toy-found")
        assert json.loads(trace.inner_text())["toySearchEvaluations"][0]["rooted"] == []
        search = json.loads(entered)
        search["foodScene"]["children"] = ["partner"]
        search["sprites"]["partner"]["scene"]["children"] = ["toy"]
        field.fill(json.dumps(search))
        button.click()
        expect(result).to_contain_text("Filter 85; priority 98")
        assert json.loads(trace.inner_text())["toyCollections"][0]["scans"][-1]["source"]["id"] == 2
        search["foodScene"]["children"] = []
        search["sprites"]["case"]["scene"]["children"] = ["toy"]
        search["randomSequence"] = [0, 0]
        field.fill(json.dumps(search))
        button.click()
        expect(result).to_contain_text("Filter 85; priority 98")
        assert [entry["append"] for entry in json.loads(trace.inner_text())["toySearchEvaluations"][0]["collections"]] == [False, True]
        search["randomSequence"] = [0]
        field.fill(json.dumps(search))
        button.click()
        expect(error).to_contain_text("randomSequence exhausted")
        expect(trace).to_have_text("")
        field.fill(initial)
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Supplied willingness booleans")
        context = json.loads(initial)
        context["useNativeWorldContext"] = True
        context["observations"]["strongContainer"] = True
        field.fill(json.dumps(context))
        button.click()
        expect(result).to_contain_text("Filter 534; priority 98")
        expect(result).to_contain_text("native world-context queries")
        context["sprites"]["toy"]["scene"]["rooted"] = True
        field.fill(json.dumps(context))
        button.click()
        expect(result).to_contain_text("Rejected: strong-container")
        context["foodScene"]["children"] = ["partner"]
        context["sprites"]["partner"]["scene"]["controlSprite"] = "toy"
        field.fill(json.dumps(context))
        button.click()
        expect(result).to_contain_text("Filter 534; priority 98")
        combined = json.loads(entered)
        combined.update(useNativeWorldContext=True, useRelationshipMemory=True,
                        useNativeFoodAcceptance=True, useNativeFoodScene=True)
        combined["foodScene"]["children"].append("support")
        combined["sprites"]["actor"]["willingness"]["finickiness"] = 51
        combined["sprites"]["partner"]["willingness"]["finickiness"] = 51
        combined["sprites"]["toy"]["adjectives"][7] = 2
        combined["sprites"]["toy"]["adjectives"][12] = 1
        combined["personality"]["spriteDescriptor"][7]["base"] = 0
        combined["personality"]["spriteDescriptor"][40]["base"] = 0
        combined["personality"]["spriteDescriptor"][39]["base"] = 8
        combined["personality"]["associations"]["spriteKeys"].append(
            {"id": 2, "guidHex": "2" * 32, "indices": [0]})
        combined["relationshipPersonalities"]["partner"]["associations"].update(
            spriteKeys=[{"id": 1, "guidHex": "1" * 32, "indices": [0]}], values=[0], timestamps=[0])
        combined_json = json.dumps(combined)
        field.fill(combined_json)
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Filter 85; priority 98")
        projection = json.loads(trace.inner_text())
        assert projection["randomSamples"] == [0, 200, 0]
        assert len(projection["relationshipEvaluations"]) == 5
        assert len(projection["worldContextCalls"]) == 15
        assert len(projection["foodSceneEvaluations"]) == 1
        assert field.input_value() == combined_json
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"World context overflow at {width}px"
        combined["sprites"]["actor"]["willingness"]["biorhythms"]["8"] = 50
        field.fill(json.dumps(combined))
        button.click()
        expect(result).to_contain_text("Rejected: adult-relationship-range")
        assert json.loads(trace.inner_text())["primary"]["id"] == 100
        combined["registeredGoals"] = [{"field14": 1}]
        combined["sprites"]["partner"]["goalSlots"][0] = {
            "goalIndex": 0, "priority": 0, "primary": None, "secondary": "actor"}
        field.fill(json.dumps(combined))
        button.click()
        expect(result).to_contain_text("Rejected: already-involved")
        projection = json.loads(trace.inner_text())
        assert projection["randomSamples"] == [0]
        assert projection["toySearchEvaluations"] == []
        combined["sprites"]["partner"]["goalSlots"][0]["goalIndex"] = 99
        field.fill(json.dumps(combined))
        button.click()
        expect(error).to_contain_text("null goal")
        expect(trace).to_have_text("")
        field.fill(initial)
        button.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Filter 534; priority 98")
        assert json.loads(trace.inner_text())["worldContextCalls"] is None
        page.get_by_text("Native favorite-toy finder probe", exact=True).click()
        toy_field = page.locator("#toy-snapshot")
        toy_button = page.locator("#toy-form button")
        toy_result = page.locator("#toy-result")
        toy_trace = page.locator("#toy-trace")
        toy_initial = toy_field.input_value()
        assert len(toy_initial) < 65536
        toy_button.click()
        expect(toy_result).to_contain_text("Selected class 100; favorite; 1 random samples")
        assert json.loads(toy_trace.text_content())["favorites"][0]["favorite"]["score"] == 50
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Favorite finder overflow at {width}px"
            bounds = toy_field.bounding_box()
            assert bounds and bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width
        favorite = json.loads(toy_initial)
        favorite["match"]["tests"][0]["value"] = 29
        toy_field.fill(json.dumps(favorite))
        expect(toy_result).to_have_text("No toy finder probe run.")
        expect(toy_trace).to_have_text("")
        toy_button.click()
        expect(toy_result).to_contain_text("Selected class 100; favorite")
        favorite["match"]["tests"][0]["value"] = 35
        favorite["randomSequence"] = [96, 200, 0]
        toy_field.fill(json.dumps(favorite))
        toy_button.click()
        expect(toy_result).to_contain_text("random-candidate; 3 random samples")
        assert json.loads(toy_trace.text_content())["randomSamples"] == [96, 200, 0]
        missing = json.loads(toy_initial)
        missing["sprites"]["unavailable"] = json.loads(json.dumps(missing["sprites"]["toy"]))
        missing["sprites"]["unavailable"]["id"] = 105
        missing["globalSprites"].append("unavailable")
        missing["personality"]["associations"]["spriteKeys"].append(
            {"id": 105, "guidHex": "0" * 32, "indices": [1]})
        missing["personality"]["associations"]["values"].append(30)
        missing["personality"]["associations"]["timestamps"].append(0)
        missing["randomSequence"] = [200, 0]
        entered_toy = json.dumps(missing)
        toy_field.fill(entered_toy)
        toy_button.click()
        expect(toy_result).to_contain_text("Selected class 100; random-candidate")
        projection = json.loads(toy_trace.text_content())
        assert projection["favorites"][0]["favorite"]["selected"]["id"] == 105
        assert projection["favorites"][0]["selected"] is None
        assert toy_field.input_value() == entered_toy
        recursive = json.loads(toy_initial)
        recursive["foodScene"]["children"] = ["support"]
        recursive["sprites"]["support"]["scene"].update(hostEnabled=True, children=["toy"], deleteFlag=255)
        toy_field.fill(json.dumps(recursive))
        toy_button.click()
        expect(toy_result).to_contain_text("Selected class 100; favorite")
        projection = json.loads(toy_trace.text_content())
        assert [row["depth"] for row in projection["favorites"][0]["collection"]["scans"][0]["screenings"]] == [0, 1]
        recursive["sprites"]["support"]["scene"]["hostEnabled"] = "true"
        toy_field.fill(json.dumps(recursive))
        toy_button.click()
        expect(error).to_contain_text("boolean hostEnabled")
        expect(toy_trace).to_have_text("")
        favorite = json.loads(toy_initial)
        favorite["randomSequence"] = []
        toy_field.fill(json.dumps(favorite))
        toy_button.click()
        expect(error).to_contain_text("randomSequence exhausted")
        toy_field.fill(" " * 65537)
        toy_button.click()
        expect(error).to_contain_text("65536-character")
        toy_field.fill(toy_initial)
        toy_button.click()
        expect(error).to_be_hidden()
        expect(toy_result).to_contain_text("Selected class 100; favorite")
        page.get_by_text("Native tug goal and plan execution probe", exact=True).click()
        execution_field = page.locator("#tug-execution-snapshot")
        execution_button = page.locator("#tug-execution-form button")
        execution_result = page.locator("#tug-execution-result")
        execution_trace = page.locator("#tug-execution-trace")
        execution_initial = execution_field.input_value()
        assert len(execution_initial) < 65536
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            execution_field.fill(execution_initial)
            execution_button.click()
            expect(execution_result).to_contain_text("Goal status 5; plan 106; position 13; step status 1")
            expect(execution_result).to_contain_text("1 random samples")
            projection = json.loads(execution_trace.text_content())
            assert [frame["plan"]["position"] for frame in projection["frames"]] == [-1, 1, 5, 9, 13, 13]
            assert [row["name"] for row in projection["requests"]].count("handleRewarded") == 1
            assert execution_field.input_value() == execution_initial
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Execution overflow at {width}px"
            bounds = execution_field.bounding_box()
            assert bounds and bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width
            peer = json.loads(execution_initial)
            peer["goal"]["secondary"] = "partner"
            peer["goal"]["plan"]["secondary"] = "partner"
            peer["operations"] = [{"op": "goal"}, {"op": "plan", "goalStatus": 1},
                                  {"op": "plan", "status": 3}, {"op": "plan", "status": 5}, {"op": "goal"}]
            execution_field.fill(json.dumps(peer))
            expect(execution_result).to_have_text("No tug execution probe run.")
            expect(execution_trace).to_have_text("")
            execution_button.click()
            expect(execution_result).to_contain_text("Goal status 5; plan 106; position 57; step status 1")
            expect(execution_result).to_contain_text("0 random samples")
            projection = json.loads(execution_trace.text_content())
            assert next(row for row in projection["requests"] if row["name"] == "pushEvent")["args"] == [
                "partner", 33, "empty", "actor"]
        invalid = json.loads(execution_initial)
        invalid["randomSequence"] = []
        execution_field.fill(json.dumps(invalid))
        execution_button.click()
        expect(error).to_contain_text("randomSequence exhausted")
        expect(execution_trace).to_have_text("")
        invalid = json.loads(execution_initial)
        invalid["sprites"]["toy"]["scene"]["grabbing"] = None
        execution_field.fill(json.dumps(invalid))
        execution_button.click()
        expect(error).to_contain_text("Native plan 64 is outside this tug execution probe")
        execution_field.fill("{")
        execution_button.click()
        expect(execution_result).to_contain_text("Tug execution probe failed")
        execution_field.fill(" " * 65537)
        execution_button.click()
        expect(error).to_contain_text("65536-character")
        execution_field.fill(execution_initial)
        execution_button.click()
        expect(error).to_be_hidden()
        expect(execution_result).to_contain_text("Goal status 5; plan 106")
        assert page.evaluate("""() => {
            const ids = Array.from(document.querySelectorAll("[id]"), node => node.id);
            return new Set(ids).size === ids.length;
        }"""), "Research probes must not reuse another control's ID"
        expect(page.locator("#execution-trace")).to_have_text("No control-flow trace run.")
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            reward = json.loads(execution_initial)
            reward.update(useNativeRewardLearning=True, randomSequence=[0, 380])
            entered = json.dumps(reward)
            execution_field.fill(entered)
            execution_button.click()
            expect(execution_result).to_contain_text("Goal status 5")
            expect(execution_result).to_contain_text("2 random samples")
            expect(execution_result).to_contain_text("4 association updates")
            projection = json.loads(execution_trace.text_content())
            learned = projection["rewardLearning"]
            assert learned["associations"]["values"] == [2, 1, 1]
            assert learned["epochSamples"] == [1700000000] * 4
            assert next(row for row in learned["preferences"] if row["identity"]["id"] == 100)["association"]["value"] == 2
            assert execution_field.input_value() == entered
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Reward overflow at {width}px"
            reward["randomSequence"] = [0, 376]
            execution_field.fill(json.dumps(reward))
            expect(execution_trace).to_have_text("")
            execution_button.click()
            expect(execution_result).to_contain_text("Goal status 5")
            expect(execution_result).to_contain_text("0 association updates")
            assert json.loads(execution_trace.text_content())["rewardLearning"]["evaluations"][0]["reason"] == "chance95-skipped"
            reward["randomSequence"] = [0, 380]
            reward["sprites"]["actor"]["scene"]["controlSprite"] = "partner"
            execution_field.fill(json.dumps(reward))
            execution_button.click()
            expect(execution_result).to_contain_text("8 association updates")
            learned = json.loads(execution_trace.text_content())["rewardLearning"]
            assert learned["associations"]["affinities"] == []
            assert next(row for row in learned["preferences"] if row["identity"]["id"] == 2)["association"]["value"] == 2
        reward["epochSeconds"] = "not an integer"
        execution_field.fill(json.dumps(reward))
        execution_button.click()
        expect(error).to_contain_text("epoch seconds")
        expect(execution_trace).to_have_text("")
        reward["epochSeconds"] = 1700000000
        del reward["sprites"]["toy"]["field3694"]
        execution_field.fill(json.dumps(reward))
        execution_button.click()
        expect(error).to_contain_text("field3694")
        reward = json.loads(execution_initial)
        reward["useNativeRewardLearning"] = True
        execution_field.fill(json.dumps(reward))
        execution_button.click()
        expect(error).to_contain_text("randomSequence exhausted")
        execution_field.fill(execution_initial)
        execution_button.click()
        expect(error).to_be_hidden()
        assert json.loads(execution_trace.text_content())["rewardLearning"] is None
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            for kind, plan_id, positions in (
                ("pickup", 64, [-1, 1, 9, 13, 29, 29]),
                ("swat", 96, [-1, 1, 5, 9, 9]),
            ):
                page.locator(f"#tug-load-{kind}").click()
                expect(execution_result).to_have_text("No tug execution probe run.")
                expect(execution_trace).to_have_text("")
                expect(error).to_be_hidden()
                entered = execution_field.input_value()
                assert len(entered) < 65536
                execution_button.click()
                expect(execution_result).to_contain_text(f"Goal status 0; plan {plan_id}; position {positions[-1]}")
                projection = json.loads(execution_trace.text_content())
                assert [frame["plan"]["position"] for frame in projection["frames"]] == positions
                assert projection["requests"][-1]["name"] == "updateGoals"
                assert projection["randomSamples"] == [0]
                assert execution_field.input_value() == entered
                acquisition = json.loads(entered)
                acquisition.update(useNativeRewardLearning=True, randomSequence=[0, 380])
                execution_field.fill(json.dumps(acquisition))
                execution_button.click()
                expect(execution_result).to_contain_text("4 association updates")
                assert json.loads(execution_trace.text_content())["rewardLearning"]["associations"]["values"] == [2, 1, 1]
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Acquisition overflow at {width}px"
                del acquisition["sprites"]["toy"]["scene"]["isMouse" if kind == "swat" else "ledge"]
                if kind == "swat":
                    acquisition["operations"].insert(2, {"op": "plan"})
                execution_field.fill(json.dumps(acquisition))
                execution_button.click()
                expect(error).to_contain_text("scene.isMouse" if kind == "swat" else "ledge reference")
                expect(execution_trace).to_have_text("")
        page.locator("#tug-load-pickup").click()
        execution_button.click()
        expect(error).to_be_hidden()
        expect(execution_result).to_contain_text("Goal status 0; plan 64")
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            for kind, plan_id in (("pickup", 64), ("swat", 96)):
                page.locator(f"#tug-load-{kind}-setup").click()
                expect(execution_result).to_have_text("No tug execution probe run.")
                expect(execution_trace).to_have_text("")
                entered = execution_field.input_value()
                assert len(entered) < 65536
                execution_button.click()
                expect(error).to_be_hidden()
                expect(execution_result).to_contain_text(f"Goal status 0; plan {plan_id}")
                expect(execution_result).to_contain_text("native action setups")
                projection = json.loads(execution_trace.text_content())
                assert projection["actionSetup"]["evaluations"]
                assert projection["actionSetup"]["references"]
                assert any(row.get("projected") for row in projection["requests"])
                assert execution_field.input_value() == entered
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Action setup overflow at {width}px"
                setup = json.loads(entered)
                setup.update(useNativeRewardLearning=True, randomSequence=[0, 380])
                execution_field.fill(json.dumps(setup))
                execution_button.click()
                expect(execution_result).to_contain_text("4 association updates")
                assert json.loads(execution_trace.text_content())["randomSamples"] == [0, 380]
                setup["useNativeActionSetup"] = "true"
                execution_field.fill(json.dumps(setup))
                execution_button.click()
                expect(error).to_contain_text("useNativeActionSetup must be a boolean")
                expect(execution_trace).to_have_text("")
        execution_field.fill(execution_initial)
        execution_button.click()
        expect(error).to_be_hidden()
        assert json.loads(execution_trace.text_content())["actionSetup"] is None
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            for kind, plan_id in (("pickup", 64), ("swat", 96)):
                page.locator(f"#tug-load-{kind}-runtime").click()
                expect(execution_result).to_have_text("No tug execution probe run.")
                expect(execution_trace).to_have_text("")
                entered = execution_field.input_value()
                assert len(entered) < 65536
                execution_button.click()
                expect(error).to_be_hidden()
                expect(execution_result).to_contain_text(f"Goal status 0; plan {plan_id}")
                expect(execution_result).to_contain_text("runtime updates")
                projection = json.loads(execution_trace.text_content())
                assert projection["actionRuntime"]["evaluations"]
                assert execution_field.input_value() == entered
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Runtime overflow at {width}px"
                runtime = json.loads(entered)
                runtime.update(useNativeRewardLearning=True, randomSequence=[0, 380])
                execution_field.fill(json.dumps(runtime))
                execution_button.click()
                expect(execution_result).to_contain_text("4 association updates")
                assert json.loads(execution_trace.text_content())["randomSamples"] == [0, 380]
                runtime["useNativeActionRuntime"] = "true"
                execution_field.fill(json.dumps(runtime))
                execution_button.click()
                expect(error).to_contain_text("useNativeActionRuntime must be a boolean")
                expect(execution_trace).to_have_text("")
                runtime.update(useNativeActionRuntime=True, useNativeActionSetup=False)
                execution_field.fill(json.dumps(runtime))
                execution_button.click()
                expect(error).to_contain_text("requires useNativeActionSetup")
                runtime = json.loads(entered)
                runtime["runtimeInputs"]["milliseconds"] = "0"
                execution_field.fill(json.dumps(runtime))
                execution_button.click()
                expect(error).to_contain_text("unsigned milliseconds")
                expect(execution_trace).to_have_text("")
                runtime["runtimeInputs"]["milliseconds"] = 0
                runtime["sprites"]["actor"]["stackReset"]["stacks"]["main"]["words"] = [0x4000002f]
                execution_field.fill(json.dumps(runtime))
                execution_button.click()
                expect(error).to_contain_text("requires resolveStackRand")
                expect(execution_trace).to_have_text("")
        execution_field.fill(execution_initial)
        execution_button.click()
        expect(error).to_be_hidden()
        assert json.loads(execution_trace.text_content())["actionRuntime"] is None
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            for kind, plan_id in (("pickup", 64), ("swat", 96)):
                page.locator(f"#tug-load-{kind}-stack").click()
                expect(execution_result).to_have_text("No tug execution probe run.")
                expect(execution_trace).to_have_text("")
                entered = execution_field.input_value()
                assert len(entered) < 65536
                execution_button.click()
                expect(error).to_be_hidden()
                expect(execution_result).to_contain_text(f"Goal status 0; plan {plan_id}")
                expect(execution_result).to_contain_text("native stack operations")
                projection = json.loads(execution_trace.text_content())
                assert projection["stackMachinery"]["evaluations"]
                assert any(row["name"] == "queueStackWords" and row.get("projected") for row in projection["requests"])
                assert execution_field.input_value() == entered
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Stack mutation overflow at {width}px"
                assert projection["stackMachinery"]["stackReset"]["stacks"]["main"]["field90"] == 6
                assert projection["stackMachinery"]["fudgers"]["0x1828"]["field8"] == 2
                composed = json.loads(entered)
                composed.update(useNativeRewardLearning=True, randomSequence=[0, 380])
                composed["sprites"]["actor"]["execution"].update(field31fc=1, field3200=1)
                execution_field.fill(json.dumps(composed))
                execution_button.click()
                expect(error).to_be_hidden()
                projection = json.loads(execution_trace.text_content())
                assert projection["randomSamples"] == [0, 380]
                assert projection["rewardLearning"]["associations"]["values"] == [2, 1, 1]
                for offset in ("0x350", "0x298"):
                    fudger = projection["stackMachinery"]["fudgers"][offset]
                    assert [fudger["field8"], fudger["field80"], fudger["field84"]] == [4, 5, 0]
                    assert [fudger["field90"], fudger["field94"]] == [0, 0xC0380000]
                composed["sprites"]["actor"]["fudgers"]["0x1828"]["field44"] = -1
                execution_field.fill(json.dumps(composed))
                execution_button.click()
                expect(error).to_contain_text("field44 in 0..4294967295")
                expect(execution_trace).to_have_text("")
                machinery = json.loads(entered)
                machinery["useNativeStackMachinery"] = "true"
                execution_field.fill(json.dumps(machinery))
                execution_button.click()
                expect(error).to_contain_text("useNativeStackMachinery must be a boolean")
                expect(execution_trace).to_have_text("")
                machinery.update(useNativeStackMachinery=True, useNativeActionRuntime=False)
                execution_field.fill(json.dumps(machinery))
                execution_button.click()
                expect(error).to_contain_text("requires useNativeActionRuntime")
        execution_field.fill(execution_initial)
        execution_button.click()
        expect(error).to_be_hidden()
        assert json.loads(execution_trace.text_content())["stackMachinery"] is None
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            for kind in ("pickup", "swat"):
                page.locator(f"#tug-load-{kind}-playback").click()
                expect(execution_result).to_have_text("No tug execution probe run.")
                expect(execution_trace).to_have_text("")
                entered = execution_field.input_value()
                assert len(entered) < 65536
                execution_button.click()
                expect(error).to_be_hidden()
                expect(execution_result).to_contain_text("15 playback operations")
                projection = json.loads(execution_trace.text_content())
                evaluations = projection["playback"]["evaluations"]
                steps = [row for row in evaluations if row["operation"]["op"] == "scriptStep"]
                assert [row["result"]["frame"] for row in steps] == [8, 9, None]
                passes = [row for row in evaluations if row["operation"]["op"] == "fudgerPass"]
                assert [row["actorFields"]["field31fc"] for row in passes] == [96, 72, 48, 24, 0, 0, 0, 0]
                assert [row["actorFields"]["field31f8"] for row in passes][-2:] == [-121, -116]
                assert projection["stackMachinery"]["stackReset"]["stacks"]["main"]["field98"] == 0
                assert projection["actorFields"]["field3084"] == 3
                assert "Full PopScript prefix/suffix" in projection["boundary"]
                assert execution_field.input_value() == entered
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Playback overflow at {width}px"
                composed = json.loads(entered)
                composed.update(useNativeRewardLearning=True, randomSequence=[0, 380, 8])
                next(row for row in composed["operations"] if row["op"] == "queueScript")["words"] = [
                    0x4000002F, 7, 9, 8, 9, 0x40000063]
                execution_field.fill(json.dumps(composed))
                execution_button.click()
                expect(error).to_be_hidden()
                projection = json.loads(execution_trace.text_content())
                assert projection["randomSamples"] == [0, 380, 8]
                assert projection["rewardLearning"]["associations"]["values"] == [2, 1, 1]
                next(row for row in composed["operations"] if row["op"] == "queueScript")["words"] = [
                    0x40000002, 0x40000063]
                execution_field.fill(json.dumps(composed))
                execution_button.click()
                expect(error).to_contain_text("unsupported reached opcode")
                expect(execution_trace).to_have_text("")
                malformed = json.loads(entered)
                malformed["useNativePlayback"] = "true"
                execution_field.fill(json.dumps(malformed))
                execution_button.click()
                expect(error).to_contain_text("useNativePlayback must be a boolean")
                malformed.update(useNativePlayback=True, useNativeStackMachinery=False)
                execution_field.fill(json.dumps(malformed))
                execution_button.click()
                expect(error).to_contain_text("requires useNativeStackMachinery")
                execution_field.fill(entered)
                execution_button.click()
                expect(error).to_be_hidden()
                expect(execution_result).to_contain_text("15 playback operations")
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            for kind in ("pickup", "swat"):
                page.locator(f"#tug-load-{kind}-frames").click()
                expect(execution_trace).to_have_text("")
                entered = execution_field.input_value()
                assert len(entered) < 65536 and "\n" not in entered
                execution_button.click()
                expect(error).to_be_hidden()
                expect(execution_result).to_contain_text("32 frame lifecycle operations")
                projection = json.loads(execution_trace.text_content())
                steps = [row for row in projection["playback"]["evaluations"]
                         if row["operation"]["op"] == "frameStep"]
                assert [row["result"] for row in steps] == [0, 1, 1, 1]
                assert [row["actorFields"]["field2f94"] for row in steps] == [1, 2, 3, 4]
                assert projection["actorFields"]["field31bc"] == 3
                assert projection["actorFields"]["field3088"] == 3
                assert projection["frameLifecycle"]["drawRect"] == {
                    "left": 133, "top": 118, "right": 173, "bottom": 178}
                assert projection["frameLifecycle"]["holdPoint"] == {"x": 10, "y": 20}
                stack = projection["stackMachinery"]["stackReset"]["stacks"]["main"]
                assert [stack["field98"], stack["field90"], stack["words"][0]] == [0, 1, 0x40000003]
                assert execution_field.input_value() == entered
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Frame overflow at {width}px"
                composed = json.loads(entered)
                composed.update(useNativeRewardLearning=True, randomSequence=[0, 380, 8])
                next(row for row in composed["operations"] if row["op"] == "queueScript")["words"] = [
                    0x4000002F, 7, 9, 8, 9, 0x40000063]
                execution_field.fill(json.dumps(composed, separators=(",", ":")))
                execution_button.click()
                expect(error).to_be_hidden()
                projection = json.loads(execution_trace.text_content())
                assert projection["randomSamples"] == [0, 380, 8]
                assert projection["rewardLearning"]["associations"]["values"] == [2, 1, 1]
                composed["sprites"]["actor"]["execution"]["field2d54"] = 1
                execution_field.fill(json.dumps(composed, separators=(",", ":")))
                execution_button.click()
                expect(error).to_contain_text("stepSecondaryStackCommands")
                expect(execution_trace).to_have_text("")
                malformed = json.loads(entered)
                malformed["useNativeFrameLifecycle"] = "true"
                execution_field.fill(json.dumps(malformed, separators=(",", ":")))
                execution_button.click()
                expect(error).to_contain_text("useNativeFrameLifecycle must be a boolean")
                malformed.update(useNativeFrameLifecycle=True, useNativePlayback=False)
                execution_field.fill(json.dumps(malformed, separators=(",", ":")))
                execution_button.click()
                expect(error).to_contain_text("requires useNativePlayback")
                execution_field.fill(entered)
                execution_button.click()
                expect(error).to_be_hidden()
                expect(execution_result).to_contain_text("32 frame lifecycle operations")
        execution_field.fill(execution_initial)
        execution_button.click()
        expect(error).to_be_hidden()
        assert json.loads(execution_trace.text_content())["playback"] is None
        assert page.evaluate(storage) == storage_before
        assert not errors, errors
        assert not writes, writes
        browser.close()
        print("PASS: tug filters, favorite finder, user/pet execution, acquisition, native action setup/runtime, stack mutations, playback primitives, frame lifecycle, reward learning, shared RNG, errors, mobile layout and read-only UI.")


if __name__ == "__main__":
    main()
