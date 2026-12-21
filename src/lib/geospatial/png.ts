import { deflateSync } from "node:zlib"
const table=Uint32Array.from({length:256},(_,n)=>{
  let x=n;for(let i=0;i<8;i++)x=(x&1)?0xedb88320^(x>>>1):x>>>1;return x>>>0
})
function chunk(type:string,data:Buffer) {
  const tag=Buffer.from(type,"ascii")
  let crc=0xffffffff
  for(const b of tag)crc=table[(crc^b)&255]^(crc>>>8)
  for(const b of data)crc=table[(crc^b)&255]^(crc>>>8)
  const head=Buffer.alloc(8);head.writeUInt32BE(data.length);tag.copy(head,4)
  const tail=Buffer.alloc(4);tail.writeUInt32BE((crc^0xffffffff)>>>0)
  return Buffer.concat([head,data,tail])
}
export function rgbaPng(width:number,height:number,pixels:Uint8Array) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>262144||pixels.length!==width*height*4)throw new Error("INVALID_IMAGE")
  const hdr=Buffer.alloc(13);hdr.writeUInt32BE(width,0);hdr.writeUInt32BE(height,4);hdr[8]=8;hdr[9]=6
  const raw=Buffer.alloc(height*(width*4+1))
  for(let y=0;y<height;y++)Buffer.from(pixels.buffer,pixels.byteOffset+y*width*4,width*4).copy(raw,y*(width*4+1)+1)
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",hdr),chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))])
}
