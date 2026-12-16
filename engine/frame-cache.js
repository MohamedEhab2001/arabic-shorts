// Native simulation is deterministic and independently seekable. Other styles bypass.
const fs = require('node:fs');
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');
const hash = bytes => createHash('sha256').update(bytes).digest();

function fingerprint() {
  const digest = createHash('sha256');
  for (const folder of ['engine','styles/simulation','assets/fonts']) {
    const directory = path.resolve(__dirname,'..',folder);
    for (const name of fs.readdirSync(directory).sort()) {
      const file = path.join(directory,name);
      if (fs.statSync(file).isFile()) digest.update(folder+'/'+name).update(hash(fs.readFileSync(file)));
    }
  }
  return digest.digest('hex');
}

function trim(folder, limit) {
  const entries = [];
  let size = 0;
  for (const name of fs.readdirSync(folder)) {
    if (!/^[a-f0-9]{64}\.frame$/.test(name)) continue;
    const file = path.join(folder,name);
    const stat = fs.lstatSync(file,{throwIfNoEntry:false});
    if (!stat?.isFile()) continue;
    size += stat.size;
    entries.push({file,bytes:stat.size,time:stat.mtimeMs});
  }
  for (const entry of entries.sort((a,b)=>a.time-b.time)) {
    if (size<=limit) break;
    fs.rmSync(entry.file,{force:true});
    size-=entry.bytes;
  }
  return size;
}

function openCache(folder,timeline,settings,limit=512*1024*1024) {
  const {scenes,...global} = timeline;
  if (!folder || timeline.style!=='simulation' || timeline.animation || timeline.storytelling ||
      timeline.extensions?.length || timeline.media || timeline.identity ||
      scenes.some(s=>s.elements?.length)) return null;
  folder=path.resolve(folder);
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  if (fs.realpathSync(folder)!==folder) throw Error('Linked cache directory');
  const base = [fingerprint(),process.platform,process.arch,settings,global];
  const prefix = hash(JSON.stringify(base)).toString('hex');
  const keys = scenes.map(scene=>hash(prefix+JSON.stringify(scene)).toString('hex'));
  const stats = {hits:0, misses:0, retries:0, rejected:0};
  let used = trim(folder,limit);
  async function frame(time,draw) {
    const index=scenes.findIndex(s=>time<s.end);
    const key=hash(keys.at(index)+':'+time).toString('hex');
    const file=path.join(folder,key+'.frame');
    const stat=fs.lstatSync(file,{throwIfNoEntry:false});
    if (stat?.isFile() && stat.size<=limit) {
      try {
        const raw=fs.readFileSync(file);
        const body=raw.subarray(32);
        if (body.length && hash(body).equals(raw.subarray(0,32))) {
          stats.hits++;
          return body;
        }
        stats.rejected++;
      } catch(error) {
        if (error.code!=='ENOENT') throw error;
      }
    }
    stats.misses++;
    let bytes;
    try { bytes=await draw(time); }
    catch(error) {
      if (!/timeout|temporarily unavailable/i.test(error.message)) throw error;
      stats.retries++;
      bytes=await draw(time);
    }
    if (bytes.length+32<=limit) {
      const tmp=path.join(folder,randomUUID()+'.tmp');
      try {
        fs.writeFileSync(tmp,Buffer.concat([hash(bytes),bytes]),{flag:'wx'});
        fs.renameSync(tmp,file);
        used+=bytes.length+32;
        if (used>limit) used=trim(folder,limit);
      } finally { fs.rmSync(tmp,{force:true}); }
    }
    return bytes;
  }
  return {frame,stats};
}
module.exports={openCache};
