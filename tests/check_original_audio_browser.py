"""Opt-in isolated Edge audio checks; requires the local server and Chip demo."""

import argparse
import json

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--url", default="http://127.0.0.1:8000")
ROOT = parser.parse_args().url.rstrip("/")
KEY = "petz-online.original-copy.v1"


def run_action(page):
    page.locator("#original-action-run").click()
    expect(page.locator("#original-action-run")).to_be_enabled(timeout=20000)


def probe(page):
    return page.evaluate("""async () => {
      const {getSoundChannelMixer} = await import('/audio.js');
      return {
      starts: audioProbe.starts, active: audioProbe.active.size,
      resumes: audioProbe.resumes, contexts: audioProbe.contexts,
      samples: audioProbe.samples, order: audioProbe.order,
      petRoutes: audioProbe.routes.every(input =>
        input === getSoundChannelMixer(audioProbe.context).input('petVoices'))
    }}""")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context()
    context.add_init_script("""
      globalThis.audioProbe = {
        starts: 0, active: new Set(), resumes: 0, contexts: 0,
        samples: [], order: [], routes: [], rejectResume: false, rejectStart: false
      };
      const OriginalAudioContext = AudioContext;
      globalThis.AudioContext = class extends OriginalAudioContext {
        constructor(...args) { super(...args); audioProbe.contexts++; audioProbe.context = this; }
        resume() {
          audioProbe.resumes++;
          audioProbe.order.push('resume');
          if (audioProbe.rejectResume) return Promise.reject(Error('Injected resume failure'));
          return super.resume();
        }
        createBufferSource() {
          const source = super.createBufferSource(), start = source.start, stop = source.stop;
          const connect = source.connect, disconnect = source.disconnect;
          const gain = this.createGain();
          gain.gain.value = 0;
          gain.connect(this.destination);
          source.connect = target => { audioProbe.routes.push(target); return connect.call(source, gain); };
          source.disconnect = () => { disconnect.call(source); gain.disconnect(); };
          source.start = (...args) => {
            if (audioProbe.rejectStart) throw Error('Injected source failure');
            audioProbe.starts++;
            if (audioProbe.starts === audioProbe.slowAt) source.playbackRate.value = .01;
            audioProbe.samples.push({
              length: source.buffer.length, rate: source.buffer.sampleRate,
              nonzero: source.buffer.getChannelData(0).some(value => Math.abs(value) > .001)
            });
            audioProbe.active.add(source);
            source.addEventListener('ended', () => audioProbe.active.delete(source), {once: true});
            return start.apply(source, args);
          };
          source.stop = (...args) => { audioProbe.active.delete(source); return stop.apply(source, args); };
          return source;
        }
      };
      const originalFetch = fetch;
      globalThis.fetch = (...args) => {
        audioProbe.order.push(String(args[0]));
        return originalFetch.apply(globalThis, args);
      };
    """)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(ROOT + "/original")
    expect(page.locator("#original-sample-load")).to_be_enabled(timeout=20000)
    page.locator("#original-sample").select_option("chip")
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Chip", timeout=20000)
    snapshot = page.evaluate("(key) => JSON.parse(localStorage.getItem(key)).original", KEY)
    page.locator("#original-action").fill("133")
    run_action(page)
    expect(page.locator("#original-action-status")).to_have_text("Completed original action 133.", timeout=15000)
    assert probe(page)["contexts"] == 0
    assert not any("/api/sounds/" in url for url in probe(page)["order"])
    print("PASS default-off action makes no audio context or sound requests")

    page.locator("#original-action-audio").check()
    page.evaluate("() => { audioProbe.order = []; }")
    run_action(page)
    expect(page.locator("#original-action-status")).to_have_text("Completed original action 133.", timeout=15000)
    result = probe(page)
    assert result["starts"] == 2 and result["order"][0] == "resume", result
    assert result["petRoutes"], result
    assert all(sample["nonzero"] and sample["rate"] == 22050 and sample["length"] > 0 for sample in result["samples"])
    print("PASS native DOG 133 decodes two non-silent PCM requests; audio resumes before asset fetches")
    page.evaluate("""async () => {
      const {getSoundChannelMixer} = await import('/audio.js');
      getSoundChannelMixer(audioProbe.context).setChannel('petVoices', {volume: 0.4});
    }""")

    run_action(page)
    assert page.evaluate("""async () => {
      const {getSoundChannelMixer} = await import('/audio.js');
      return getSoundChannelMixer(audioProbe.context).getChannel('petVoices').volume;
    }""") == 0.4
    page.locator("#original-action-stop").click()
    stopped = probe(page)["starts"]
    page.wait_for_timeout(800)
    assert probe(page)["starts"] == stopped and probe(page)["active"] == 0
    run_action(page)
    page.locator("#feed").click()
    assert probe(page)["active"] == 0
    expect(page.locator("#original-action-stop")).to_be_disabled()
    run_action(page)
    page.locator("#original-action-audio").uncheck()
    assert probe(page)["active"] == 0
    print("PASS Stop, feeding and audio opt-out silence active voices")

    page.locator("#original-action-audio").check()
    page.evaluate("() => { audioProbe.rejectResume = true; }")
    before = probe(page)["starts"]
    run_action(page)
    expect(page.locator("#error")).to_contain_text("Injected resume failure")
    assert probe(page)["starts"] == before
    page.evaluate("() => { audioProbe.rejectResume = false; }")

    def missing_sound(route):
        route.fulfill(status=422, content_type="application/json", body='{"error":"Injected missing sound"}')

    page.route("**/api/sounds/*", missing_sound)
    run_action(page)
    expect(page.locator("#error")).to_contain_text("Injected missing sound")
    assert probe(page)["starts"] == before
    page.unroute("**/api/sounds/*", missing_sound)
    page.evaluate("() => { audioProbe.rejectStart = true; }")
    run_action(page)
    expect(page.locator("#error")).to_contain_text("Injected source failure")
    assert probe(page)["active"] == 0
    page.evaluate("() => { audioProbe.rejectStart = false; }")
    print("PASS blocked audio, missing resources and failed source startup report errors without partial playback")

    run_action(page)
    page.evaluate("() => { audioProbe.rejectStart = true; }")
    expect(page.locator("#error")).to_contain_text("Original audio playback failed", timeout=10000)
    expect(page.locator("#original-action-stop")).to_be_disabled()
    assert probe(page)["active"] == 0
    page.evaluate("() => { audioProbe.rejectStart = false; }")
    print("PASS mid-action source failure stops audio and restores the playroom without breaking rendering")

    def completion_sound(route):
        response = route.fetch()
        data = response.json()
        instructions = data["script"]["instructions"]
        instructions.insert(-1, {"command": "soundPlay1", "arguments": [386], "word_offset": 99999})
        route.fulfill(response=response, body=json.dumps(data))

    page.route("**/api/scripts/*?*action=133&script=0", completion_sound)
    before = probe(page)["starts"]
    page.evaluate("(start) => { audioProbe.slowAt = start; }", before + 3)
    run_action(page)
    expect(page.locator("#original-action-status")).to_have_text("Completed original action 133.", timeout=15000)
    assert probe(page)["starts"] == before + 3
    assert probe(page)["active"] == 1, "Completion voice was stopped at the motion boundary"
    page.locator("#original-action-stop").click()
    assert probe(page)["active"] == 0
    page.unroute("**/api/scripts/*?*action=133&script=0", completion_sound)
    print("PASS synthetic completion cue uses real PCM and survives motion completion until Stop")

    run_action(page)
    page.evaluate("""() => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert probe(page)["active"] == 0
    expect(page.locator("#original-action-status")).to_contain_text("page was hidden")

    def hide_during_load(route):
        response = route.fetch()
        page.evaluate("""() => {
          Object.defineProperty(document, 'hidden', {configurable: true, value: true});
          document.dispatchEvent(new Event('visibilitychange'));
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        route.fulfill(response=response)

    before = probe(page)["starts"]
    page.route("**/api/individual-preview/*", hide_during_load)
    run_action(page)
    expect(page.locator("#error")).to_contain_text("cancelled because the page was hidden")
    assert probe(page)["starts"] == before and probe(page)["active"] == 0
    page.unroute("**/api/individual-preview/*", hide_during_load)
    run_action(page)
    page.evaluate("() => window.dispatchEvent(new Event('pagehide'))")
    assert probe(page)["active"] == 0
    assert page.evaluate("(key) => JSON.parse(localStorage.getItem(key)).original", KEY) == snapshot
    assert probe(page)["contexts"] == 1, "Repeated playback leaked audio contexts"
    page.evaluate("(start) => { audioProbe.slowAt = start; }", probe(page)["starts"] + 1)
    run_action(page)
    page.on("dialog", lambda dialog: dialog.accept())
    page.locator("#original-sample").select_option("jester")
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Jester", timeout=20000)
    assert probe(page)["active"] == 0
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#original-action-audio").evaluate("element => element.getBoundingClientRect().width < 30")
    assert not errors, errors
    print("PASS visibility/pagehide cleanup, pending-load cancellation, snapshot isolation, replacement and mobile controls")
    context.close()
    browser.close()
