export const instagramOrigin = "https://www.instagram.com/*";
export function reelCode(url) {
  try {const u=new URL(url);return u.protocol==="https:"&&u.hostname==="www.instagram.com"?u.pathname.match(/^\/reels?\/([\w-]+)\/?$/)?.[1]||null:null;}catch{return null;}
}
export async function listReels(){
  const tabs=await chrome.tabs.query({url:instagramOrigin});
  return tabs.filter(t=>reelCode(t.url));
}
// Self-contained: runs only in the selected Instagram tab, without reading cookies.
export async function readReel(expectedCode){
  try{
    if(location.pathname.match(/^\/reels?\/([\w-]+)\/?$/)?.[1]!==expectedCode)throw Error("Cambió el reel. Actualiza la lista y vuelve a seleccionarlo.");
    const visible=[...document.querySelectorAll("video")].map(v=>{const r=v.getBoundingClientRect();return {v,area:Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0))};}).filter(x=>x.area>0).sort((a,b)=>b.area-a.area);
    const v=visible[0]?.v;if(!v)throw Error("Abre el reel y espera a que aparezca el video.");
    if(v.mediaKeys)throw Error("Este video está protegido y no se puede importar.");
    const url=v.currentSrc||v.src;if(!url)throw Error("Reproduce el reel unos segundos y vuelve a intentarlo.");
    if(!/^(https:|blob:)/.test(url))throw Error("El formato de origen no es compatible.");
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
    try{
      const response=await fetch(url,{signal:controller.signal});if(!response.ok)throw Error("No se pudo descargar el video visible.");
      const max=32*1024*1024;if(Number(response.headers.get("content-length"))>max)throw Error("El reel supera 32 MB.");
      const reader=response.body.getReader(),parts=[];let size=0;
      while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw Error("El reel supera 32 MB.");}parts.push(value);}
      const blob=new Blob(parts),bytes=new Uint8Array(await blob.arrayBuffer());
      const mp4=String.fromCharCode(...bytes.slice(4,8))==="ftyp",webm=bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163;
      if(!mp4&&!webm)throw Error("Instagram no expone un archivo de video completo.");
      let raw="";for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
      return {base64:btoa(raw),type:mp4?"video/mp4":"video/webm",ext:mp4?"mp4":"webm"};
    }finally{clearTimeout(timer);controller.abort();}
  }catch(e){return {error:e.name==="AbortError"?"La descarga agotó el tiempo de espera.":e.message};}
}
export async function importReel(tabId,code){
  const [r]=await chrome.scripting.executeScript({target:{tabId},world:"ISOLATED",func:readReel,args:[code]});
  const data=r?.result;if(!data||data.error)throw Error((data?.error||"Instagram no respondió.")+" Puedes usar Capturar solo el reel con audio.");
  return new File([Uint8Array.from(atob(data.base64),c=>c.charCodeAt(0))],"instagram-"+code+"."+data.ext,{type:data.type});
}
export async function captureClip(onStarted){
  const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true,preferCurrentTab:false});
  let timer,recorder;
  try{
    if(!stream.getAudioTracks().length)throw Error("Selecciona una pestaña y activa Compartir audio de la pestaña.");
    const mime=["video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mime)throw Error("Este navegador no puede grabar WebM con audio.");
    const parts=[];let size=0;recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1500000});
    const blob=await new Promise((resolve,reject)=>{
      recorder.ondataavailable=e=>{if(e.data.size){parts.push(e.data);size+=e.data.size;if(size>32*1024*1024){reject(Error("La captura supera 32 MB."));recorder.stop();}}};
      recorder.onerror=()=>reject(Error("No se pudo grabar la pestaña."));
      recorder.onstop=()=>resolve(new Blob(parts,{type:"video/webm"}));
      stream.getVideoTracks()[0].onended=()=>{if(recorder.state!=="inactive")recorder.stop();};
      recorder.start(250);timer=setTimeout(()=>{if(recorder.state!=="inactive")recorder.stop();},15000);
      onStarted();
    });
    if(!blob.size)throw Error("La captura está vacía.");
    return new File([blob],"instagram-captura.webm",{type:"video/webm"});
  }finally{clearTimeout(timer);if(recorder&&recorder.state!=="inactive")recorder.stop();stream.getTracks().forEach(t=>t.stop());}
}

