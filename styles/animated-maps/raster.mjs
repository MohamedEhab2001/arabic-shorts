// Local north-up Web Mercator images. Keep decoded pixels out of timeline/cache keys.
const images = new Map();
export async function preloadMaps(scenes) {
  images.clear();
  for (const sc of scenes) {
    const src = sc.mapPalette?.raster?.file;
    if (!src || images.has(src)) continue;
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(src)) throw Error('Invalid raster name');
    const img = new Image();
    img.src = '/assets/geo/' + src;
    await img.decode();
    images.set(src, img);
  }
}

export function drawRaster(ctx, proj, raster) {
  const {file, bbox:[west,south,east,north]} = raster;
  const scale = proj.scale()/6378137;
  const [x,y] = proj([0,0]);
  const left=x+west*scale, top=y-north*scale;
  const width=(east-west)*scale, height=(north-south)*scale;
  if (left>0.01 || top>0.01 || left+width<ctx.canvas.width-.01 || top+height<ctx.canvas.height-.01)
    throw Error('Map outside '+file+' coverage. Expand EPSG:3857 bounds or narrow camera.');
  ctx.drawImage(images.get(file),left,top,width,height);
}
