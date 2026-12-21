"""Local-only server lifecycle and API validation. Never attach to a user's running server."""
import contextlib,json,os,socket,subprocess,sys,time,urllib.request,urllib.error
from pathlib import Path

local=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def api(url,data=None):
    body=None if data is None else json.dumps(data).encode()
    try:
        req=urllib.request.Request(url,body,headers={'Content-Type':'application/json'})
        with local.open(req,timeout=45) as response:return json.load(response)
    except urllib.error.HTTPError as e:raise RuntimeError(e.read().decode(errors='replace')[:2500]) from e

@contextlib.contextmanager
def server(root,profile):
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        port=s.getsockname()[1]
    url='http://127.0.0.1:'+str(port)
    cmd=[sys.executable,'-u','main.py','--listen','127.0.0.1','--port',str(port),
         '--disable-all-custom-nodes','--offline','--disable-auto-launch','--disable-metadata']
    if profile=='test':cmd+=['--cpu']
    else:
        cmd+=['--reserve-vram','0.8','--lowvram']
        if profile!='normal':cmd+=['--cpu-vae','--cache-none']
    log=root.parent/'comfy.log'
    env={k:v for k,v in os.environ.items() if k not in ('HF_TOKEN','HUGGING_FACE_HUB_TOKEN')}
    with log.open('w',encoding='utf-8') as f:
        proc=subprocess.Popen(cmd,cwd=root,env=env,stdout=f,stderr=subprocess.STDOUT)
        try:
            for _ in range(360):
                if proc.poll()!=None:raise RuntimeError('ComfyUI exited. See '+str(log))
                try:api(url+'/system_stats');break
                except OSError:time.sleep(1)
            else:raise RuntimeError('ComfyUI startup timed out. See '+str(log))
            yield url
        finally:
            if proc.poll()==None:
                proc.terminate()
                try:proc.wait(timeout=15)
                except subprocess.TimeoutExpired:proc.kill();proc.wait()

def validate(info,g):
    for entry in g.values():
        kind=entry['class_type']
        if kind not in info:raise RuntimeError('Missing core node '+kind)
        inputs=info[kind]['input']
        required=inputs.get('required',{})
        known={**required,**inputs.get('optional',{})}
        missing=set(required)-entry['inputs'].keys()
        extra=set(entry['inputs'])-known.keys()
        if missing or extra:raise RuntimeError(f'{kind}: missing {missing}, unknown {extra}')
        for key,val in entry['inputs'].items():
            spec=known[key]
            options=spec[0] if isinstance(spec[0],list) else (spec[1].get('options') if len(spec)>1 and isinstance(spec[1],dict) else None)
            if options is not None and isinstance(val,str) and val not in options:
                raise RuntimeError(f'{kind}: {val} not in {key}')
            if isinstance(val,list):
                slot=info[g[val[0]]['class_type']]['output'][val[1]]
                if isinstance(spec[0],str) and slot not in spec[0].split(',') and spec[0]!='*':raise RuntimeError(f'{kind}/{key}: {slot} vs {spec[0]}')

def generate(url,g):
    data=api(url+'/prompt',dict(prompt=g))
    if data.get('node_errors'):raise RuntimeError(str(data['node_errors'])[:1400])
    pid=data['prompt_id']
    start=time.monotonic()
    while time.monotonic()-start<7200:
        result=api(url+'/history/'+pid).get(pid)
        if result:
            if result['status']['status_str']!='success':
                msg=[a for k,a in result['status']['messages'] if k=='execution_error']
                raise RuntimeError(str(msg[-1].get('exception_message'))[:1400] if msg else 'ComfyUI failed')
            return result['outputs'][str(len(g))]['images']
        time.sleep(2)
    raise RuntimeError('Two-hour limit per shot exceeded')