// Runs in the selected tab. Captures media tracks, never the page pixels.
export async function captureReelVideo(expectedCode,maxMs=15000,progressId=null){
 let video,stream,recorder,timer,wasPaused,wasMuted,oldVolume,oldControls;const handlers=[];
 try{
  if(location.pathname.match(/^\/reels?\/([\w-]+)\/?$/)?.[1]!==expectedCode)throw Error("Cambió el reel. Vuelve a seleccionarlo.");
  video=[...document.querySelectorAll("video")].map(v=>{const r=v.getBoundingClientRect();return {v,area:Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0))};}).filter(x=>x.area>0).sort((a,b)=>b.area-a.area)[0]?.v;
  if(!video||!video.videoWidth)throw Error("Abre el reel y espera a que cargue el video.");
  if(video.mediaKeys)throw Error("No se puede capturar un video protegido.");
  if(typeof video.captureStream!=="function")throw Error("Este navegador no permite capturar el reproductor.");
  const mime=["video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime)throw Error("No hay un codificador de video compatible.");
  wasPaused=video.paused;wasMuted=video.muted;oldVolume=video.volume;oldControls=video.controls;
  video.pause();video.muted=false;video.volume=1;
  stream=video.captureStream();
  if(!stream.getVideoTracks().length||!stream.getAudioTracks().length)throw Error("Instagram no expone imagen y audio juntos para este reel. Importa el archivo original.");
  const source=video.currentSrc,parts=[];let size=0;
  recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000,audioBitsPerSecond:128000});
  const blob=await new Promise((resolve,reject)=>{
   recorder.ondataavailable=e=>{if(e.data.size){parts.push(e.data);size+=e.data.size;if(size>32*1024*1024){reject(Error("La captura supera 32 MB."));if(recorder.state!=="inactive")recorder.stop();}}};
   recorder.onerror=()=>reject(Error("Instagram impidió capturar el reproductor."));
   recorder.onstop=()=>resolve(new Blob(parts,{type:"video/webm"}));
   let elapsed=0,last=performance.now(),active=false,started=false;const armedAt=performance.now();
   const report=(state)=>{if(progressId&&typeof chrome!=="undefined"&&chrome.runtime?.sendMessage)chrome.runtime.sendMessage({type:"studio-reel-started",progressId,state,elapsed:Math.min(15,elapsed/1000)}).catch(()=>{});};
   const account=()=>{const now=performance.now();if(active)elapsed+=now-last;last=now;};
   const resume=()=>{
    if(video.paused||video.ended)return;
    account();if(!started){recorder.start(250);started=true;}else if(recorder.state==="paused")recorder.resume();
    active=true;report("recording");
   };
   const pause=()=>{account();active=false;if(recorder.state==="recording")recorder.pause();report("paused");};
   for(const [event,fn] of [["playing",resume],["pause",pause],["waiting",pause],["seeking",pause]]){video.addEventListener(event,fn);handlers.push([event,fn]);}
   report("waiting");
   timer=setInterval(()=>{
    account();
    if(location.pathname.match(/^\/reels?\/([\w-]+)\/?$/)?.[1]!==expectedCode||video.currentSrc!==source){reject(Error("Cambió el reel durante la captura. No se importó."));if(recorder.state!=="inactive")recorder.stop();return;}
    if(performance.now()-armedAt>120000){reject(Error("La captura se canceló por inactividad. Vuelve a intentarlo y pulsa reproducir en Instagram."));if(recorder.state!=="inactive")recorder.stop();return;}
    if(started&&(video.ended||elapsed>=Math.min(15000,Math.max(100,maxMs)))){active=false;if(recorder.state!=="inactive")recorder.stop();return;}
    report(active?"recording":started?"paused":"waiting");
   },200);

  });
  if(!blob.size)throw Error("La captura está vacía.");
  const bytes=new Uint8Array(await blob.arrayBuffer());let raw="";
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {base64:btoa(raw),type:"video/webm"};
 }catch(e){return {error:e.name==="SecurityError"?"Instagram no permite capturar este video. Importa el archivo original.":e.message};}
 finally{
  clearInterval(timer);for(const [event,fn] of handlers)video?.removeEventListener(event,fn);if(recorder&&recorder.state!=="inactive")recorder.stop();stream?.getTracks().forEach(t=>t.stop());
  if(video&&wasPaused!==undefined){video.muted=wasMuted;video.volume=oldVolume;video.controls=oldControls;if(wasPaused)video.pause();}
 }
}
export async function captureSelectedReel(tabId,code,onStarted=()=>{}){
 const progressId=crypto.randomUUID();
 const listener=(message,sender)=>{if(sender.tab?.id===tabId&&message?.type==="studio-reel-started"&&message.progressId===progressId)onStarted(message);};
 chrome.runtime.onMessage.addListener(listener);
 try{
 const [r]=await chrome.scripting.executeScript({target:{tabId},world:"ISOLATED",func:captureReelVideo,args:[code,15000,progressId]});
 const data=r?.result;if(!data||data.error)throw Error(data?.error||"Se cerró la pestaña durante la captura.");
 return new File([Uint8Array.from(atob(data.base64),c=>c.charCodeAt(0))],"instagram-"+code+"-captura.webm",{type:"video/webm"});
 }finally{chrome.runtime.onMessage.removeListener(listener);}
}
