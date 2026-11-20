"""Result gates for the bounded natural observer; capacity is never success."""
def classify(snapshot):
    if not snapshot or snapshot.get('error') or snapshot.get('nativeFault'):
        return 'failed'
    if snapshot.get('overflow') or snapshot.get('capacity'):
        return 'incomplete'
    if snapshot.get('proof'):
        return 'behavior-observed'
    return 'observing' if snapshot.get('enabled') else 'incomplete'

def final_status(current,snapshot):
    if current=='failed':return current
    result=classify(snapshot)
    if result in ('failed','incomplete'):return result
    return current
