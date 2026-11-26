"""Read-only conditional setup policy. Each window, from the installation or from a public call, is bounded at 100
updates / 15 seconds; a pet that has not answered a call when its window ends is called again, as a player would,
at most MAX_CALLS times in all. After the last window the setup stops incomplete with the calls listed."""
MAX_CALLS=3


class SetupIncomplete(Exception): pass

class SetupBranch:
    def __init__(self, start):
        self.start=start
        self.window=start
        self.call_required=None
        self.calls=[]
        self.stable=0
        self.last_tick=None

    @property
    def call_issued(self):
        return bool(self.calls)

    def over(self, trace, elapsed):
        return trace['current']['tick']-self.window>100 or elapsed>15

    def call_again_due(self, trace, elapsed):
        """The pet has not answered the last call within its window, and a call is left."""
        return bool(self.call_required and self.calls and len(self.calls)<MAX_CALLS and trace.get('current') and self.over(trace, elapsed))

    def sample(self, trace, elapsed):
        assert not trace.get('error') and not trace.get('overflow'), trace
        row=trace.get('current')
        assert row is not None, 'Missing calling setup snapshot'
        now=row['tick']
        if self.over(trace, elapsed):
            raise SetupIncomplete('Conditional setup exceeded100updates/15seconds'+(f' after {len(self.calls)} calls at ticks {self.calls}' if self.calls else ''))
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
        assert self.call_required and len(self.calls)<MAX_CALLS, f'At most {MAX_CALLS} public calls, and only when one is required'
        tick=self.last_tick if self.last_tick is not None else self.start
        self.calls.append(tick)
        self.window=tick
        self.stable=0
        # Keep last_tick: a pre-call sample cannot count again after input.
