"""Test server adapters for one opt-in pose packet pair. No deployed module changes."""
from pathlib import Path
import time

def source(path, root, web):
    if path == '/pose-packet-fixture.mjs':
        return (root/'tests/petz/pose-packet-fixture.mjs').read_bytes()
    if path not in ('/petz/browser-frame-producer.js', '/petz/browser-ballz-pose-drawer.js'):
        return None
    text = (web/path[1:]).read_text(encoding='utf-8')
    def replace(old, new):
        nonlocal text
        if text.count(old) != 1:
            raise ValueError('Pose collector hook changed: ' + old)
        text = text.replace(old, new)
    if path.endswith('producer.js'):
        replace("const job={k:'job',...part,", "const job={k:'job',...part,captureActor:actor.execution.field3694&65535,")
    else:
        text = """import {createPosePacketRecorder} from '/pose-packet-fixture.mjs';
const capture=self.posePacketCapture=createPosePacketRecorder();
function observe(work){if(!self.posePacketError)try{work();}catch(e){self.posePacketError=String(e);}}
""" + text
        replace('learn(p,job.learned);', 'learn(p,job.learned);observe(()=>capture.learn(job.pet,job.learned));')
        replace('learn(p,message);', 'learn(p,message);observe(()=>capture.learn(message.pet,message));')
        replace('pets.delete(message.pet);','pets.delete(message.pet);observe(()=>capture.forget(message.pet));')
        replace("counts.verified++;","counts.verified++;observe(()=>capture.verified(job));")
    return text.encode('utf-8')

def collect(session, native, observation, folder, name):
    # name: the sow's (the check's built sow); the packets are of her and the piglet she carries.
    deadline=time.monotonic()+60
    selected=None
    while time.monotonic()<deadline:
        session.check()
        worker=next((w for w in session.page.workers if '/petz/browser-ballz-pose-worker.js' in w.url),None)
        if worker is not None:
            error=worker.evaluate('()=>self.posePacketError??null')
            if error:
                raise ValueError(error)
            if selected is None:
                pets=native(session.page, observation)['pets']
                mother=next((p for p in pets if p['name']==name and p['inArea']),None)
                child=next((p for p in pets if mother and p['inArea'] and p['carriedById']==mother['id']),None)
                if child:
                    selected=[mother['id'],child['id']]
                    worker.evaluate('ids=>self.posePacketCapture.select(ids)', selected)
            if selected and worker.evaluate('ids=>ids.every(id=>self.posePacketCapture.has(id))',selected):
                for role,actor in zip(('mother','piglet'),selected):
                    packet=worker.evaluate('id=>self.posePacketCapture.take(id)',actor)
                    with (folder/(role+'.json')).open('x',encoding='utf-8') as out:
                        out.write(packet)
                return selected
        session.page.wait_for_timeout(250)
    raise AssertionError(f'No matching verified sow/piglet checkpoints within 60 seconds; selected={selected}')
