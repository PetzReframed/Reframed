"""Load on demand changes no game state: byte for byte (main runtime, virtual time).

The Application startup case (check_browser_application_startup.py) plays one session twice: once with every file
loaded before the start (delivery all) and once with rooms on demand (delivery rooms: a room's byte files are
fetched in the update that builds it, the world held meanwhile; web/petz/native-asset-store.js). A bundle whose rooms
travel as JPEG XL forms is played three times: delivery all then also holds the world at a room's first entry (its
form is rebuilt there), and delivery shadow (every file loaded and rebuilt before the start) is the reference. The session starts
without pets (the game moves to the Adoption Center, where strays come and go) and travels to each room of --route
at its update. After every update the two runs must agree on the Shell tick, the native RNG draws, the hash of every
actor's bytes as they are (pointer tokens included), the total actor bytes and the display hash; every --every
updates also on each actor's own hash and the actor tables. The final display, RNG state, frame publications and
scene must agree. The rooms run must have started without the rooms' files and waited for each; a read of a row
that is not loaded would have thrown (the registry's deferred row, the filesystem's deferred file), so a run that
ends is also the proof that no missing byte was read.
Two things make the comparison exact. The fixture answers the intro pages and message boxes itself, at update
boundaries (answer_dialogs): a Playwright click comes at a real-time moment and moves the pointer, so the cursor
sprite would move at another update in every run. And a refresh checkpoint hands its pointer numbers back
(web/shared/native-runtime-memory.js scratchTokens): a room wait shifts when checkpoints run, which must not renumber the
pointers the game stores afterwards. A pet made in the session (a room's host) takes its GUID from UuidCreate,
which is random in every run: the fixture seeds it (seeded_uuids).
`canonical` (pointer tokens renamed by first appearance) is a diagnostic only: when the raw hashes differ and the
canonical ones agree, the two runs probably differ in pointer numbering, which is a failure.
usage: python -m tests.petz.check_browser_asset_delivery_equivalence [--updates 3000] [--route "300:Arabia,1300:Wild West,2300:Kitchen"] [--bundle DIR]"""
import argparse,json,tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from check_browser_application_startup import run_startup

ROOT=Path(__file__).resolve().parents[2]


