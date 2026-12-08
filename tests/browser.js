// Prueba aislada en Chromium mediante el protocolo DevTools sobre loopback.
import {spawn} from "node:child_process";
import {mkdtemp,rm,readFile} from "node:fs/promises";

import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
const root=path.resolve("studio"),profile=await mkdtemp(path.join(path.resolve(),"sticker-test-"));
const server=http.createServer(async(req,res)=>{try{const file=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!file.startsWith(root+path.sep))throw Error();res.setHeader("Content-Type",({".js":"text/javascript",".html":"text/html",".css":"text/css"})[path.extname(file)]||"application/octet-stream");res.end(await readFile(file))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const browser=spawn(process.env.STUDIO_BROWSER||"C:/Program Files/Google/Chrome/Application/chrome.exe",["--headless","--disable-crashpad-for-testing","--disable-gpu","--no-first-run","--disable-background-networking","--autoplay-policy=no-user-gesture-required","--user-data-dir="+profile,"--remote-debugging-port=0","about:blank"],{stdio:["ignore","ignore","inherit"],windowsHide:true});
let seq=0,socket;const requests=new Map();
async function connect(){
  for(let i=0;i<150;i++){
    if(browser.exitCode!==null)throw Error("Chromium terminó antes de iniciar DevTools");
    let endpoint;try{endpoint=await readFile(path.join(profile,"DevToolsActivePort"),"utf8")}catch{}
    if(endpoint){const [port,route]=endpoint.trim().split(/\r?\n/);socket=new WebSocket("ws://127.0.0.1:"+port+route);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j});socket.onmessage=e=>{const m=JSON.parse(e.data);requests.get(m.id)?.(m);requests.delete(m.id)};return}
    await new Promise(r=>setTimeout(r,100))
  }throw Error("El navegador no habilitó la conexión local de pruebas.");
}
function rpc(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>reject(Error("Tiempo agotado: "+method)),45000);requests.set(id,msg=>{clearTimeout(timer);msg.error?reject(Error(msg.error.message)):resolve(msg.result)});socket.send(JSON.stringify({id,method,params,sessionId}))})}
try{await connect();const {targetId}=await rpc("Target.createTarget",{url:"http://127.0.0.1:"+server.address().port+"/studio.html"});const {sessionId}=await rpc("Target.attachToTarget",{targetId,flatten:true});
 async function run(fn){const data=await rpc("Runtime.evaluate",{expression:"("+fn+")()",awaitPromise:true,returnByValue:true},sessionId);if(data.exceptionDetails)throw Error(data.exceptionDetails.exception?.description||data.exceptionDetails.text);return data.result.value}
 for(let attempt=0;attempt<100;attempt++){
  try{const ready=await run(()=>document.getElementById("title")?.textContent==="Inicio");if(ready)break;}catch(e){if(!/context|Cannot find/i.test(e.message))throw e;}
  await new Promise(r=>setTimeout(r,100));
 }
 const result=await run(async()=>{
  for(let i=0;i<100&&document.querySelector("#title")?.textContent!=="Inicio";i++)await new Promise(r=>setTimeout(r,50));
  if(document.getElementById("title")?.textContent!=="Inicio")throw Error("Falló el arranque del estudio");
  const {renderSticker,visualSource,decode,draw}=await import("./media.js");const {gif,mp4}=await import("./exports.js");const {save,records}=await import("./storage.js");
  const captureCanvas=document.createElement("canvas");captureCanvas.width=captureCanvas.height=64;
  const captureContext=captureCanvas.getContext("2d"),captureStream=captureCanvas.captureStream(20);
  const rec=new MediaRecorder(captureStream,{mimeType:"video/webm;codecs=vp8"}),chunks=[];
  const recorded=new Promise(resolve=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=()=>resolve(new Blob(chunks,{type:"video/webm"}));});
  rec.start();for(let i=0;i<12;i++){captureContext.fillStyle=i<6?"red":"blue";captureContext.fillRect(0,0,64,64);await new Promise(r=>setTimeout(r,50));}rec.stop();
  const captured=await recorded;captureStream.getTracks().forEach(t=>t.stop());
  const captureSource=await visualSource(captured);
  if(!Number.isFinite(captureSource.duration)||captureSource.duration<.3)throw Error("Duración de captura no resuelta");
  const capSettings={duration:.5,vStart:0,vLength:.5,speed:1,loop:false,zoom:1,fit:"contain",panX:.5,panY:.5,caption:""};
  const capSticker=await renderSticker(captureSource,new Float32Array(24000),capSettings,()=>{});captureSource.close();
  const capDecoder=new ImageDecoder({data:await capSticker.webp.arrayBuffer(),type:"image/webp",preferAnimation:true});await capDecoder.tracks.ready;
  const count=capDecoder.tracks.selectedTrack.frameCount;if(count<2)throw Error("Captura convertida a imagen estática");
  const probe=new OffscreenCanvas(1,1),pg=probe.getContext("2d");
  const first=(await capDecoder.decode({frameIndex:0})).image;pg.drawImage(first,0,0,1,1);const red=pg.getImageData(0,0,1,1).data[0];first.close();
  const last=(await capDecoder.decode({frameIndex:count-1})).image;pg.drawImage(last,0,0,1,1);const blue=pg.getImageData(0,0,1,1).data[2];last.close();capDecoder.close();
  if(red<150||blue<150)throw Error("Los fotogramas de la captura no cambian: "+JSON.stringify({red,blue,count}));
  const testFrame=new OffscreenCanvas(100,100),fg=testFrame.getContext("2d");fg.fillStyle="red";fg.fillRect(0,0,100,100);fg.fillStyle="blue";fg.fillRect(50,0,50,100);
  const out=new OffscreenCanvas(100,100),og=out.getContext("2d",{willReadFrequently:true});
  const base={fit:"contain",zoom:1,panX:.5,panY:.5,caption:""};
  draw(og,testFrame,{...base,watermarkMode:"crop",regionX:50,regionY:0,regionW:50,regionH:100});
  if(og.getImageData(50,50,1,1).data[2]!==255)throw Error("Recorte incorrecto");
  draw(og,testFrame,{...base,watermarkMode:"blur",regionX:40,regionY:30,regionW:20,regionH:40});
  const blurred=og.getImageData(50,50,1,1).data,unchanged=og.getImageData(10,50,1,1).data;
  if(!(blurred[0]>0&&blurred[2]>0&&unchanged[0]===255&&unchanged[2]===0))throw Error("Difuminado fuera de zona o ausente");
  const c=new OffscreenCanvas(100,100),g=c.getContext("2d");g.fillStyle="red";g.fillRect(12,12,30,30);
  const source=await visualSource(await c.convertToBlob({type:"image/png"}));const pcm=Float32Array.from({length:14400},(_,i)=>Math.sin(i*.05)*.2);
  const settings={duration:.3,vStart:0,vLength:.3,speed:1,loop:true,zoom:1,fit:"contain",panX:.5,panY:.5,caption:"Prueba"};
  const sticker=await renderSticker(source,pcm,settings,()=>{});source.close();
  const anim=await visualSource(sticker.webp),frame=await anim.frame(0);const width=frame.displayWidth;
  const audio=await decode(sticker.ogg);const wavHash=await WAAS._internals.sha256b64(new Uint8Array(await sticker.ogg.arrayBuffer()));
  const embedded=new TextDecoder().decode(WAAS._internals.readChunks(new Uint8Array(await sticker.webp.arrayBuffer())).find(c=>c.fourcc==="EXIF").data);
  const gifBlob=await gif(anim,settings),gifFrame=await visualSource(gifBlob);await gifFrame.frame(0);gifFrame.close();anim.close();const movie=await mp4(sticker);
  await save("stickers",{id:"demo",...sticker,name:"Prueba"});const stored=(await records("stickers"))[0];
  const {captureReelVideo}=await import("./instagram.js");
  const reel=document.createElement("video"),reelURL=URL.createObjectURL(movie);
  reel.style.cssText="position:fixed;left:0;top:0;width:240px;height:240px;z-index:9000";reel.muted=true;reel.volume=.4;reel.controls=true;reel.src=reelURL;document.body.append(reel);
  await new Promise((resolve,reject)=>{reel.onloadeddata=resolve;reel.onerror=reject;});
  const overlay=document.createElement("div");overlay.style.cssText="position:fixed;left:0;top:0;width:240px;height:240px;background:lime;z-index:9999";document.body.append(overlay);
  history.replaceState(null,"","/reel/fixture/");
  const pendingClean=captureReelVideo("fixture",500);
  await new Promise(r=>setTimeout(r,150));
  if(!reel.paused)throw Error("La captura inició la reproducción automáticamente");
  await reel.play();const clean=await pendingClean;
  history.replaceState(null,"","/studio.html");
  if(clean.error)throw Error("Captura limpia: "+clean.error);
  if(!reel.paused||!reel.muted||reel.volume!==.4||!reel.controls)throw Error("No restauró el reproductor");
  const cleanBlob=new Blob([Uint8Array.from(atob(clean.base64),c=>c.charCodeAt(0))],{type:"video/webm"});
  const cleanSource=await visualSource(cleanBlob),cleanFrame=await cleanSource.frame(0);
  const cleanCanvas=new OffscreenCanvas(1,1),cg=cleanCanvas.getContext("2d");cg.drawImage(cleanFrame,0,0,1,1);const pixel=cg.getImageData(0,0,1,1).data;
  if(pixel[1]>150&&pixel[0]<50)throw Error("Se capturó la interfaz superpuesta");
  if((await decode(cleanBlob)).duration<=0)throw Error("Captura sin audio");
  cleanSource.close();reel.remove();overlay.remove();URL.revokeObjectURL(reelURL);
  document.getElementById("volume").value=0;
  document.getElementById("caption").value="Anterior";
  const input=document.getElementById("videoFile"),transfer=new DataTransfer();
  transfer.items.add(new File([movie],"direct-video.mp4",{type:"video/mp4"}));input.files=transfer.files;input.dispatchEvent(new Event("change"));
  for(let i=0;i<400;i++){await new Promise(r=>setTimeout(r,50));if(!document.querySelector("main").inert)break;}
  const direct=(await records("stickers")).find(x=>x.name==="direct-video");
  if(!direct)throw Error("Conversión directa falló: "+document.getElementById("status").textContent);
  const directAudio=await decode(direct.ogg);
  if(direct.settings.volume!==1||direct.settings.caption!==""||direct.a!==null||directAudio.duration<.2)throw Error("Audio original o ajustes incorrectos");
  return {cleanReelCapture:true,captureAnimated:true,cropAndBlur:true,directVideo:true,width,audio:audio.duration,hash:embedded.includes(wavHash),gif:gifBlob.size,mp4:movie.size,persisted:stored.webp.size===sticker.webp.size};
 });assert.equal(result.width,512);assert.ok(Math.abs(result.audio-.3)<.03);assert.ok(result.hash&&result.persisted&&result.gif>500&&result.mp4>500);console.log(JSON.stringify(result));
}finally{socket?.close();browser.kill();server.close();await new Promise(r=>setTimeout(r,400));await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100}).catch(()=>{})}

