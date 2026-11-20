"""Render master/category gain through real native DirectSound PCM and WebAudio."""
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49339'


def main():
    def route(request):
        path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
        if path=='/':request.fulfill(content_type='text/html',body='<title>Sound output check</title>');return
        file=ROOT/path.lstrip('/')
        if path.startswith(('/web/','/tests/')) and file.is_file():request.fulfill(content_type='text/javascript',body=file.read_text('utf-8'))
        else:request.fulfill(status=404,body='Missing test resource')
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',headless=True)
        try:
            page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
            cases=page.evaluate('''async()=>{
              const {createBrowserSoundOutput,BROWSER_SOUND_CHANNELS}=await import('/web/petz/browser-sound-options.js');
              const {createBrowserRemoteAudioContext}=await import('/web/petz/browser-remote-audio.js');
              const {renderAudioCase}=await import('/tests/petz/browser-audio-fixture.mjs');
              const results=[];
              for(const remoteFacade of [false,true]){
                const variants=[...['master','masterMute'].map(mode=>({mode,category:null})),...BROWSER_SOUND_CHANNELS.flatMap(category=>['level','zero','mute'].map(mode=>({mode,category})))];
                for(const {mode,category}of variants){
                  const context=new OfflineAudioContext(2,128,22050),saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
                  const output=createBrowserSoundOutput(remoteFacade?createBrowserRemoteAudioContext(context):context,{storage});
                  // With selected bus nonzero all other buses are zero. The zero
                  // test reverses that, detecting accidental routing to any sibling.
                  const levels=Object.fromEntries(BROWSER_SOUND_CHANNELS.map(c=>[c.key,category?(mode==='level'?0:100):100]));
                  if(category)levels[category.key]=mode==='zero'?0:40;
                  const muted=['mute','masterMute'].includes(mode);output.setMaster({volume:25,muted,...levels});
                  const result=await renderAudioCase(output.context,{samples:Array(64).fill(16384),volume:-2000,pan:2000,...(category?{destination:output.destinationFor(category.id)}:{})});
                  const settings=output.snapshot(),stored=JSON.parse([...saved.values()][0]);output.dispose();
                  const restored=createBrowserSoundOutput(new OfflineAudioContext(2,128,22050),{storage}),reloaded=restored.snapshot();restored.dispose();
                  results.push({remoteFacade,mode,category:category?.id??null,result,settings,reloaded,stored,factor:muted||mode==='zero'?0:category?0.4:1});
                }
              }
              return results;
            }''')
            assert not errors,errors
            assert len(cases)==40
            categories={'pets','effects','ambience','music','interface','miniGames'}
            assert {c['category'] for c in cases if c['category']}==categories
            for case in cases:
                result=case['result'];assert result['diagnostics']=={'interfaces':0,'comInitializations':0},case
                assert case['settings']==case['reloaded'],case
                assert case['stored']=={'version':2,**case['settings']},case
                assert case['settings']['volume']==25 and len(case['settings'])==8,case
                assert result['decoded']==[[.5]*64],case
                for channel,base in enumerate([.00125,.0125]):
                    expected=base*case['factor']
                    assert all(abs(v-expected)<1e-7 for v in result['rendered'][channel][:64]),case
                    assert all(abs(v)<1e-7 for v in result['rendered'][channel][64:]),case
            print('PASS:40 real OfflineAudioContext PCM cases;6 isolated category buses/master/zero/mute, native volume/pan preserved, main/remote facade, v2settings reload, zero interfaces.')
        finally:browser.close()


if __name__=='__main__':main()
