from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
INPUTS=['check_browser_native_haunted_hourly_moved.py', 'native_haunted_hourly_moved_source.py', 'native_haunted_hourly_moved_oracle.py', 'native_haunted_hourly_moved_setup.py', 'test_native_haunted_hourly_moved_source.py', 'test_native_haunted_hourly_moved_oracle.py', 'test_native_haunted_hourly_moved_setup.py', 'native-haunted-hourly-moved-fixture.mjs', 'native-haunted-hourly-moved-observer.mjs', 'native-haunted-hourly-moved-calendar.mjs', 'native-haunted-hourly-moved-observer.test.mjs']
SERVED_INPUTS={'fixture.mjs': 'native-haunted-hourly-moved-fixture.mjs', 'observer.mjs': 'native-haunted-hourly-moved-observer.mjs', 'calendar.mjs': 'native-haunted-hourly-moved-calendar.mjs'}

def sources():
    result={}
    name='native-haunted-mansion-lifecycle.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8')
    pairs=[(' function hourly(area){',' function hourly(area){return observeHourly(world,area,()=>originalHourly(area));}\n function originalHourly(area){'),('const q=toyVirtual(toy,0x34,v.record(0,8));return[q.field0,q.field4];','const q=toyVirtual(toy,0x34,v.record(0,8));observePoint(world,area,toy,q);return[q.field0,q.field4];')]
    for old,new in pairs:
        assert body.count(old)==1,(name,old);body=body.replace(old,new)
    result[name]="import {observeHourly,observePoint} from '/__gift/fixture.mjs';\n"+body
    name='browser-system-time.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');old='const getLocalTime=bytes=>writeTime(bytes,false),getSystemTime=bytes=>writeTime(bytes,true);';assert body.count(old)==1
    result[name]="import {localTime} from '/__gift/calendar.mjs';\n"+body.replace(old,'const getLocalTime=bytes=>localTime(bytes,()=>writeTime(bytes,false)),getSystemTime=bytes=>writeTime(bytes,true);')
    name='browser-native-application.js';body=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf8');old='if(result.captured)worldCheckpoint.accept();';assert body.count(old)==1
    result[name]="import {observeCheckpoint} from '/__gift/fixture.mjs';\n"+body.replace(old,old+"if(result.captured)observeCheckpoint(world,()=>optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));")
    from tests.petz.check_browser_native_haunted_inventory import observed_upgrade_loader
    result['native-host-saved-objects.js']=observed_upgrade_loader().decode()
    return result
