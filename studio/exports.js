import {position,draw} from "./media.js";
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name.replace(/[<>:"/\\|?*]/g,"_");a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
export async function gif(source,s){
  const side=256,canvas=new OffscreenCanvas(side,side),ctx=canvas.getContext("2d",{willReadFrequently:true}),parts=[];
  const word=n=>[n&255,n>>8],add=a=>parts.push(Uint8Array.from(a)),str=s=>parts.push(new TextEncoder().encode(s));
  str("GIF89a");add([...word(side),...word(side),247,0,0]);
  const palette=[];for(let i=0;i<256;i++)palette.push(Math.round((i>>5)*255/7),Math.round(((i>>2)&7)*255/7),(i&3)*85);add(palette);
  add([33,255,11]);str("NETSCAPE2.0");add([3,1,0,0,0]);
  const n=isFinite(source.duration)?Math.ceil(s.duration*10):1;
  for(let i=0;i<n;i++){
    draw(ctx,await source.frame(position(i*s.duration/n,s.vStart,s.vLength,s.speed,s.loop)),s);
    const rgba=ctx.getImageData(0,0,side,side).data;add([33,249,4,9,...word(Math.max(1,Math.round((i+1)*100*s.duration/n)-Math.round(i*100*s.duration/n))),0,0,44,0,0,0,0,...word(side),...word(side),0,8]);
    let bits=0,count=0;const stream=[];
    function code(v){bits|=v<<count;count+=9;while(count>=8){stream.push(bits&255);bits>>>=8;count-=8}}
    for(let p=0;p<side*side;p++){if(p%250===0)code(256);const j=p*4;code(rgba[j+3]<128?0:Math.max(1,(rgba[j]&224)|((rgba[j+1]>>3)&28)|(rgba[j+2]>>6)))}
    code(257);if(count)stream.push(bits&255);for(let j=0;j<stream.length;j+=255){const block=stream.slice(j,j+255);add([block.length,...block])}add([0]);
  }
  add([59]);return new Blob(parts,{type:"image/gif"});
}
export async function mp4(sticker){
  const mime=["video/mp4;codecs=avc1.42001E,mp4a.40.2","video/mp4;codecs=vp9,opus","video/mp4"].find(m=>MediaRecorder.isTypeSupported(m));
  if(!mime)throw Error("Este navegador no tiene un codificador MP4 disponible.");
  const canvas=document.createElement("canvas");canvas.width=canvas.height=sticker.info.lado;const ctx=canvas.getContext("2d"),stream=canvas.captureStream(30),audio=new AudioContext(),dest=audio.createMediaStreamDestination();
  let dec,frame,rec;
  try{await audio.resume();const snd=audio.createBufferSource();snd.buffer=await audio.decodeAudioData(await sticker.ogg.arrayBuffer());snd.connect(dest);
    stream.addTrack(dest.stream.getAudioTracks()[0]);dec=new ImageDecoder({data:await sticker.webp.arrayBuffer(),type:"image/webp",preferAnimation:true});await dec.tracks.ready;
    const chunks=[];rec=new MediaRecorder(stream,{mimeType:mime});rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    const finished=new Promise((resolve,reject)=>{rec.onstop=resolve;rec.onerror=e=>reject(e.error)});
    let elapsed=0;for(let i=0;i<dec.tracks.selectedTrack.frameCount;i++){frame=(await dec.decode({frameIndex:i})).image;ctx.fillStyle="#10131a";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(frame,0,0);
      if(!i){rec.start();snd.start();var start=performance.now()}
      elapsed+=frame.duration/1000;frame.close();frame=null;await new Promise(r=>setTimeout(r,Math.max(0,start+elapsed-performance.now())))}
    rec.stop();await finished;return new Blob(chunks,{type:"video/mp4"});
  }finally{if(rec?.state==="recording")rec.stop();frame?.close();dec?.close();stream.getTracks().forEach(t=>t.stop());await audio.close()}
}
