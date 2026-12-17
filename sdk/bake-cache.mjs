// Same content identity in browsers and Node. Callers own the storage root.
export async function digest(data) {
  const bytes=typeof data==='string'?new TextEncoder().encode(data):data;
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function bakeKey({inputs,fps,frames,level}) {
  if (![fps,frames,level].every(Number.isSafeInteger) || fps<1 || frames<1 || level<0 ||
      !inputs.length) throw Error('Invalid bake inputs');
  const hashes=await Promise.all(inputs.map(digest));
  return digest(JSON.stringify([1,fps,frames,level,hashes]));
}
export async function encodeTrack(key,track) {
  const data=JSON.stringify(track);
  return JSON.stringify({key,hash:await digest(data),data});
}
export async function decodeTrack(text,key,frames) {
  const packet=JSON.parse(text);
  if (packet.key!==key || await digest(packet.data)!==packet.hash) throw Error('Stale pose data');
  const track=JSON.parse(packet.data);
  if (!Array.isArray(track) || track.length!==frames) throw Error('Incomplete track');
  return track;
}
