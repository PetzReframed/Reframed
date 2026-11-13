"""Isolated CI crash-volume persistence; synthetic text only, no attachments."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ENV = {'PETZ_CRASH_REPORTS_ENABLED':'true','PETZ_CRASH_REPORTS_DIR':'/data/reports',
       'PETZ_CRASH_REPORT_MAX_BYTES':'8192','PETZ_CRASH_REPORT_MAX_FILES':'2',
       'PETZ_CRASH_REPORT_MAX_TOTAL_BYTES':'8192','PETZ_CRASH_SCREENSHOT_ENABLED':'false',
       'PETZ_CRASH_SAVED_DATA_ENABLED':'false'}
CODE='RF-C1000001'
def payload(size=6000,marker="seed"):
    header=f'Petz 5 Reframed error report\nCode: {CODE}\nError: synthetic deployment CI only\n'
    return {'code':CODE,'report':header+marker+'x'*max(0,size-len(header)-len(marker))}
def guard(config,project):
    if not re.fullmatch(r'petz-ci-[0-9]+-[0-9]+',project):
        raise ValueError('Only unique GitHub runtime CI projects are permitted')
    app=config['services']['app']
    for key,value in ENV.items():
        if str(app.get('environment',{}).get(key))!=value:raise ValueError('Unexpected CI report setting: '+key)
    mounts=[v for v in app.get('volumes',[]) if v.get('target')=='/data']
    if len(mounts)!=1 or mounts[0].get('type')!='volume' or mounts[0].get('source')!='reports_ci':
        raise ValueError('Dedicated reports_ci volume required')
    if config.get('volumes',{}).get('reports_ci',{}).get('name')!=project+'_reports_ci':
        raise ValueError('Report volume must belong to exact CI project')

def retained(before,after):
    if not before or before!=after:raise AssertionError('Stored report bytes changed across app recreation or rejection')

def validate_url(url):
    parts=urlsplit(url)
    if parts.scheme!='http' or parts.hostname not in ('127.0.0.1','localhost') or parts.username is not None or parts.password is not None or parts.path not in ('','/') or parts.query or parts.fragment:
        raise ValueError('Only credential-free loopback CI HTTP endpoint permitted')
    return parts

def upload(url,size,marker,status):
    parts=validate_url(url)
    origin=parts.scheme+'://'+parts.netloc
    request=Request(origin+'/api/crash-reports',data=json.dumps(payload(size,marker)).encode(),headers={'Content-Type':'application/json','Origin':origin})
    try:
        with urlopen(request,timeout=30) as answer:actual=answer.status;body=answer.read(8193)
    except HTTPError as error:
        actual=error.code;body=error.read(8193);error.close()
    if actual!=status or len(body)>8192:raise AssertionError(('Unexpected synthetic upload response',actual,status))
    return json.loads(body)

def guard_endpoint(config,parts):
    ports=config['services']['app'].get('ports',[])
    if not any(p.get('host_ip')=='127.0.0.1' and int(p.get('published',0))==(parts.port or 80) and int(p.get('target',0))==8081 for p in ports):
        raise ValueError('URL must match the isolated Compose app loopback publication')

def run(url,override):
    parts=validate_url(url)
    project=os.environ.get('COMPOSE_PROJECT_NAME','')
    compose=['docker','compose','-f','compose.yaml','-f',str(Path(override).resolve())]
    def command(args):return subprocess.run(args,check=True,capture_output=True,text=True,timeout=180).stdout
    config=json.loads(command(compose+['config','--format','json']));guard(config,project)
    guard_endpoint(config,parts)
    def container():
        ident=command(compose+['ps','-q','app']).strip()
        if not re.fullmatch(r'[a-f0-9]{12,64}',ident):raise AssertionError('One running app container required')
        info=json.loads(command(['docker','inspect',ident]))[0]
        if info['Config']['Labels'].get('com.docker.compose.project')!=project:raise AssertionError('Foreign app project')
        mounts=[m for m in info['Mounts'] if m['Destination']=='/data']
        if len(mounts)!=1 or mounts[0].get('Type')!='volume' or mounts[0].get('Name')!=project+'_reports_ci':raise AssertionError('Foreign report volume')
        return ident
    # Read only bounded synthetic report metadata, never bytes in command output.
    inspect_code=r"""import hashlib,json,os
from pathlib import Path
p=Path('/data/reports')
assert os.getuid()==10001
rows={}
for f in p.iterdir():
 if f.name=='.reports.lock':continue
 assert f.is_file() and not f.is_symlink() and f.suffix=='.log'
 assert len(rows)<2 and f.stat().st_size<=8192
 b=f.read_bytes();assert b.startswith(b'Petz 5 Reframed error report\nCode: RF-C1000001\nError: synthetic deployment CI only\n')
 rows[f.name]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
print(json.dumps(rows,sort_keys=True))"""
    def snapshot():
        container()
        return json.loads(command(compose+['exec','-T','app','python','-c',inspect_code]))
    serial=0
    def post(size,status):
        nonlocal serial
        serial+=1
        return upload(url,size,str(serial),status)
    old=container()
    if snapshot():raise AssertionError('CI report volume must start empty; refusing existing data')
    post(6000,201);seed=snapshot();assert len(seed)==1 and sum(x['bytes'] for x in seed.values())<=8192
    command(compose+['up','-d','--no-deps','--force-recreate','--wait','app'])
    assert container()!=old,'App was not recreated'
    retained(seed,snapshot())
    post(6000,507);retained(seed,snapshot())  # byte quota while file count still one
    post(100,201);two=snapshot();assert len(two)==2
    for name,row in seed.items():assert two.get(name)==row
    post(100,507);retained(two,snapshot())  # file quota; total bytes below8192
    print(json.dumps({'status':'passed','scope':'synthetic crash text, non-root volume persistence and byte/file quotas','files':len(two),'bytes':sum(x['bytes'] for x in two.values())}))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--url',required=True);parser.add_argument('--override',required=True)
    args=parser.parse_args();run(args.url,args.override)
