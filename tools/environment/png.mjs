// Some software browser builds occasionally return an invalid IDAT stream.
// Validate encoded output before it enters a sequence or a frame cache.
import {inflateSync,deflateSync,crc32} from 'node:zlib'
export function validPNG(data,width,height){
 try{
  if(data.readUInt32BE(0)!==0x89504e47||data.readUInt32BE(16)!==width||data.readUInt32BE(20)!==height)return false
  const chunks=[]
  for(let at=8;at<data.length;){
   const n=data.readUInt32BE(at),end=at+8+n,type=data.toString('ascii',at+4,at+8)
   if(crc32(data.subarray(at+4,end))!==data.readUInt32BE(end))return false
   if(type==='IDAT')chunks.push(data.subarray(at+8,end))
   if(type==='IEND')return inflateSync(Buffer.concat(chunks),{maxOutputLength:(width*4+1)*height}).length===(width*(data[25]===6?4:3)+1)*height
   at=end+4
  }
 }catch{return false}
 return false
}
function chunk(type,bytes){
 const block=Buffer.alloc(12+bytes.length)
 block.writeUInt32BE(bytes.length);block.write(type,4);bytes.copy(block,8)
 block.writeUInt32BE(crc32(block.subarray(4,-4)),block.length-4)
 return block
}
export function lossless(rgba,w,h){
 if(rgba.length!==w*h*4)throw Error('Incomplete color buffer')
 const header=Buffer.alloc(13)
 header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=6
 const pitch=w*4,scan=Buffer.alloc((pitch+1)*h)
 for(let row=0;row<h;row++)rgba.copy(scan,(pitch+1)*row+1,pitch*row,pitch*(row+1))
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
   chunk('IDAT',deflateSync(scan,{level:3})),chunk('IEND',Buffer.alloc(0))])
}
