"""Exercise the actual browser observer across probe, performance and reward."""
import json
from pathlib import Path
import subprocess
import unittest

from tests.petz.check_browser_native_healthy_treats import OBSERVE, waiting_for_gesture


class HealthyTreatObserverTests(unittest.TestCase):
    def test_shake_stops_on_recorded_interruption_before_a_session_arrives(self):
        # Main trace: waiting at199, investigating at203, session3 only at307.
        # Feed those checkpoints through the same decision used inside the burst.
        checkpoints = [
            dict(tick=199, goal=102, plan=103, phase=9, session=-1),
            dict(tick=203, goal=47, plan=42, phase=1, session=-1),
            dict(tick=307, goal=47, plan=42, phase=1, session=3),
        ]
        reached = []
        for checkpoint in checkpoints:
            reached.append(checkpoint['tick'])
            if not waiting_for_gesture(checkpoint):
                break
        self.assertEqual(reached, [199, 203])
        self.assertFalse(waiting_for_gesture(dict(goal=102, plan=103, phase=13, session=-1)))
        self.assertFalse(waiting_for_gesture(dict(goal=102, plan=103, phase=9, session=2)))
        self.assertTrue(waiting_for_gesture(dict(goal=102, plan=103, phase=9, session=-1)))

    def test_probe_is_not_performance_and_actual_reward_is_recorded(self):
        root = Path(__file__).parents[2]
        node = root / '.venv/Lib/site-packages/playwright/driver/node.exe'
        script = r'''
const observe = eval(SOURCE);
const target = {}, cursor = {}, info = new Uint8Array(0x9b0);
const table = new DataView(info.buffer);
// Selected row6 from the saved worker lesson: plan102/action547, weight10.
for(const [i,value] of [102,547,-1,-1,10].entries())table.setInt32(0x50+6*20+i*4,value,true);
const goal = {field4:102,field3c:1,field38:99,field14:target,field24:cursor,
  field28:547,field40:{field4:102,field38:0}};
const actor = {execution:{field3694:3000,field4b64:info,field3e24:0,field3e28:2,
  field3e2c:0,field3d50:{field14:[goal]}}};
const banners = new Uint8Array(15*576), shown = new Uint8Array(576);
banners.fill(14,14*576);shown.fill(14);
let tick=1743;
cursor.execution={field3cc0:-1};
const world={global66a338:cursor,global66a240:{execution:{field3650:banners}},
  global647d28:shown,getShlGlobals:()=>({field368:tick}),dispatchWorldSpriteUpdateTask:function*(){}};
const manager={actors:[actor],actorCount:1},heap={token:v=>v===target?123:null,
  bytes:(v,offset,length)=>v.subarray(offset,offset+length)};
const G={},R={owners:{world,manager,heap}};
observe(R,null,G,123);
const update=()=>{for(const ignored of world.dispatchWorldSpriteUpdateTask(actor,actor,8)){};};
update();
if(G.healthyLesson.performed.length)throw Error('Selection probe counted as performance');
goal.field3c=4;goal.field40.field38=1;tick=1744;update();
if(G.healthyLesson.performed.length!==1)throw Error('Actual performance missing');
table.setInt32(0x50+6*20+16,40,true);tick=1746;update();
const reward=G.healthyLesson.reward;
if(!reward||!reward.banner||reward.before[4]!==10||reward.after[4]!==40)throw Error('Reward evidence missing');
'''.replace('SOURCE', json.dumps(OBSERVE), 1)
        result = subprocess.run([str(node), '--input-type=module', '-e', script],
                                cwd=root, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
