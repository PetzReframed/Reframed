"""Exact Wild West-only gate wrappers; shared committed HostLoad observer reused."""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from tests.petz.native_arabia_host_gift_source import sources as persistence_sources


def lifecycle(text):
    def change(old,new):
        nonlocal text
        assert text.count(old)==1,old
        text=text.replace(old,new)
    change(' function* makeHostTask(area){',' function* makeHostTask(area){return yield*giftObserve(world,area,()=>makeHostOriginal(area));}\n function* makeHostOriginal(area){')
    change('area.flagc84=1;if(draw()%100>=50){f.release();return;}',"area.flagc84=1;const goalRoll=draw()%100;if(!giftGate(world,'goal',goalRoll,goalRoll<50)){f.release();return;}")
    change('let toy=null;if(draw()%100<20)toy=gift(admitted,NATIVE_WILD_WEST_HOST_GIFTS[draw()&1]);',"let toy=null;const giftRoll=draw()%100;if(giftGate(world,'gift',giftRoll,giftRoll<20)){const choiceDraw=draw();toy=gift(admitted,NATIVE_WILD_WEST_HOST_GIFTS[giftChoice(world,choiceDraw,choiceDraw&1)]);}")
    change('toyVirtual(toy,0x274,host);return toy;', 'toyVirtual(toy,0x274,host);giftAttachment(world,host,toy,ball);return toy;')
    change('token=projected;argsFrame.release();argsFrame=null;', 'token=projected;giftGoal(world,token,toy);argsFrame.release();argsFrame=null;')
    change(' function killHost(area){',' function killHost(area){return giftExit(world,area,()=>killHostOriginal(area));}\n function killHostOriginal(area){')
    return "import {observe as giftObserve,gate as giftGate,choice as giftChoice,goal as giftGoal,attachment as giftAttachment,exit as giftExit} from '/__westGift/control.mjs';\n"+text


def sources():
    # Reuse exact accepted non-room-specific checkpoint/HostLoad/ID remap wrappers.
    result=persistence_sources();del result['native-arabia-lifecycle.js']
    result={name.replace('__arabiaGift','__westGift'):text.replace('/__arabiaGift/','/__westGift/') for name,text in result.items()}
    result['native-wild-west-host.js']=lifecycle((ROOT/'web/petz/native-wild-west-host.js').read_text())
    result['__westGift/control.mjs']=(HERE/'native-wild-west-host-gift-control.mjs').read_text().replace("'../../web/","'/")
    result['__westGift/persistence.mjs']=(HERE/'native-wild-west-host-gift-persistence.mjs').read_text()
    return result
