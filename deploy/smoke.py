"""Read-only HTTP deployment check; does not claim browser gameplay coverage."""
import argparse
import hashlib
import json
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, build_opener, urlopen


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def check(url):
    url=url.rstrip('/')
    def get(path, limit=1024*1024):
        with urlopen(url+path,timeout=30) as response:
            if response.status!=200:raise AssertionError((path,response.status))
            for name,value in [('Cross-Origin-Opener-Policy','same-origin'),('Cross-Origin-Embedder-Policy','require-corp')]:
                if response.headers.get(name)!=value:raise AssertionError((path,name))
            body=response.read(limit+1)
            if len(body)>limit:raise AssertionError((path,'response exceeds expected size'))
            return body,response.headers
    body,_=get('/api/health')
    assert json.loads(body)=={'status':'ok','mode':'native-browser'}
    config=json.loads(get('/api/runtime-config')[0]);assert config.get('buildId')
    opener=build_opener(NoRedirect())
    query='?runtime=main&from=%2Fgames%2F&from=a+b'
    root_target='/games/' if config.get('gameChooser') else '/petz/'
    for alias,status,target in (('/',307,root_target),('/index.html',308,'/petz/'),('/petz',308,'/petz/')):
        try:
            with opener.open(url+alias+query,timeout=30) as response:
                raise AssertionError((alias,response.status,'expected a redirect'))
        except HTTPError as error:
            with error:
                assert (error.code,error.headers.get('Location'),error.read(1))==(status,target+query,b''),alias
                if alias=='/':assert error.headers.get('Cache-Control')=='no-store'
    body,headers=get('/petz/')
    assert b'<html' in body.lower() and "'wasm-unsafe-eval'" in headers['Content-Security-Policy']
    assert "'unsafe-eval'" not in headers['Content-Security-Policy']
    get('/petz/browser-native-application-worker.js')
    for name in ('native-wasm-kernels.wasm','native-wasm-kernels-scalar.wasm'):
        body,headers=get('/petz/'+name)
        assert body[:8]==b'\x00asm\x01\x00\x00\x00' and headers.get_content_type()=='application/wasm'
    body,_=get('/api/native-application/manifest.json')
    manifest=json.loads(body);assert manifest['format'] in ('petz-native-application-v1','petz-native-application-v2')
    row=min(manifest['entries'],key=lambda entry:entry['size'])
    body,_=get('/api/native-application/'+row['file'],row['size'])
    assert len(body)==row['size'] and hashlib.sha256(body).hexdigest()==row['sha256']
    for path in ('/.env','/api/pet-samples','/api/catalog','/tests/petz/native-application-persistence-fixture.js'):
        try:urlopen(url+path,timeout=5)
        except HTTPError as error:
            assert error.code==404,(path,error.code);error.close()
        else:raise AssertionError((path,'private or research route exposed'))
    print(json.dumps({'status':'passed','scope':'HTTP readiness, canonical Petz redirects, isolation headers, WASM, resource integrity, route isolation','buildId':config['buildId']}))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--url',default='http://127.0.0.1:8000')
    check(parser.parse_args().url)
