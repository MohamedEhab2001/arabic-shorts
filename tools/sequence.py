"""Join local checked takes at frame boundaries without recompressing picture."""
from fractions import Fraction
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

from .production import channels, policy


def local(root, path):
    p = root / path
    if p.resolve() != p.absolute() or not p.resolve().is_relative_to(root):
        raise ValueError('Expected a file inside this channel')
    return p


def verify(report, cfg, frames, performers, held):
    qa, stage = report['quality'], report['stage']
    checks = qa['checks']
    samples = frames * performers
    if (frames < 1 or performers not in (1, 2) or report['policy'] != cfg
            or report['backend'] != 'WebGL' or report['fallback'] or not report['audio']
            or not qa['passed'] or qa['critical'] or qa['samples'] != samples
            or checks['hands'] != 2*samples or stage['plates'] != samples
            or stage['mode'] != 'automatic' or not stage['solids']
            or stage['lighting'] != cfg['daylight'] or report['post']['look'] != cfg['look']
            or any(x != frames for x in (report['encoded'], qa['checked'], qa['frames'],
                                         stage['frames'], sum(s['frames'] for s in stage['shots'])))):
        raise ValueError('Inconsistent take evidence')
    if held and (checks['grips'] < 1 or checks['pairs'] < 1):
        raise ValueError('Missing contact evidence')


def probe(path, fmt, count, starts):
    raw = subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams',
                                   '-show_packets','-show_entries','packet=stream_index,pts_time,flags:stream',
                                   '-of','json',str(path)])
    meta = json.loads(raw)
    streams = meta['streams']
    v = streams[0]
    pts = sorted((float(p['pts_time']),p['flags']) for p in meta['packets'] if p['stream_index']==0)
    if (len(streams)!=2 or streams[1]['codec_type']!='audio'
            or abs(float(streams[1]['duration']) - count/fmt[2]) > .002
            or v['codec_name']!='h264' or v['pix_fmt']!='yuv420p'
            or [v['width'],v['height'],Fraction(v['r_frame_rate'])]!=fmt
            or int(v['nb_read_frames'])!=count or len(pts)!=count
            or any(abs(t-i/fmt[2])>.0001 for i,(t,_) in enumerate(pts))
            or any('K' not in pts[i][1] for i in starts)):
        raise ValueError('Invalid stream, timing or cut boundary')


def assemble(channel, manifest, output):
    cfg = policy(channel)
    if not cfg or cfg['profile'] != 'cinematic':
        raise ValueError('Expected cinematic profile')
    root = (channels.data_root()/'channels'/channel).resolve()
    plan = channels.read(local(root, manifest.absolute()))
    output = local(root, output.absolute())
    usage = local(root, output.with_suffix('.usage.json'))
    if output.suffix!='.mp4' or output.exists() or usage.exists():
        raise ValueError('Choose a fresh MP4 output')
    if plan['channel'] != channel or not isinstance(plan['takes'],list) or not plan['takes']:
        raise ValueError('Invalid sequence')
    fmt = cfg['format']
    fps = fmt[2]
    result = dict(channel=channel,format=fmt,takes=[],encoded=0)
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        tmp = Path(folder)
        lines = []
        pcm = tmp/'sound.raw'
        with pcm.open('wb') as audio:
            for i,entry in enumerate(plan['takes']):
                movie = local(root,entry['movie'])
                scene = local(root,entry['scene'])
                spec = channels.read(scene)
                if movie.suffix!='.mp4' or spec['channel']!=channel:
                    raise ValueError('Invalid take')
                shot = channels.read(local(root,scene.with_name('shot.json')))
                report = channels.read(local(root,movie.with_suffix('.usage.json')))
                config = policy(channel,spec.get('episode'),spec.get('scene'))
                count = round(shot['duration']*fps)
                clip, = shot['clips']
                held = clip.get('props') or any('target' in p for p in clip['players'])
                verify(report,config,count,len(clip['players']),held)
                probe(movie,fmt,count,[0])
                name = f'{i}.mp4'
                subprocess.run(['ffmpeg','-v','error','-i',str(movie),'-map','0:v:0','-c:v','copy',str(tmp/name)],check=True)
                lines.extend([f"file '{name}'",f'duration {count/fps:.9f}'])
                sound = local(root,scene.parent/shot['audio'])
                start = result['encoded']
                result['encoded'] += count
                subprocess.run(['ffmpeg','-v','error','-i',str(sound),'-map','0:a:0','-ac','2',
                                '-ar','48000','-f','s24le','-'],stdout=audio,check=True)
                if audio.tell()!=6*round(result['encoded']*48000/fps):
                    raise ValueError('Audio must match the frame cut exactly')
                result['takes'].append(dict(movie=entry['movie'],start=start,frames=count,
                    sha256=hashlib.sha256(movie.read_bytes()).hexdigest(),checks=report['quality']['checks'],
                    shots=len(report['stage']['shots'])))
        (tmp/'list.txt').write_text('\n'.join(lines)+'\n',encoding='ascii')
        final = tmp/'joined.mp4'
        subprocess.run(['ffmpeg','-v','error','-f','concat','-safe','1','-i','list.txt',
                        '-f','s24le','-ar','48000','-ac','2','-i',pcm.name,'-map','0:v','-map','1:a',
                        '-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart',final.name],
                       cwd=tmp,check=True)
        probe(final,fmt,result['encoded'],[t['start'] for t in result['takes']])
        receipt = tmp/'usage.json'
        receipt.write_text(json.dumps(result,indent=2),encoding='utf8')
        os.link(receipt,usage)
        try:
            os.link(final,output)
        except Exception:
            usage.unlink()
            raise
    return result