def small_bundle(directory):
    """A bundle of this tree's assets with two breeds (a faster export than the whole game)."""
    from server.petz.import_assets import load_project_assets
    from server.petz.native_application_resources import application_startup_payload
    from server.petz.native_font_resources import native_font_resource_packet
    from server.petz.native_application_bundle import export_application_bundle
    from tools.petz.bundle_jxl import tree_pictures
    store=load_project_assets();ids=[next(k for k,v in store.breeds.items() if v[1].name==name) for name in ['Alley Cat.cat','Dalmatian.dog']]
    # As shipped: the byte files that hold the tree's pictures as their JPEG XL forms.
    export_application_bundle(application_startup_payload(store,breed_ids=ids,fonts=native_font_resource_packet(splash=True,banner=True)),directory,pictures=tree_pictures(ROOT/'resources/petz'))
    return directory


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--updates',type=int,default=3000)
    parser.add_argument('--route',default='300:Arabia,1300:Wild West,2300:Kitchen',help='update:room, ...: the rooms the session travels to')
    parser.add_argument('--every',type=int,default=100,help='updates between per-actor rows')
    parser.add_argument('--bundle',type=Path,default=None,help='a bundle directory (default: build/resources/petz/native-application; "small" exports one with two breeds)')
    arguments=parser.parse_args()
    route=[(int(at),scene.strip()) for at,scene in (step.split(':',1) for step in arguments.route.split(','))]
    assert route and all(0<at<arguments.updates-1 for at,_ in route) and [at for at,_ in route]==sorted({at for at,_ in route}),route
    assert 2<=arguments.updates<=20000 and arguments.every>=1,arguments
    with tempfile.TemporaryDirectory(prefix='petz-delivery-bundle-') as directory:
        bundle=small_bundle(Path(directory)) if str(arguments.bundle)=='small' else arguments.bundle or ROOT/'build'/'resources'/'petz'/'native-application'
        manifest=json.loads((bundle/'manifest.json').read_text(encoding='utf-8'));names={row['name'] for row in manifest['bytes']['files']}
        assert '@heads' in names,'the bundle has no head-row copies'
        files=['Area/'+scene+'.env' for _,scene in route]
        assert all(name in names for name in files),files
        travel={'at':route[0][0],'scene':route[0][1],'report':False,'then':[{'at':at,'scene':scene} for at,scene in route[1:]]}
        # With JPEG XL forms, delivery all also waits at a room's first entry (its form is rebuilt then): shadow, which
        # loads every file before the start and holds nothing, is then the reference both are compared with.
        forms={row['name'] for row in manifest['bytes']['files'] if 'jxl' in row}
        deliveries=('shadow','all','rooms') if forms else ('all','rooms')
        rows={}
        for delivery in deliveries:
            result=run_startup(arguments.updates,True,False,bundle,travel=travel,trace=arguments.every,delivery=delivery,timeout=120000+arguments.updates*600,echo=False,answer_dialogs=True,seeded_uuids=True)
            rows[delivery]={'trace':result['functionalTrace'],'display':result['finalDisplay']['hash'],'random':result['random'],'tick':[result['initialTick'],result['finalTick']],
                            'publications':result['publications'],'updates':result['updates'],'scene':result['travel']['scene'],'dialogs':result['dialogs'],'warnings':result['warnings']}
            assets=result['assets'];tables=[row['actors']['tables'] for row in result['functionalTrace'] if 'tables' in row['actors']]
            print(json.dumps({'delivery':delivery,**{k:v for k,v in rows[delivery].items() if k!='trace'},'checkpoints':len(result['functionalTrace']),'seconds':round(result['loopElapsedMilliseconds']/1000),
                              'actors':[len(result['functionalTrace'][0]['actors'].get('each',[])),max(sum(census.values()) for census in tables)],
                              'assets':assets and {k:assets[k] for k in ('mode','gates','waits','waitedMs')}}),flush=True)
            assert result['travel']['scene']==route[-1][1],result['travel']
            if delivery=='shadow':
                assert assets['mode']=='shadow' and not assets['violations'],assets
            elif delivery=='all' and not forms:
                assert assets is None,assets
            else:
                assert assets['mode']==delivery and assets['waits']>=len(set(files)) and all(name in assets['ledger'] for name in files) and not assets['violations'],assets
                assert any(name.startswith('Area/') for name in assets['pending']),'every room was loaded: nothing was deferred'
        a=rows[deliveries[0]]
        for other in deliveries[1:]:
            b=rows[other]
            assert len(a['trace'])==len(b['trace'])==arguments.updates+1,(len(a['trace']),len(b['trace']))
            differing={};numbering=[]
            for index,(x,y) in enumerate(zip(a['trace'],b['trace'])):
                for key in x:
                    if x[key]!=y.get(key):
                        parts=sorted(part for part in x[key] if x[key][part]!=y[key].get(part)) if isinstance(x[key],dict) and isinstance(y.get(key),dict) else []
                        if key=='actors' and 'canonical' not in parts and 'bytes' not in parts and 'tables' not in parts:
                            numbering.append(index)
                        if key=='actors' and 'each' in parts and 'who' not in differing:differing['who']=[index,[[p,q] for p,q in zip(x[key]['each'],y[key]['each']) if p!=q][:6]]
                        differing.setdefault(key+':'+','.join(parts),[]).append(index)
            summary={key:([value[0],value[-1],len(value)] if key!='who' else value) for key,value in differing.items()}
            assert not differing,'delivery %s differs from %s (first update, last update, count per part): '%(other,deliveries[0])+json.dumps(summary)[:3000]+(
                ' ; at %d updates the actor bytes differ only in pointer numbering (first %d)'%(len(numbering),numbering[0]) if numbering else '')
            for key in ('display','random','tick','publications','updates','scene','dialogs','warnings'):
                assert a[key]==b[key],(other,key,a[key],b[key])
        print(json.dumps({'identical':True,'deliveries':deliveries,'updates':arguments.updates,'route':route,'checkpoints':len(a['trace'])}))


if __name__=='__main__':
    main()
