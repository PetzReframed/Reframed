"""Render actual native COM buffer PCM through Edge OfflineAudioContext."""
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49327'
def main():
    def route(request):
        path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
        if path=='/': request.fulfill(content_type='text/html',body='<button>Activate audio</button>');return
        file=ROOT/path.lstrip('/')
        if path.startswith(('/web/','/tests/')) and file.is_file(): request.fulfill(content_type='text/javascript',body=file.read_text('utf-8'))
        else: request.fulfill(status=404,body='Missing test resource')
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',headless=True)
        page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
        result=page.evaluate('''async()=>{
          const {renderAudioCase,renderNativeMixer}=await import('/tests/petz/browser-audio-fixture.mjs');
          const cases=[];
          for(const bits of [8,16])for(const channels of [1,2]){
            const samples=bits===8?[0,64,128,255]:[-32768,-16384,0,32767];
            cases.push(await renderAudioCase(new OfflineAudioContext(2,128,22050),{bits,channels,samples}));
          }
          const attenuated=await renderAudioCase(new OfflineAudioContext(2,128,22050),{samples:Array(64).fill(16384),volume:-2000,pan:2000});
          const loop=await renderAudioCase(new OfflineAudioContext(2,128,22050),{samples:Array(32).fill(8192),loop:true});
          const native=await renderNativeMixer(new OfflineAudioContext(2,128,22050));return {cases,attenuated,loop,native};
        }''')
        for index,case in enumerate(result['cases']):
            for channel in range(2):
                expected=case['decoded'][channel%len(case['decoded'])]
                assert all(abs(a-b)<1e-6 for a,b in zip(case['rendered'][channel],expected)),case
                assert all(abs(x)<1e-6 for x in case['rendered'][channel][len(expected):]),case
            assert not case['playing'] and case['notification']==0,case
            assert case['diagnostics']=={'interfaces':0,'comInitializations':0},case
        native=result['native'];assert native['valid']==1 and native['count']==1 and native['stack']==0,native
        assert native['diagnostics']=={'interfaces':0,'comInitializations':0},native
        assert all(abs(x-.005)<1e-6 for x in native['channels'][0][:64]),native
        assert all(abs(x-.05)<1e-6 for x in native['channels'][1][:64]),native
        a=result['attenuated']
        assert all(abs(x-.005)<1e-6 for x in a['rendered'][0][:64]),a
        assert all(abs(x-.05)<1e-6 for x in a['rendered'][1][:64]),a
        loop=result['loop'];assert loop['playing'] and loop['notification']==258,loop
        assert all(abs(x-.25)<1e-6 for channel in loop['rendered'] for x in channel),loop
        # A genuine activated AudioContext also owns and schedules a real source.
        page.evaluate('''async()=>{const {setupAudio}=await import('/tests/petz/browser-audio-fixture.mjs');window.audioFixture=setupAudio(new AudioContext(),{samples:Array(2205).fill(0)});document.querySelector('button').onclick=async()=>{await audioFixture.platform.resume();audioFixture.invoke(audioFixture.buffer,0x30,0,0,1);window.audioStarted=true;};}''')
        page.click('button');page.wait_for_function('window.audioStarted===true')
        live=page.evaluate('''()=>{const f=audioFixture;const playing=f.platform.inspect(f.buffer).playing;f.cleanup();return {playing,diagnostics:f.platform.diagnostics()};}''')
        assert live=={'playing':True,'diagnostics':{'interfaces':0,'comInitializations':0}},live
        browser.close()
        print('Edge audio: six real offline PCM render cases, gain/pan, loop, completion events, and activated live AudioContext ownership passed.')
if __name__=='__main__':main()
