"""Stage exactly the three GLBs exported in this session. Never modify Downloads."""
from pathlib import Path
import argparse, json, shutil, struct

ROOT = Path(__file__).resolve().parent
NAMES = ('Nour','Shop','Cart')

def inspect_glb(f):
    if f.suffix.lower() != '.glb' or not f.is_file():
        raise ValueError(f'Expected a .glb file: {f}')
    with f.open('rb') as stream:
        header = stream.read(20)
        if len(header) != 20:
            raise ValueError(f'Short GLB: {f}')
        magic,version,size,n,kind = struct.unpack('<4sIII4s',header)
        if magic!=b'glTF' or version!=2 or size!=f.stat().st_size or kind!=b'JSON' or n>size-20:
            raise ValueError(f'Invalid GLB: {f}')
        doc=json.loads(stream.read(n))
    if not doc.get('meshes') or any('uri' in a and not a['uri'].startswith('data:') for k in ('buffers','images') for a in doc.get(k,[])):
        raise ValueError(f'Expected standalone geometry: {f}')
    print(f.name, len(doc['meshes']), 'meshes,', len(doc.get('images',[])), 'images')
    if not doc.get('images'):
        print('Check that this is the colored export.')

def stage(files):
    files=[Path(f).expanduser().resolve(strict=True) for f in files]
    if len(set(files))!=3:
        raise ValueError('Specify three different files, in order Nour, Shop, Cart.')
    for f in files:
        inspect_glb(f)
    target=ROOT/'meshy'
    target.mkdir(exist_ok=True)
    for name in NAMES:
        if (target/(name+'.glb')).exists():
            raise FileExistsError(f'Already staged {name}. Move existing GLBs aside to replace them.')
    for name,f in zip(NAMES,files):
        with (target/(name+'.glb')).open('xb') as dest, f.open('rb') as src:
            shutil.copyfileobj(src,dest)
        print(f.name,'->',name+'.glb')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('files',nargs='*',help='Three GLBs in order Nour, Shop, Cart')
    p.add_argument('--folder',type=Path,default=Path.home()/'Downloads')
    args=p.parse_args()
    files=args.files
    if not files:
        files=sorted((f for f in args.folder.glob('*.glb') if 'meshy' in f.name.lower()),
                     key=lambda f:f.stat().st_mtime_ns)[-3:]
        if len(files)==3:
            for name,f in zip(NAMES,files):
                print(name,'<-',f.name)
            if input('Is this order correct? [y/N] ').strip().lower() not in ('y','yes'):
                raise SystemExit('Cancelled. Pass the three paths explicitly in order Nour, Shop, Cart.')
        else:
            import tkinter as tk
            from tkinter import filedialog
            root=tk.Tk()
            root.withdraw()
            files=[]
            for name in NAMES:
                f=filedialog.askopenfilename(title='Select '+name+' GLB',initialdir=args.folder,filetypes=[('GLB','*.glb')])
                if not f:
                    raise SystemExit('Cancelled.')
                files.append(f)
            root.destroy()
    stage(files)
