const encoder = new TextEncoder();
const table = Uint32Array.from({length:256}, (_,i) => {
  for(let j=0;j<8;j++) i=(i>>>1)^((i&1)?0xedb88320:0);
  return i>>>0;
});
function crc(bytes) {
  let value=0xffffffff;
  for(const b of bytes) value=(value>>>8)^table[(value^b)&255];
  return (value^0xffffffff)>>>0;
}
function header(size) {const bytes=new Uint8Array(size); return [bytes,new DataView(bytes.buffer)];}
export async function zip(files) {
  const parts=[], directory=[]; let offset=0, length=0;
  for(const [name,blob] of files) {
    const data=new Uint8Array(await blob.arrayBuffer()), nameBytes=encoder.encode(name);
    const [local,l]=header(30),[central,c]=header(46);
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,2048,true);
    l.setUint32(14,crc(data),true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,nameBytes.length,true);
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);central.set(local.slice(4,28),6);c.setUint32(42,offset,true);
    parts.push(local,nameBytes,data);directory.push(central,nameBytes);offset+=30+nameBytes.length+data.length;length+=46+nameBytes.length;
  }
  const [end,e]=header(22); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,length,true);e.setUint32(16,offset,true);
  return new Blob([...parts,...directory,end],{type:"application/zip"});
}
export async function unzip(blob) {
  const fail=()=>{throw Error("Paquete ZIP dañado, cifrado o fuera de los límites del estudio.")};
  if(blob.size>96*1024*1024)fail();
  const buf=await blob.arrayBuffer(), b=new Uint8Array(buf), d=new DataView(buf);
  const u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true);
  let end=b.length-22;
  for(;end>=Math.max(0,b.length-65557);end--)if(u32(end)===0x06054b50&&end+22+u16(end+20)===b.length)break;
  if(end<0||u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10)||u16(end+10)>512)fail();
  let p=u32(end+16),total=0;const boundary=p,files=[],seen=new Set();
  if(p+u32(end+12)!==end)fail();
  for(let i=0;i<u16(end+10);i++) {
    if(p+46>end||u32(p)!==0x02014b50)fail();
    const flags=u16(p+8),method=u16(p+10),packed=u32(p+20),size=u32(p+24),h=u32(p+42),n=u16(p+28);
    const name=new TextDecoder().decode(b.slice(p+46,p+46+n));
    if((flags&1)||![0,8].includes(method)||size>32*1024*1024||(total+=size)>128*1024*1024||/^[\\/]|[:\\\x00]/.test(name)||name.split("/").includes("..")||seen.has(name)||h+30>boundary||u32(h)!==0x04034b50)fail();
    seen.add(name);
    const start=h+30+u16(h+26)+u16(h+28);if(start+packed>boundary)fail();
    if(!name.endsWith("/")){
      const raw=blob.slice(start,start+packed);
      let stream=raw.stream();if(method===8)stream=stream.pipeThrough(new DecompressionStream("deflate-raw"));
      const reader=stream.getReader(),chunks=[];let count=0;
      while(true){const {value,done}=await reader.read();if(done)break;if((count+=value.length)>size){await reader.cancel();fail()}chunks.push(value)}
      const result=new Blob(chunks);if(count!==size||crc(new Uint8Array(await result.arrayBuffer()))!==u32(p+16))fail();
      files.push([name,result]);
    }
    p+=46+n+u16(p+30)+u16(p+32);
  }
  if(p!==end)fail();return files;
}
