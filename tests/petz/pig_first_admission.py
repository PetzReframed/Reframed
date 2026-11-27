"""Read-only page observations for the first public Pick A Pet command."""

# Playwright may wait for actionability. Start at the row click itself, before
# the command handler, so that wait is outside the observation.
ARM = """row=>{
 const key=Symbol.for('petz-check.first-admission'), r=entryModule.applicationSession.runtime;
 const probe={};window[key]=probe;
 function clicked(event){
   if(!event.composedPath().includes(row))return;
   document.removeEventListener('click',clicked,true);
   probe.click=performance.now();
   probe.before=r.rateCounters().frames;
   const sample=()=>{
     const frames=r.rateCounters().frames;
     if(frames>probe.before){probe.next={time:performance.now(),frames};return;}
     if(performance.now()-probe.click<5000)probe.raf=requestAnimationFrame(sample);
   };
   probe.raf=requestAnimationFrame(sample);
 }
 document.addEventListener('click',clicked,true);
 probe.close=()=>{document.removeEventListener('click',clicked,true);cancelAnimationFrame(probe.raf);};
}"""
FINISH = """()=>{
 const key=Symbol.for('petz-check.first-admission'),probe=window[key];
 if(!probe)return null;
 probe.close();delete window[key];
 return {click:probe.click??null,before:probe.before??null,next:probe.next??null};
}"""

def window_summary(start, end):
    return {'milliseconds': end['time'] - start['time'],
            'newContentFrames': end['frames'] - start['frames'],
            'nativeUpdates': end['ticks'] - start['ticks']}

def writable(pet):
    # The current probe reads +39a8. An older row without that word cannot
    # establish that this actor is the selected writable pet.
    flags = pet.get('flags')
    return type(flags) is int and (flags & 0x200) == 0

def writable_subject(pet, name):
    return pet['name'] == name and writable(pet)

def resident(pet):
    return writable(pet) and pet['inArea'] and pet['state'] not in (13, 14, 15, 16)

def resident_pet(snapshot, name, subject_id=None):
    # Same conditions as native_case_admission_browser.WAITING. A Case-hosted
    # actor can already report the current Area while still behind the Door.
    return next((pet for pet in snapshot['pets'] if pet['name'] == name
                 and (subject_id is None or pet.get('id') == subject_id)
                 and resident(pet)), None)

def carried_pose_pair(snapshot, name, subject_id):
    mother = resident_pet(snapshot, name, subject_id)
    if mother is None:
        return None
    for child in snapshot['pets']:
        if child['id'] != subject_id and child['carriedById'] == subject_id and resident(child):
            return [subject_id, child['id']]
    return None

def steady_residency(before, samples, after, admission, name):
    """Validate the actual rate-window boundaries as well as its periodic observations."""
    observations = [('start', before)]
    observations.extend((f'sample-{i}', sample['native']) for i, sample in enumerate(samples))
    observations.append(('end', after))
    failures = []
    subject_id, scene = admission['resident']['id'], admission['scene']
    for label, snapshot in observations:
        if snapshot['scene'] != scene or resident_pet(snapshot, name, subject_id) is None:
            failures.append(label)
    return {'subjectId': subject_id, 'scene': scene, 'observations': len(observations),
            'failedObservations': failures, 'confirmed': bool(samples) and not failures}

def finish_attempt(probe, page, resident):
    if not probe or probe['click'] is None:
        raise AssertionError('Pick A Pet menu row did not receive its public click')
    click = probe['click']
    first = probe['next']
    return {'clickPageMs': click, 'framesAtClick': probe['before'],
            'firstObservedNewContentMs': first['time'] - click if first else None,
            'framesAtFirstObservation': first['frames'] if first else None,
            'residentObservedMs': page['time'] - click if resident else None,
            'resident': resident, 'pageAtEnd': page}
