const api=window.WAAS, internals=api._internals;
export const types={gif:"image/gif",webp:"image/webp",apng:"image/png",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime",mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",opus:"audio/ogg",m4a:"audio/mp4",aac:"audio/aac"};
export const extension=name=>name.split(".").pop().toLowerCase();
export function position(t,start,length,speed,loop){
  const time=t*speed;return start+(loop?time%length:Math.min(time,Math.max(0,length-.001)));
}
function once(el,event){return new Promise((resolve,reject)=>{
  const done=ok=>{clearTimeout(timer);el.removeEventListener(event,yes);el.removeEventListener("error",no);ok?resolve():reject(Error("No se pudo decodificar el medio."))};
  const yes=()=>done(true),no=()=>done(false),timer=setTimeout(no,12000);
  el.addEventListener(event,yes);el.addEventListener("error",no);
})}
export async function visualSource(file){
  if(file.type.startsWith("video/")){
    const el=document.createElement("video"),url=URL.createObjectURL(file);el.muted=true;el.preload="auto";
    try{const ready=once(el,"loadeddata");el.src=url;await ready;
    // MediaRecorder WebM often omits duration metadata. Resolve the end before
    // deciding frame count; Infinity must never mean a still image for video.
    if(!Number.isFinite(el.duration)){
      const end=once(el,"seeked");el.currentTime=1e10;await end;
      if(!Number.isFinite(el.duration)||el.duration<=0)throw Error("No se pudo determinar la duración de la grabación. Exporta el video como MP4 e impórtalo de nuevo.");
      const rewind=once(el,"seeked");el.currentTime=0;await rewind;
    }
    const duration=el.duration;
    if(!(duration>0))throw Error("El video no contiene una duración válida.");
    let playing=false;
    return {duration,animated:true,
      async frame(t){const target=Math.max(0,Math.min(t,Math.max(0,duration-.001)));
        if(playing){if(Math.abs(el.currentTime-target)>.25)el.currentTime=target;return el;}
        if(Math.abs(el.currentTime-target)>.001){const seek=once(el,"seeked");el.currentTime=target;await seek}return el},
      async play(t,speed){await this.frame(t);el.playbackRate=speed;await el.play();playing=true;},
      pause(){playing=false;el.pause();},
      close(){playing=false;el.pause();el.removeAttribute("src");el.load();URL.revokeObjectURL(url)}}}
    catch(e){URL.revokeObjectURL(url);throw e}
  }
  const decoder=new ImageDecoder({data:await file.arrayBuffer(),type:file.type,preferAnimation:true});
  try{await decoder.tracks.ready;const n=decoder.tracks.selectedTrack.frameCount;
    if(n>1800)throw Error("La animación supera 1800 cuadros.");
    let end=0,active=-1,image;const ends=[];
    for(let i=0;i<n;i++){const f=(await decoder.decode({frameIndex:i})).image;
      end+=Math.max(.008,(f.duration||100000)/1e6);ends.push(end);f.close()}
    return {duration:n===1?Infinity:end,async frame(t){let i=ends.findIndex(s=>s>t);if(i<0)i=n-1;
      if(active!==i){image?.close();image=(await decoder.decode({frameIndex:i})).image;active=i}return image},close(){image?.close();decoder.close()}};
  }catch(e){decoder.close();throw e}
}
export async function decode(file){const ctx=new OfflineAudioContext(1,1,48000);return ctx.decodeAudioData(await file.arrayBuffer())}
export function audioMix(audio,original,settings){
  const {duration,aStart,delay,volume,vStart,originalVolume}=settings;
  const out=new Float32Array(Math.round(duration*48000));
  function add(buf,start,offset,gain,length=Infinity){if(!buf||!gain)return;
    for(let ch=0;ch<buf.numberOfChannels;ch++){const data=buf.getChannelData(ch);
      for(let i=Math.max(0,Math.round(offset*48000));i<Math.min(out.length,Math.round((offset+length)*48000));i++){
        const idx=i+Math.round((start-offset)*48000);
        if(idx>=0&&idx<data.length)out[i]+=data[idx]*gain/buf.numberOfChannels;
      }
    }
  }
  add(audio,aStart,delay,volume,settings.aLength??Infinity);add(original,vStart,0,originalVolume);
  return out.map(v=>Math.min(1,Math.max(-1,v)));
}
export function draw(ctx,frame,s){
  const side=ctx.canvas.width,w=frame.displayWidth||frame.videoWidth||frame.width,h=frame.displayHeight||frame.videoHeight||frame.height;
  const mode=s.watermarkMode||"none";
  const x=Math.max(0,Math.min(.99,(s.regionX??0)/100)),y=Math.max(0,Math.min(.99,(s.regionY??0)/100));
  const rw=Math.max(.01,Math.min(1-x,(s.regionW??100)/100)),rh=Math.max(.01,Math.min(1-y,(s.regionH??100)/100));
  const crop=mode==="crop",sw=crop?w*rw:w,sh=crop?h*rh:h;
  const scale=(s.fit==="cover"?Math.max:Math.min)(side/sw,side/sh)*s.zoom;
  const dx=(side-sw*scale)*s.panX,dy=(side-sh*scale)*s.panY;
  ctx.clearRect(0,0,side,side);
  ctx.drawImage(frame,crop?w*x:0,crop?h*y:0,sw,sh,dx,dy,sw*scale,sh*scale);
  if(mode==="blur"){
    ctx.save();ctx.beginPath();ctx.rect(dx+w*x*scale,dy+h*y*scale,w*rw*scale,h*rh*scale);ctx.clip();
    ctx.filter="blur("+Math.max(5,side*.035)+"px)";
    ctx.drawImage(frame,dx,dy,w*scale,h*scale);ctx.restore();
  }
  if(s.caption){ctx.font="bold "+Math.round(side*.077)+"px system-ui";ctx.textAlign="center";ctx.lineWidth=side*.011;ctx.strokeStyle="#151515";ctx.fillStyle="white";ctx.strokeText(s.caption,side/2,side*.9,side*.94);ctx.fillText(s.caption,side/2,side*.9,side*.94)}
}
export async function renderSticker(source,pcm,s,progress){
  const {packets,preSkip}=await api.encodeOpus([pcm]);const bytes=internals.buildOggOpus(packets,preSkip,pcm.length);
  const exif=internals.exifWhatsApp({"sticker-pack-id":"sound-sticker-studio","sticker-pack-name":s.collection||"Personal","sticker-pack-publisher":"Sound Sticker Studio",emojis:["🔊"],"sound-sha256":await internals.sha256b64(bytes)});
  if(bytes.length>1e6)throw Error("El audio supera 1 MB.");
  for(const [side,fps,q] of [[512,15,.82],[384,12,.7],[256,10,.6],[192,8,.52]]){
    const canvas=new OffscreenCanvas(side,side),ctx=canvas.getContext("2d"),dest=new OffscreenCanvas(side,side),dc=dest.getContext("2d");
    const n=source.animated||isFinite(source.duration)?Math.ceil(s.duration*fps):1,frames=[];let size=0;
    for(let i=0;i<n;i++){const t=i*s.duration/n;
      draw(ctx,await source.frame(position(t,s.vStart,s.vLength,s.speed,s.loop)),s);
      const frame=await api.encodeStaticFrame(canvas,q,dest,dc);size+=frame.payload.length+24;
      if(size>1e6)break;
      frames.push({...frame,durationMs:Math.round((i+1)*s.duration*1000/n)-Math.round(t*1000)});
      progress(Math.round(100*(i+1)/n)+" % · "+side+" px");
    }
    if(frames.length!==n)continue;const webp=internals.buildAnimatedWebp(frames,exif,side);
    if(webp.length<=1e6)return {webp:new Blob([webp],{type:"image/webp"}),ogg:new Blob([bytes],{type:"audio/ogg; codecs=opus"}),info:{lado:side,isAnimated:true,segundosAudio:pcm.length/48000}};
  }
  throw Error("El sticker supera 1 MB. Acorta la duración.");
}
export async function toBase64(blob){const bytes=new Uint8Array(await blob.arrayBuffer());let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
