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
    cast={'D':('Charon','Fifty year old Egyptian father, subdued and deeply emotional. '),
          'B':('Algenib','Gruff old Egyptian shopkeeper. '),
          'Z':('Fenrir','Adult male Egyptian taxi driver in Cairo, masculine mid-low voice. Natural, very clear, colloquial Egyptian Arabic, emphatic frustration. ')}
    for i,(role,words,note) in enumerate(STORY):
        if i<int(os.getenv('TAKE_START','0')):continue
        if os.getenv('PICKUPS') and str(i) not in os.environ['PICKUPS'].split(','):continue
        line={4:'هو البنزين كان بكام ساعتها؟! ياااا باااا!',5:'يا بابا، إنت بِعت حَظّي؟',15:'استنّى يا هُوبا. إنت ما سألتنيش أنا بِعت حَظَّك ليه؟',17:'يا هُوبا! إنت عملت إيه في حَظّي؟!',19:'يا هوبا! إنت عملت إيه في حظّي؟! ... ما لحقتش أفوّل قبل الزّيادة!!'} .get(i,words.replace('|',' '))
        voice=VOICE
        if role in cast:
            voice,desc=cast[role]
            style='Cairo Egyptian Arabic. '+desc+' Speak transcript only. No intro or filler.'
        else:style=STYLE+note
        if i==4:style=STYLE+'Incredulous, distinctly pronounce ya baa at end.'
        if i==19:style='Native Cairene Egyptian colloquial Arabic. A furious adult man in his twenties calls a friend, frantically shouting in comic despair. Low rough male chest voice throughout. Pause one second between sentences then yell the punchline, draw out the last syllable. Only read the Arabic words.'
        f=out/f'{i:02}-{voice}.wav'
        files.append(f)
        if f.exists():continue
        token=os.getenv('GEMINI_API_KEY') or os.getenv('GEMENEI_API_KEY') or os.getenv('GOOGLE_API_KEY')
        if not token:raise SystemExit('Missing GEMINI_API_KEY. Set it locally or install the Orus recordings.')
        body={'model':MODEL,'store':False,'input':[{'type':'user_input','content':[{'type':'text','text':line,'annotations':[{'type':'speech_metadata','style':style}]}]}],'response_format':{'type':'audio'},'generation_config':{'speech_config':[{'voice':voice}]}}
        req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/interactions',json.dumps(body).encode(),headers={'Content-Type':'application/json','x-goog-api-key':token})
        print(voice,i+1,'/',len(STORY),flush=True)
        for attempt in range(6):
            try:
                with urllib.request.urlopen(req,timeout=150) as r:doc=json.load(r)
                break
            except urllib.error.HTTPError as e:
                print("Gemini status",e.code,flush=True)
                if e.code==429 and attempt==0:
                    for alt in ["gemini-3.1-flash-tts-preview","gemini-2.5-flash-preview-tts"]:
                        config={"contents":[{"parts":[{"text":style+"\nTranscript: "+line}]}],
                          "generationConfig":{"responseModalities":["AUDIO"],"speechConfig":{"voiceConfig":{"prebuiltVoiceConfig":{"voiceName":voice}}}}}
                        backup=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/'+alt+':generateContent',json.dumps(config).encode(),headers={'Content-Type':'application/json','x-goog-api-key':token})
                        try:
                            with urllib.request.urlopen(backup,timeout=90) as r:
                                pcm=base64.b64decode(json.load(r)['candidates'][0]['content']['parts'][0]['inlineData']['data'])
                            if len(pcm)<10000:continue
                            with wave.open(str(f),'wb') as w:
                                w.setparams((1,2,24000,0,'NONE','NONE'))
                                w.writeframes(pcm)
                            print('Recorded',alt,i,flush=True)
                            break
                        except (urllib.error.URLError,KeyError,IndexError) as err:
                            print(alt,getattr(err,'code','no audio'),flush=True)
                    if f.exists():break
                if e.code not in (429,500,502,503,504) or attempt==5:break
                time.sleep(27+attempt*9)
        if f.exists():continue
        if 'doc' not in locals():raise SystemExit('Incomplete speech at '+str(i))
        parts=[x for s in doc.get('steps',[]) if s.get('type')=='model_output' for x in s.get('content',[]) if x.get('type')=='audio']
        del doc
        if not parts:raise SystemExit(f'Gemini returned no audio on take {i+1}')
        data=base64.b64decode(parts[-1]['data'])
        with wave.open(io.BytesIO(data)) as w:
            if w.getsampwidth()!=2 or w.getnframes()<w.getframerate()*.25 or len(w.readframes(w.getnframes()))!=w.getnframes()*2*w.getnchannels():
                raise SystemExit('Invalid Orus WAV')
        f.with_suffix('.tmp').write_bytes(data)
        f.with_suffix('.tmp').replace(f)
    return files
if __name__=='__main__':generate(HERE/'renders'/'voice')
