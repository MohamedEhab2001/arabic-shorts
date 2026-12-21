"""Save native AI clips, matched Godot renders and a labelled side-by-side reel."""
import hashlib,json,os,shutil,subprocess,time,uuid
from pathlib import Path
from graph import graph,PROFILES
from refs import SHOTS
from comfy import server,validate,generate,api

def ffmpeg():
    if shutil.which('ffmpeg'):return shutil.which('ffmpeg')
    from imageio_ffmpeg import get_ffmpeg_exe
    return get_ffmpeg_exe()

def encode(dst,*opts):
    tmp=dst.with_suffix('.partial.mp4')
    subprocess.run([ffmpeg(),'-y','-loglevel','error',*opts,'-an','-c:v','libx264','-crf','15',
                    '-pix_fmt','yuv420p','-movflags','+faststart',tmp],check=True)
    tmp.replace(dst)

def clip(src,dst,n):
    encode(dst,'-framerate','24','-i',src/'%04d.png','-frames:v',str(n))

def compare(godot,ai,dst):
    filters=[]
    for i in range(2):
        filters.append(f'[{i}:v]fps=24,scale=432:768:force_original_aspect_ratio=decrease,pad=432:768:(ow-iw)/2:(oh-ih)/2,setsar=1[v{i}]')
    filters.append('[v0][v1]hstack=inputs=2:shortest=1,pad=864:824:0:56:color=0x0d1826[pair]')
    filters.append('[pair][2:v]overlay=0:0:repeatlast=1[v]')
    encode(dst,'-i',godot,'-i',ai,'-i',dst.parent/'labels.png','-filter_complex',';'.join(filters),'-map','[v]')

def labels(out):
    from PIL import Image,ImageDraw,ImageFont
    sheet=Image.new('RGB',(864,56),'#0d1826')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.load_default(size=24)
    for i,title in enumerate(['GODOT  /  ORIGINAL','LTX 2.5  /  LOCAL']):
        draw.text((216+432*i,28),title,fill=['#ffd68b','#7ce2ce'][i],font=font,anchor='mm')
    sheet.save(out/'labels.png')

def run_tests(base,root,out,profile,redo,refs_only):
    labels(out)
    for shot in SHOTS:
        name=shot['id']
        src=base/'refs'/name
        clip(src,out/(name+'-godot.mp4'),shot['seconds']*24)
        shutil.copyfile(src/'0000.png',out/(name+'.png'))
    if refs_only:return
    (root/'input').mkdir(exist_ok=True)
    for shot in SHOTS:
        filename=shot['id']+'.png'
        shutil.copyfile(out/filename,root/'input'/filename)
    report=out/'times.json'
    stats=json.loads(report.read_text()) if report.exists() else {}
    print('Starting ComfyUI locally. Log:',base/'comfy.log')
    with server(root,profile) as url:
        info=api(url+'/object_info')
        for shot in SHOTS:
            name=shot['id']
            g=graph(shot,profile,'tota-'+name)
            validate(info,g)
            config=json.dumps(g,indent=2)
            sig=hashlib.sha256(config.encode()+(out/(name+'.png')).read_bytes()).hexdigest()
            (out/(name+'-api.json')).write_text(config,encoding='utf-8')
            ai=out/(name+'-ltx.mp4')
            if not redo and ai.is_file() and stats.get(name,{}).get('signature')==sig:
                print('Reusing',ai)
            else:
                tag='tota-'+uuid.uuid4().hex
                print('Generating',name,flush=True)
                start=time.monotonic()
                images=generate(url,graph(shot,profile,tag))
                seconds=round(time.monotonic()-start,2)
                n=shot['seconds']*24
                if len(images)<n:raise RuntimeError(f'{name}: only {len(images)} / {n} frames')
                tmp=root/'output'/tag
                frames=tmp/'sequence'
                frames.mkdir()
                for i,rec in enumerate(images):
                    image=(root/'output'/rec['subfolder']/rec['filename']).resolve()
                    if image.parent!=tmp.resolve():raise RuntimeError('Unexpected output path')
                    image.rename(frames/f'{i:04}.png')
                clip(frames,ai,n)
                shutil.rmtree(tmp)
                stats[name]=dict(signature=sig,profile=profile,size=PROFILES[profile][:2],clip_seconds=shot['seconds'],generation_seconds=seconds)
                report.write_text(json.dumps(stats,indent=2))
                print(name,seconds,'seconds')
            compare(out/(name+'-godot.mp4'),ai,out/(name+'-pair.mp4'))
    video=out/'Tota-Godot-vs-LTX.mp4'
    names=out/'list.txt'
    names.write_text(''.join("file '"+shot['id']+"-pair.mp4'\n" for shot in SHOTS),encoding='ascii')
    encode(video,'-f','concat','-safe','1','-i',names)
    print('Comparison:',video)
    print('Timings:',report)

