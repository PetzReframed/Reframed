"""Render native PCM buffers in Chromium or Edge and verify playback after user activation."""
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
if __package__:
    from .audio_probe import open_audio_page
    from .web_probe import browser_channel
else:
    from audio_probe import open_audio_page
    from web_probe import browser_channel
ORIGIN='http://127.0.0.1:49327'
def main():
    channel = browser_channel(__doc__)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel=channel,headless=True)
        page=browser.new_page();open_audio_page(page,ORIGIN)
        result=page.evaluate('''async()=>{
          const {renderAudioCase,renderNativeMixer,renderWoolScratchCue}=await import('/tests/petz/browser-audio-fixture.mjs');
          const cases=[];
          for(const bits of [8,16])for(const channels of [1,2]){
            const samples=bits===8?[0,64,128,255]:[-32768,-16384,0,32767];
            cases.push(await renderAudioCase(new OfflineAudioContext(2,128,22050),{bits,channels,samples}));
          }
          const attenuated=await renderAudioCase(new OfflineAudioContext(2,128,22050),{samples:Array(64).fill(16384),volume:-2000,pan:2000});
          const loop=await renderAudioCase(new OfflineAudioContext(2,128,22050),{samples:Array(32).fill(8192),loop:true});
          const native=await renderNativeMixer(new OfflineAudioContext(2,128,22050));
          const wool=await renderWoolScratchCue(new OfflineAudioContext(2,128,22050));
          return {cases,attenuated,loop,native,wool};
        }''')
        for output in [*(case['rendered'] for case in result['cases']), result['attenuated']['rendered'],
                       result['loop']['rendered'], result['native']['channels'], result['wool']['channels']]:
            assert [len(channel) for channel in output] == [128, 128]
        assert len(result['cases']) == 4
        for index,case in enumerate(result['cases']):
            samples = [-1, -.5, 0, 127/128 if index < 2 else 32767/32768]
            channels = 1 + index % 2
            assert case['decoded'] == [samples[ch::channels] for ch in range(channels)], case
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
        wool=result['wool']
        assert (wool['beforeCue'],wool['count'],wool['draws'])==(0,1,1),wool
        assert wool['requests']==['TXT/SOUNDS_POST_W1','WAV/SCRATCH-7'],wool
        assert wool['played']==[r'\Authored\Wool\scratch-7.wav'],wool
        expected_scratch=[.25]*16+[-.5]*16+[.5]*16+[-.25]*16+[0]*64
        assert all(abs(actual-expected)<1e-6 for channel in wool['channels'] for actual,expected in zip(channel,expected_scratch)),wool
        assert wool['diagnostics']=={'interfaces':0,'comInitializations':0},wool
        assert wool['stack']=={'frames':0,'bytes':0},wool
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
        print('Browser audio: offline PCM, gain/pan, loop, Wool post scratch cue, completion events, and activated live AudioContext ownership passed.')
if __name__=='__main__':main()
