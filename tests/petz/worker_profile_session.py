"""Send profiler commands to the dedicated Chromium worker that runs the Application."""
import json
import time


class WorkerProfileSession:
    def __init__(self, cdp, worker_url, wait):
        self.cdp = cdp
        self.wait = wait
        self.sequence = 0
        self.reply = None
        targets = cdp.send('Target.getTargets')['targetInfos']
        matches = [t for t in targets if t['type'] == 'worker' and t['url'] == worker_url]
        if len(matches) != 1:
            raise ValueError(f'Expected one Application worker CDP target, found {len(matches)}.')
        self.session = cdp.send('Target.attachToTarget', {'targetId': matches[0]['targetId'], 'flatten': False})['sessionId']
        cdp.on('Target.receivedMessageFromTarget', self.receive)

    def receive(self, event):
        if event['sessionId'] == self.session:
            message = json.loads(event['message'])
            if message.get('id') == self.sequence:
                self.reply = message

    def send(self, method, params=None):
        self.sequence += 1
        self.reply = None
        command = {'id': self.sequence, 'method': method, 'params': params or {}}
        self.cdp.send('Target.sendMessageToTarget', {'sessionId': self.session, 'message': json.dumps(command)})
        deadline = time.monotonic() + 10
        while self.reply is None:
            if time.monotonic() >= deadline:
                raise TimeoutError(f'No Application worker reply to {method}.')
            self.wait(25)
        reply, self.reply = self.reply, None
        if 'error' in reply:
            raise RuntimeError(f"Application worker {method} failed: {reply['error']}")
        return reply['result']

    def detach(self):
        try:
            self.cdp.send('Target.detachFromTarget', {'sessionId': self.session})
        finally:
            self.cdp.detach()
