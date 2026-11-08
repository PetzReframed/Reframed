"""Read-only conditional setup policy; all samples share the installation deadline."""
class SetupIncomplete(Exception): pass

class SetupBranch:
    def __init__(self, start):
        self.start=start
        self.call_required=None
        self.call_issued=False
        self.stable=0
        self.last_tick=None

    def sample(self, trace, elapsed):
        assert not trace.get('error') and not trace.get('overflow'), trace
        row=trace.get('current')
        assert row is not None, 'Missing calling setup snapshot'
        now=row['tick']
        if now-self.start>100 or elapsed>15:
            raise SetupIncomplete('Conditional setup exceeded100updates/15seconds')
        assert now>=self.start and (self.last_tick is None or now>=self.last_tick), 'Setup tick regressed'
        ready=row.get('reason') is None and row['caseClear'] and not row['held']
        if self.call_required is None:self.call_required=not ready
        if now!=self.last_tick:
            self.stable=self.stable+1 if ready else 0
            self.last_tick=now
        elif not ready:self.stable=0
        if self.stable<2:return False
        if not self.call_required:return True
        moved=any(r.get('goal28') and r.get('rect')!=prev.get('rect') and any(e['tick']<=r['tick'] and e['empty'] and e['cursor'] for e in trace['events']) for prev,r in zip(trace['rows'],trace['rows'][1:]))
        return self.call_issued and moved and 28 in trace['goals'] and any(e['empty'] and e['cursor'] for e in trace['events'])

    def issue_call(self):
        assert self.call_required and not self.call_issued, 'Only one initially required public call is allowed'
        self.call_issued=True
        self.stable=0
        # Keep last_tick and start: a pre-call sample cannot count again after input.
