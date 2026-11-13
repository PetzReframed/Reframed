"""Load on demand changes no game state (main runtime, virtual time).

The Application startup case (check_browser_application_startup.py) travels to a room at update --at, once with
every file loaded before the start (delivery all) and once with rooms on demand (delivery rooms: the room's byte
files are fetched in the update that builds it, the world held meanwhile; web/native-asset-store.js). Every
update's checkpoint (the Shell tick, the native RNG draws, the hash of every actor's bytes, the actor tables and the
display hash) must be identical between the two runs, and so must the final display, the RNG state, the frame
publications and the scene reached. The rooms run must have started without the room's files and waited for them;
a read of a row that is not loaded would have thrown (the registry's deferred row), so a run that ends is also the
proof that no missing byte was read.
usage: python -m tests.check_browser_asset_delivery_equivalence --updates 60 --at 20 --scene Kitchen"""
import argparse,json,tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from petz.import_assets import load_project_assets
from petz.native_application_resources import application_startup_payload
from petz.native_font_resources import native_font_resource_packet
from petz.native_application_bundle import export_application_bundle
from check_browser_application_startup import run_startup


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--updates',type=int,default=60,choices=range(2,1001),metavar='2..1000')
    parser.add_argument('--at',type=int,default=20)
    parser.add_argument('--scene',default='Kitchen')
    arguments=parser.parse_args()
    assert 0<arguments.at<arguments.updates-1,arguments.at
    with tempfile.TemporaryDirectory(prefix='petz-delivery-bundle-') as directory:
        store=load_project_assets();ids=[next(k for k,v in store.breeds.items() if v[1].name==name) for name in ['Alley Cat.cat','Dalmatian.dog']]
        bundle=Path(directory);manifest=export_application_bundle(application_startup_payload(store,breed_ids=ids,fonts=native_font_resource_packet(splash=True,banner=True)),bundle)
        assert any(row['name']=='@heads' for row in manifest['bytes']['files']),'the bundle has no head-row copies'
        room='Area/'+arguments.scene+'.env'
        assert any(row['name']==room for row in manifest['bytes']['files']),room
        rows={}
        for delivery in ('all','rooms'):
            result=run_startup(arguments.updates,True,False,bundle,travel={'at':arguments.at,'scene':arguments.scene,'report':False},trace=True,delivery=delivery)
            rows[delivery]={'trace':result['functionalTrace'],'display':result['finalDisplay']['hash'],'random':result['random'],'tick':[result['initialTick'],result['finalTick']],
                            'publications':result['publications'],'updates':result['updates'],'scene':result['travel']['scene']}
            assets=result['assets']
            print(json.dumps({'delivery':delivery,**{k:v for k,v in rows[delivery].items() if k!='trace'},'checkpoints':len(result['functionalTrace']),
                              'assets':assets and {k:assets[k] for k in ('mode','gates','waits','waitedMs','pending')}}),flush=True)
            assert result['travel']['scene']==arguments.scene,result['travel']
            if delivery=='all':
                assert assets is None,assets
            else:
                assert assets['mode']=='rooms' and assets['waits']>=1 and room in assets['ledger'] and not assets['violations'],assets
                assert any(name.startswith('Area/') for name in assets['pending']),'every room was loaded: nothing was deferred'
        a,b=rows['all'],rows['rooms']
        assert len(a['trace'])==len(b['trace'])==arguments.updates+1,(len(a['trace']),len(b['trace']))
        # The heap numbers pointer tokens in the order they are first asked for, and the rooms run's task path asks in
        # another order: raw actor bytes (`hash`, `each`) may differ in token values only. `canonical` renames tokens by
        # first appearance, so it is equal exactly when actor memory is the same up to that renaming.
        differing={};tokens=[]
        for index,(x,y) in enumerate(zip(a['trace'],b['trace'])):
            for key in x:
                if x[key]!=y[key]:
                    parts=[part for part in x[key] if x[key][part]!=y[key][part]] if isinstance(x[key],dict) else []
                    if key=='actors' and set(parts)<={'hash','each'}:
                        tokens.append(index);continue
                    if key=='actors' and 'each' in parts and 'who' not in differing:differing['who']=[[p,q] for p,q in zip(x[key]['each'],y[key]['each']) if p!=q][:6]
                    differing.setdefault(key+':'+','.join(parts),[]).append(index)
        assert not differing,'delivery rooms differs from all at updates: '+json.dumps(differing)[:2000]
        for key in ('display','random','tick','publications','updates','scene'):
            assert a[key]==b[key],(key,a[key],b[key])
        print(json.dumps({'equivalent':True,'updates':arguments.updates,'scene':arguments.scene,'checkpoints':len(a['trace']),'pointerNumberingDiffersAtUpdates':len(tokens)}))


if __name__=='__main__':
    main()
