"""Gemini Interactions TTS, one Egyptian narrator, local WAV cache."""
import base64, hashlib, io, json, os, time, urllib.error, urllib.request, wave
from pathlib import Path
HERE=Path(__file__).resolve().parent
STORY=json.loads((HERE/'lines.json').read_text(encoding='utf8'))
MODEL=os.getenv('GEMINI_TTS_MODEL') or 'gemini-3.8-flash-tts'
VOICE='Orus'
STYLE='Native Egyptian Arabic, natural Cairo dialect. Young adult man telling his own story, intimate and vivid. Brisk conversational pace, one short breath at each sentence. Speak the transcript only. '
def generate(out):
    out.mkdir(exist_ok=True,parents=True)
    files=[]
    token11=os.getenv('ELEVENLABS_API_KEY')
    cast={'D':('nPczCjzI2devNBz1zQrb','Charon','Fifty year old Egyptian father, subdued and deeply emotional. '),
          'B':('onwK4e9ZLuTAKqWW03F9','Algenib','Gruff old Egyptian shopkeeper. '),
          'Z':('TX3LPaxmHKxFdv7VOQHJ','Fenrir','Hysterical young Egyptian man. ')}
    for i,(role,words,note) in enumerate(STORY):
        if i<int(os.getenv('TAKE_START','0')):continue
        line=words.replace('|',' ')
        voice=VOICE
        if role in cast:
            vid,voice,desc=cast[role]
            if token11:
                f=out/f'{i:02}-eleven.mp3'
                if not f.exists():
                    req=urllib.request.Request('https://api.elevenlabs.io/v1/text-to-speech/'+vid,
                         json.dumps(dict(text=note+' '+line,model_id='eleven_v3',language_code='ar')).encode(),
                         headers={'xi-api-key':token11,'Content-Type':'application/json'})
                    try:
                        with urllib.request.urlopen(req,timeout=80) as r:data=r.read()
                        if len(data)>1200:f.write_bytes(data)
                    except urllib.error.URLError as e: print('ElevenLabs unavailable',getattr(e,'code','network'))
                if f.exists():
                    print(i,'ElevenLabs',role,flush=True)
                    files.append(f)
                    continue
            style='Cairo Arabic. '+desc+note.strip('[]')+'. Speak transcript only.'
        else:style=STYLE+note
        f=out/f'{i:02}-{voice}.wav'
        files.append(f)
        if f.exists():continue
        token=os.getenv('GEMINI_API_KEY') or os.getenv('GEMENEI_API_KEY') or os.getenv('GOOGLE_API_KEY')
        if not token:raise SystemExit('Missing GEMINI_API_KEY. Set it locally or install the Orus recordings.')
        body={'model':MODEL,'store':False,'input':[{'type':'user_input','content':[{'type':'text','text':line,'annotations':[{'type':'speech_metadata','style':style}]}]}],'response_format':{'type':'audio'},'generation_config':{'speech_config':[{'voice':voice}]}}
        req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/interactions',json.dumps(body).encode(),headers={'Content-Type':'application/json','x-goog-api-key':token})
        print(voice,i+1,'/',len(STORY),flush=True)
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req,timeout=150) as r:doc=json.load(r)
                break
            except urllib.error.HTTPError as e:
                if e.code==429:
                    details=json.load(e).get("error",{}).get("details",[])
                    print("Quota", [v.get("quotaId") for d in details for v in d.get("violations",[])],flush=True)
                    if attempt==1:
                        body["model"]="gemini-3.1-flash-tts-preview"
                        req.data=json.dumps(body).encode()
                if e.code not in (429,500,502,503,504) or attempt==2:
                    raise SystemExit(f'Gemini HTTP {e.code} on take {i+1}. Check model access, API key and quota. Finished takes cached.')
                time.sleep(20*(attempt+1))
        parts=[x for s in doc.get('steps',[]) if s.get('type')=='model_output' for x in s.get('content',[]) if x.get('type')=='audio']
        if not parts:raise SystemExit(f'Gemini returned no audio on take {i+1}')
        data=base64.b64decode(parts[-1]['data'])
        with wave.open(io.BytesIO(data)) as w:
            if w.getsampwidth()!=2 or w.getnframes()<w.getframerate()*.25 or len(w.readframes(w.getnframes()))!=w.getnframes()*2*w.getnchannels():
                raise SystemExit('Invalid Orus WAV')
        f.with_suffix('.tmp').write_bytes(data)
        f.with_suffix('.tmp').replace(f)
    return files
if __name__=='__main__':generate(HERE/'renders'/'voice')
