"""Keep Petz and Oddballz saves isolated across chooser navigation and resets."""
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from tests.petz.check_browser_idle_file_transfer_menu import (
    PET_BYTES, PET_INPUT, READ_PETS, UI, idle, idle_file_transfer_server,
)

STATUS = json.loads((Path(__file__).resolve().parents[2] / 'web/oddballz/content/status.json').read_text('utf-8'))
BOOTSTRAP_CONTENT = frozenset({
    '/content/help-menu.json', '/oddballz/content/status.json', '/icons/icon-192.png', '/oddballz/icons/icon-192.png',
})
PET_NAME = 'Chooser pet.pet'
PETZ_OPTIONS = """async seed => {
 const key='petz-native.application.v1:80000002:CrossGame';
 const {BROWSER_VOICE_ENGINE_CACHE:cache}=await import('/shared/browser-voice-engine-store.js');
 const {createBrowserOptionCheckpoint}=await import('/petz/browser-option-checkpoint.js');
 if(seed){
  const owner=createBrowserOptionCheckpoint({storage:localStorage});
  owner.storage.setItem(key,'Petz setting');
  if(!owner.commit())throw Error('Petz checkpoint did not commit');
  await(await caches.open(cache)).put('/petz/cross-game-voice',new Response('Petz cache'));
 }
 const entry=await caches.match('/petz/cross-game-voice',{cacheName:cache});
 const reopened=createBrowserOptionCheckpoint({storage:localStorage});
 return {setting:reopened.storage.getItem(key),cache:entry?await entry.text():null};
}"""
ODDBALLZ_PROFILE = """async seed => {
 const {openOddballzStorage,oddballzPreferenceStorage,oddballzStorageName}=await import('/oddballz/storage.js');
 const preferences=oddballzPreferenceStorage(window),store=await openOddballzStorage();
 const cache=oddballzStorageName('cross-game.v1');
 try{
  if(seed){
   await store.writeCreatureProfile({tray:1,slot:1,code:'AA',values:[[20,7]]});
   preferences.setItem('cross-game-check','Oddballz setting');
   await(await caches.open(cache)).put('/oddballz/cross-game-cache',new Response('Oddballz cache'));
  }
  const profiles=await store.readCreatureProfiles();
  const entry=await caches.match('/oddballz/cross-game-cache',{cacheName:cache});
  return {version:await store.readVersion(),age:profiles.integers.get('1/1/20')??null,
   setting:preferences.getItem('cross-game-check'),cache:entry?await entry.text():null};
 }finally{store.close();}
}"""


def choose(page, origin, game, search=''):
    page.goto(origin + '/games/' + search)
    tile = page.locator(f'a[data-game="{game}"]')
    path = '/petz/' + search if game == 'petz5' else '/oddballz/'
    assert tile.get_attribute('href') == path
    with page.expect_navigation(wait_until='domcontentloaded'):
        tile.click()
    assert page.url == origin + path, page.url


def oddballz_ready(page):
    page.locator('#oddballz-window[data-storage="ready"]').wait_for(timeout=15000)


def import_pet(page, content):
    page.locator(PET_INPUT).set_input_files({'name': PET_NAME, 'mimeType': 'application/octet-stream', 'buffer': content})
    page.get_by_role('status').filter(has_text=UI['import.idle']).wait_for(timeout=15000)
    pets = page.evaluate(READ_PETS)
    assert len(pets) == 1 and pets[0]['name'] == PET_NAME and bytes(pets[0]['bytes']) == content, pets
    return pets


def check(page, origin):
    errors, requests = [], []
    content_statuses = {}

    def record_content(response):
        path = urlsplit(response.url).path
        if path in BOOTSTRAP_CONTENT:
            content_statuses.setdefault(path, []).append(response.status)

    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    page.on('response', record_content)
    choose(page, origin, 'petz5', '?from=chooser')
    idle(page)
    content = bytes(page.evaluate(PET_BYTES)[0])
    pet = import_pet(page, content)
    petz_options = {'setting': 'Petz setting', 'cache': 'Petz cache'}
    assert page.evaluate(PETZ_OPTIONS, True) == petz_options

    choose(page, origin, 'oddballz', '?from=chooser')
    oddballz_ready(page)
    version = {'id': 'version', 'format': 'oddballz-storage-v1', 'milestone': STATUS['milestone']}
    oddballz = {'version': version, 'age': 7, 'setting': 'Oddballz setting', 'cache': 'Oddballz cache'}
    assert page.evaluate(ODDBALLZ_PROFILE, True) == oddballz

    response = page.goto(origin + '/index.html?from=old-bookmark')
    redirect = response.request.redirected_from
    assert redirect and redirect.response().status == 308
    assert page.url == origin + '/petz/?from=old-bookmark', page.url
    idle(page)
    assert page.evaluate(READ_PETS) == pet and page.evaluate(PETZ_OPTIONS, False) == petz_options

    # The idle page has no running game to close. Keep the real storage reset and reload boundaries.
    assert page.evaluate("""async()=>{
      const {resetBrowserGame}=await import('/petz/browser-game-reset.js');
      let reloads=0;
      const completed=await resetBrowserGame({scope:'all',storage:localStorage,close:async()=>true,reload:()=>reloads++});
      return [completed,reloads];
    }""") == [True, 1]
    page.reload(wait_until='domcontentloaded')
    idle(page)
    assert page.evaluate(READ_PETS) == []
    assert page.evaluate(PETZ_OPTIONS, False) == {'setting': None, 'cache': None}
    assert page.evaluate(ODDBALLZ_PROFILE, False) == oddballz

    pet = import_pet(page, content)
    assert page.evaluate(PETZ_OPTIONS, True) == petz_options
    choose(page, origin, 'oddballz')
    oddballz_ready(page)
    assert page.evaluate(ODDBALLZ_PROFILE, False) == oddballz
    assert page.evaluate("""async()=>{
      const {resetOddballzStorage}=await import('/oddballz/storage.js');
      await resetOddballzStorage({storage:localStorage});
      return [...(await indexedDB.databases()).map(db=>db.name),...Object.keys(localStorage),...await caches.keys()]
       .filter(key=>key.startsWith('oddballz.'));
    }""") == []
    page.reload(wait_until='domcontentloaded')
    oddballz_ready(page)
    assert page.evaluate(ODDBALLZ_PROFILE, False) == {'version': version, 'age': None, 'setting': None, 'cache': None}
    choose(page, origin, 'petz5')
    idle(page)
    assert page.evaluate(READ_PETS) == pet and page.evaluate(PETZ_OPTIONS, False) == petz_options
    assert not errors, errors
    assert content_statuses.keys() == BOOTSTRAP_CONTENT and all(
        200 <= status < 400 for statuses in content_statuses.values() for status in statuses), content_statuses
    assert not [url for url in requests if (
        ('/api/oddballz/bundle/' in url and urlsplit(url).path != '/api/oddballz/bundle/manifest.json')
        or '/native-application/' in url or url.endswith('/browser-native-application-worker.js'))], requests


def main():
    with idle_file_transfer_server(game_chooser=True) as origin, sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=['--disable-gpu'])
        try:
            check(browser.new_page(), origin)
        finally:
            browser.close()
    print(json.dumps({'chooserAndBookmark': 'passed', 'crossGameResetIsolation': 'passed'}))


if __name__ == '__main__':
    main()
