import {instagramOrigin,listReels,reelCode,importReel,captureSelectedReel} from "./instagram.js";
import {visualPack} from "./packs.js";
import {validateMedia} from "./validate.js";
import {types,extension,visualSource,decode,position,draw,audioMix,renderSticker} from "./media.js";
import {zip,unzip} from "./zip.js";
import {records,save,digest,rank} from "./storage.js";
import {download,gif,mp4} from "./exports.js";
import {inspect,send,waTab,sendConfirmation} from "./wa-client.js";
const $=id=>document.getElementById(id),el=(tag,txt)=>Object.assign(document.createElement(tag),txt===undefined?{}:{textContent:txt});
const status=msg=>$("status").textContent=msg;
let busy=false;
async function task(fn){if(busy)return;busy=true;document.querySelector("main").inert=true;try{await fn()}catch(e){status(e.message||String(e))}finally{busy=false;document.querySelector("main").inert=false}}
function button(title,fn){const b=el("button",title);b.onclick=()=>task(fn);return b}
const pages={home:"Inicio",stickers:"Explorar stickers",audios:"Explorar audios",edit:"Editor multimedia",library:"Mi biblioteca",collections:"Colecciones",whatsapp:"WhatsApp",settings:"Configuración",diag:"Diagnóstico"};
let page,assets=[],items=[],queue=[],source,audio,original,videoId,audioId,ctx,player,playToken=0,editId=null;
const urls=new Map();function url(blob){if(!urls.has(blob))urls.set(blob,URL.createObjectURL(blob));return urls.get(blob)}
function stop(){playToken++;source?.pause?.();try{player?.stop()}catch{}player=null;$("play").textContent="▶ Escuchar montaje"}
function show(id){stop();page=id;const section=["stickers","audios"].includes(id)?"search":id;
 document.querySelectorAll("main section").forEach(s=>s.hidden=s.id!==section);$("title").textContent=pages[id];
 [...$("nav").children].forEach(b=>b.setAttribute("aria-current",String(b.dataset.page===id)));
 if(section==="search"){$("results").replaceChildren();links()} if(id==="library"||id==="collections")gallery();if(id==="whatsapp")showQueue()}
for(const [id,label] of Object.entries(pages)){const b=button(label,()=>show(id));b.dataset.page=id;$("nav").append(b)}
const numeric=["duration","vStart","vLength","aStart","aLength","delay","volume","originalVolume","speed","zoom","panX","panY","regionX","regionY","regionW","regionH"];
function settings(){const s=Object.fromEntries(numeric.map(k=>[k,+$(k).value]));for(const k of ["name","caption","collection","tags","fit","watermarkMode"])s[k]=$(k).value.trim();s.loop=$("loop").checked;
 if(s.watermarkMode!=="none"&&(s.regionX+s.regionW>100||s.regionY+s.regionH>100))throw Error("La zona debe quedar dentro del video: posición + tamaño no puede superar 100 %.");
 if(!numeric.every(k=>Number.isFinite(s[k])&&$(k).checkValidity())||s.delay>=s.duration)throw Error("Revisa los tiempos. El retraso debe ser menor que la duración final.");
 if(isFinite(source?.duration)&&s.vStart>=source.duration)throw Error("El inicio visual queda fuera del archivo.");
 if(audio&&s.aStart>=audio.duration)throw Error("El inicio del audio queda fuera del archivo.");
 s.vLength=Math.min(s.vLength,(source?.duration??Infinity)-s.vStart);return s}
function mediaTile(name,file){const tile=el("div");tile.className="tile";const m=el(file.type.startsWith("audio/")?"audio":file.type.startsWith("video/")?"video":"img");m.src=url(file);if(m.tagName!=="IMG"){m.controls=true;m.preload="none"}else m.loading="lazy";tile.append(m,el("strong",name));return tile}
function fill(){const v=$("visual").value,a=$("sound").value;$("visual").replaceChildren(new Option("Seleccionar…",""));$("sound").replaceChildren(new Option("Audio original del video",""));
 $("assets").replaceChildren();for(const item of assets){const sound=item.file.type.startsWith("audio/");if(!sound)$("visual").add(new Option(item.name,item.id));if(sound||item.file.type.startsWith("video/"))$("sound").add(new Option(item.name,item.id));
 const tile=mediaTile(item.name,item.file);tile.append(button(sound?"Usar audio":"Editar",async()=>{show("edit");if(sound)$("sound").value=item.id;else{$("visual").value=item.id;editId=null;$("name").value=item.name.replace(/\.[^.]+$/,"")}await prepare(true)}));if(item.file.type.startsWith("video/"))tile.append(button("Convertir video con audio",()=>convertVideo(item)));$("assets").append(tile)}
 $("visual").value=v;$("sound").value=a;gallery()}
async function importAsset(name,blob){const type=types[extension(name)];if(!type)return false;
 if(!blob.size||blob.size>32*1024*1024)throw Error("Archivo vacío o mayor de 32 MB: "+name);
 await validateMedia(blob,type);const id=await digest(blob);if(assets.some(x=>x.id===id))return false;
 const file=new File([blob],name,{type});const item={id,name,file};if(type.startsWith("audio/")){item.seconds=(await decode(file)).duration;}await save("assets",item);assets.push(item);return true}
async function imports(files){let count=0,duplicates=0;
 let nestedBytes=0;try{for(const file of files){status("Importando "+file.name);
 if(["zip","wastickers"].includes(extension(file.name))){const entries=await unzip(file),lookup=new Map(entries);const manifest=lookup.get("studio.json");
 if(manifest){const data=JSON.parse(await manifest.text());if(data.version!==1||!Array.isArray(data.assets)||!Array.isArray(data.items))throw Error("Respaldo desconocido.");
 for(const a of data.assets){const blob=lookup.get(a.path);if(!blob||await digest(blob)!==a.id)throw Error("El respaldo contiene una fuente dañada.");if(await importAsset(a.name,blob))count++}
 for(const s of data.items){const webp=lookup.get(s.webp),ogg=lookup.get(s.ogg);if(!webp||!ogg||webp.size>1e6||ogg.size>1e6||!Number.isFinite(s.info?.segundosAudio)||s.info.segundosAudio<=0||s.info.segundosAudio>15||![192,256,384,512].includes(s.info.lado)||!s.settings||typeof s.name!=="string")throw Error("Sticker incompatible en el respaldo.");
 await validateMedia(webp,"image/webp");await validateMedia(ogg,"audio/ogg");const image=webp.slice(0,webp.size,"image/webp"),voice=ogg.slice(0,ogg.size,"audio/ogg");const id=await digest(new Blob([image,voice]));if(id!==s.id)throw Error("Sticker dañado.");
 if(!items.some(x=>x.id===id)){const item={...s,id,webp:image,ogg:voice};await save("stickers",item);items.push(item);count++}}
 }else{for(const [name,blob] of entries){if(["zip","wastickers"].includes(extension(name))){for(const [inner,b] of await unzip(blob)){nestedBytes+=b.size;if(nestedBytes>128*1024*1024)throw Error("El conjunto de paquetes supera 128 MB.");if(await importAsset(inner.split("/").pop(),b))count++}}else if(await importAsset(name.split("/").pop(),blob))count++}}}
 else if(await importAsset(file.name,file))count++;else duplicates++}
 status(count+" elementos importados"+(duplicates?" · "+duplicates+" duplicados o incompatibles":"")+".")
 }finally{fill()}}
$("files").onchange=e=>task(async()=>{await imports([...e.target.files]);e.target.value=""});for(const event of ["dragover","drop"])window.addEventListener(event,e=>{e.preventDefault();if(event==="drop")task(()=>imports([...e.dataTransfer.files]))});
function resetRegion(){for(const [k,v] of Object.entries({watermarkMode:"none",regionX:0,regionY:0,regionW:100,regionH:100}))$(k).value=v;}
async function convertVideo(item){
 resetRegion();
 stop();show("edit");editId=null;
 $("visual").value=item.id;$("sound").value="";
 for(const [key,value] of Object.entries({vStart:0,aStart:0,delay:0,volume:1,originalVolume:0,speed:1,fit:"contain",zoom:1,panX:.5,panY:.5,caption:"",collection:"",tags:""}))$(key).value=value;
 $("loop").checked=false;$("name").value=item.name.replace(/\.[^.]+$/,"");
 await prepare(true);
 if(!original)throw Error("Este video no tiene una pista de audio que el navegador pueda leer. Puedes agregar un audio en el editor.");
 const duration=Math.min(source.duration,original.duration);
 if(!Number.isFinite(duration)||duration<.1)throw Error("No se pudo determinar la duración del video.");
 if(duration>15){status("El video supera 15 segundos. Elige el tramo en el editor y pulsa Crear y guardar sticker.");return;}
 $("duration").value=$("vLength").value=$("aLength").value=duration;
 if($("reviewVideo").checked){await preview(0);status("Ajusta la zona de recorte o difuminado y revisa el video con el cursor. Después pulsa Crear y guardar sticker.");return;}
 await createSticker();
}
$("videoFile").onchange=e=>task(async()=>{
 const file=e.target.files[0];e.target.value="";if(!file)return;
 if(!types[extension(file.name)]?.startsWith("video/"))throw Error("Selecciona un video MP4, WebM o MOV compatible.");
 await importAsset(file.name,file);fill();
 const id=await digest(file);await convertVideo(assets.find(x=>x.id===id));
});
async function reviewImportedVideo(file){
 await importAsset(file.name,file);fill();const id=await digest(file);
 const previous=$("reviewVideo").checked;$("reviewVideo").checked=true;
 try{await convertVideo(assets.find(x=>x.id===id));status("Video importado. Escucha la vista previa para comprobar el audio, ajusta el tramo y crea el sticker.");}
 finally{$("reviewVideo").checked=previous;}
}
$("findReels").onclick=()=>task(async()=>{
 if(!await chrome.permissions.request({origins:[instagramOrigin]}))throw Error("Necesitamos permiso de Instagram para leer el reel seleccionado.");
 const tabs=await listReels();$("reelTab").replaceChildren();
 for(const tab of tabs){const option=new Option((tab.title||"Instagram")+" · "+reelCode(tab.url),String(tab.id));option.dataset.code=reelCode(tab.url);$("reelTab").add(option);}
 $("importReel").disabled=!tabs.length;
 status(tabs.length?"Selecciona la pestaña del reel que quieres importar.":"Abre el enlace del reel en una pestaña de este mismo Chrome y vuelve a buscar.");
});
$("importReel").onclick=()=>task(async()=>{
 const option=$("reelTab").selectedOptions[0];if(!option)throw Error("Busca y selecciona un reel abierto.");
 status("Importando el video visible de Instagram…");await reviewImportedVideo(await importReel(Number(option.value),option.dataset.code));
});
$("captureReel").onclick=()=>task(async()=>{
 const option=$("reelTab").selectedOptions[0];if(!option)throw Error("Primero pulsa Buscar reels abiertos y selecciona el reel.");
 const panel=$("captureProgress"),label=$("captureLabel"),bar=$("captureBar");let ticker;
 panel.hidden=false;label.textContent="Preparando el reproductor…";bar.removeAttribute("value");
 try{
  const file=await captureSelectedReel(Number(option.value),option.dataset.code,()=>{
   const started=performance.now();const update=()=>{
    const elapsed=Math.min(15,Math.floor((performance.now()-started)/1000));bar.value=elapsed;
    label.textContent=elapsed<15?"🔴 Grabando reel · "+elapsed+" / 15 s · No cambies de reel":"Finalizando la grabación…";
   };update();ticker=setInterval(update,250);
  });
  clearInterval(ticker);label.textContent="Preparando el video para el editor…";bar.removeAttribute("value");
  await reviewImportedVideo(file);
 }finally{clearInterval(ticker);panel.hidden=true;}

});
async function prepare(reset=false){stop();const v=assets.find(x=>x.id===$("visual").value),a=assets.find(x=>x.id===$("sound").value);
 if(v?.id!==videoId){source?.close();source=null;original=null;videoId=null;if(v){source=await visualSource(v.file);videoId=v.id;if(v.file.type.startsWith("video/"))try{original=await decode(v.file)}catch{} }}
 if(a?.id!==audioId){audio=null;audioId=null;if(a){audio=await decode(a.file);audioId=a.id}}
 if(!a){audio=original;audioId=null;}
 if(reset){if(source)$("vLength").value=isFinite(source.duration)?source.duration.toFixed(3):3;$("duration").value=Math.max(.1,Math.min(15,audio?.duration||3)).toFixed(2);$("aLength").value=$("duration").value;$("aStart").value=$("vStart").value=$("scrub").value=0}
 if(v){const matches=assets.filter(x=>x.file.type.startsWith("audio/")).map(x=>[rank(v.name,x.name)+(isFinite(source.duration)&&x.seconds?0.25*Math.max(0,1-Math.abs(source.duration-x.seconds)/Math.max(source.duration,x.seconds)):0),x]).sort((x,y)=>y[0]-x[0]);$("suggestion").textContent=matches[0]?.[0]>0?"Audio sugerido: "+matches[0][1].name:"";await preview(0)}
}
async function preview(t){if(!source)return;const s=settings();$("scrub").max=s.duration;$("clock").value=t.toFixed(2)+" s";draw($("preview").getContext("2d"),await source.frame(position(t,s.vStart,s.vLength,s.speed,s.loop)),s);wave(s)}
function mix(s){if(!audio)throw Error("Selecciona un audio reproducible.");return audioMix(audio,audioId?original:null,s)}
function wave(s){const c=$("wave"),g=c.getContext("2d");g.clearRect(0,0,c.width,c.height);if(!audio)return;
 const data=audio.getChannelData(0);g.fillStyle="#98cb94";for(let x=0;x<c.width;x++){const t=x/c.width*s.duration-s.delay;if(t<0||t>=s.aLength)continue;let peak=0;const i=Math.floor((s.aStart+t)*48000);for(let j=0;j<64;j+=4)peak=Math.max(peak,Math.abs(data[i+j]||0));const h=Math.min(78,peak*78*s.volume);g.fillRect(x,(80-h)/2,1,h)}}
$("visual").onchange=$("sound").onchange=()=>task(()=>prepare(true));
$("edit").addEventListener("change",e=>{if(!["visual","sound"].includes(e.target.id))task(async()=>{stop();await preview(+$("scrub").value)})});
$("scrub").oninput=()=>task(async()=>{stop();await preview(+$("scrub").value)});
$("play").onclick=async()=>{if(player){stop();return}if(busy)return;try{await prepare();if(!source)throw Error("Selecciona una imagen o video.");const s=settings(),pcm=mix(s);ctx??=new AudioContext();await ctx.resume();const b=ctx.createBuffer(1,pcm.length,48000);b.copyToChannel(pcm,0);player=ctx.createBufferSource();player.buffer=b;player.connect(ctx.destination);await source.play?.(s.vStart,s.speed);player.start();const start=ctx.currentTime,token=playToken;$("play").textContent="■ Detener";
 while(token===playToken&&ctx.currentTime-start<s.duration){const t=ctx.currentTime-start;$("scrub").value=t;await preview(t);await new Promise(r=>requestAnimationFrame(r))}if(token===playToken)stop()
 }catch(e){stop();status(e.message)}};
async function createSticker(){await prepare();if(!source)throw Error("Selecciona una imagen o video.");const s=settings(),raw=await renderSticker(source,mix(s),s,status);
 const id=await digest(new Blob([raw.webp,raw.ogg]));const item={...raw,id,name:s.name||"Mi sticker",collection:s.collection,tags:s.tags,settings:s,v:videoId,a:audioId,star:items.find(x=>x.id===(editId||id))?.star||false};
 await save("stickers",item);items=await records("stickers");editId=id;show("library");status("Sticker guardado. Puedes escucharlo o agregarlo a la cola de WhatsApp.")}
$("create").onclick=()=>task(createSticker);
async function reopen(item){if(!assets.some(x=>x.id===item.v))throw Error("Falta la fuente original. Importa el respaldo completo.");
 resetRegion();show("edit");editId=item.id;$("visual").value=item.v;$("sound").value=item.a||"";for(const [k,v] of Object.entries(item.settings)){if([...numeric,"name","caption","collection","tags","fit","watermarkMode"].includes(k))$(k).value=v} $("loop").checked=item.settings.loop;await prepare()}
async function backup(list=items,all=true){
 const selected=all?assets:assets.filter(a=>list.some(s=>s.v===a.id||s.a===a.id)),files=[],meta={version:1,assets:[],items:[]};
 for(const a of selected){const path="sources/"+a.id;files.push([path,a.file]);meta.assets.push({id:a.id,name:a.name,path})}
 for(const item of list){const webp="stickers/"+item.id+".webp",ogg="stickers/"+item.id+".ogg";files.push([webp,item.webp],[ogg,item.ogg]);meta.items.push({...item,webp,ogg})}
 files.push(["studio.json",new Blob([JSON.stringify(meta)])]);const packed=await zip(files);if(packed.size>96*1024*1024||files.length>512)throw Error("Este respaldo supera la capacidad de importación. Exporta cada colección por separado.");download(packed,"Sound-Sticker-Studio.zip")}
function gallery(){const filter=$("filter").value.toLowerCase(),groups=[...new Set(items.map(s=>s.collection||"Sin colección"))];
 $("groups").replaceChildren();$("collectionList").replaceChildren();for(const g of groups){$("collectionList").append(new Option(g));const group=items.filter(s=>(s.collection||"Sin colección")===g),card=el("div");card.className="tile";card.append(el("strong",g),el("small",group.length+" stickers"),button("Ver stickers",()=>{show("library");$("filter").value=g==="Sin colección"?"":g;gallery()}),button("Exportar colección",()=>backup(group,false)),button("WASTICKERS visual",async()=>download(await visualPack(group,g),g+".wastickers")));$("groups").append(card)}
 $("cards").replaceChildren();for(const s of items.filter(s=>(!$("stars").checked||s.star)&&[s.name,s.tags,s.collection].join(" ").toLowerCase().includes(filter))){
 const tile=mediaTile(s.name,s.webp),img=tile.querySelector("img"),aud=el("audio");aud.controls=true;aud.src=url(s.ogg);aud.onplay=()=>{img.src=url(s.webp)+"#"+Date.now()};tile.append(el("small",[s.collection,s.tags].filter(Boolean).join(" · ")),aud);
 tile.append(button(s.star?"★ Favorito":"☆ Favorito",async()=>{s.star=!s.star;await save("stickers",s);gallery()}),button("Editar copia",()=>reopen(s)),button("Agregar a cola",()=>{if(!queue.includes(s.id))queue.push(s.id);show("whatsapp")}),button("WebP",()=>download(s.webp,s.name+".webp")),button("Audio Opus",()=>download(s.ogg,s.name+".ogg")),button("GIF",async()=>{const src=await visualSource(s.webp);try{download(await gif(src,{...s.settings,vStart:0,vLength:s.info.segundosAudio,duration:s.info.segundosAudio,speed:1,fit:"contain",zoom:1,panX:.5,panY:.5,caption:"",loop:false,watermarkMode:"none"}),s.name+".gif")}finally{src.close()}}),button("MP4 con audio",async()=>{status("Exportando video…");download(await mp4(s),s.name+".mp4");status("MP4 exportado.")}),button("ZIP editable",()=>backup([s],false)));$("cards").append(tile)}
 if(!$("cards").childElementCount)$("cards").append(el("p","Ningún sticker coincide."))}
$("filter").oninput=$("stars").onchange=gallery;$("backup").onclick=()=>task(()=>backup());
function showQueue(){$("queue").replaceChildren();if(!queue.length)$("queue").append(el("p","La cola está vacía."));for(const id of queue){const s=items.find(x=>x.id===id);const line=el("div");line.append(el("strong",s.name),button("Revisar y enviar",async()=>{const tab=await waTab(),state=await inspect(tab),target=$("target").value;if(target==="active"&&!state.id)throw Error("Selecciona un chat en WhatsApp Web.");if(!confirm(sendConfirmation(s.name,target==="self"?"tu propio chat":state.name||state.id,state.enabled)))return;status("Esperando confirmación de WhatsApp…");await send(tab,s,target,state.id,true);queue=queue.filter(x=>x!==id);showQueue();status("Servidor de WhatsApp confirmó el mensaje. Comprueba el sonido en tu teléfono.")}),button("Quitar",()=>{queue=queue.filter(x=>x!==id);showQueue()}));$("queue").append(line)}}
$("openWA").onclick=()=>task(()=>waTab(true));async function session(){const state=await inspect(await waTab());return "Sesión vinculada · "+(state.enabled===null?"disponibilidad de stickers con sonido sin confirmar":state.enabled?"creación de audio habilitada":"editor con audio deshabilitado; puedes intentar el envío desde Studio")+" · Chat seleccionado: "+(state.name||"ninguno")}
$("inspect").onclick=()=>task(async()=>{$("session").textContent=await session()});$("diagnose").onclick=()=>task(async()=>{const cap=await WAAS.capabilities();let wa;try{wa=await session()}catch(e){wa=e.message}$("report").textContent="Codificador WebP: "+cap.webpEncode+"\nCodificador Opus: "+cap.opus+"\nDecodificador de animación: "+(typeof ImageDecoder!=="undefined")+"\n"+wa});
$("theme").value=localStorage.theme||"dark";function theme(){document.body.classList.toggle("light",$("theme").value==="light");localStorage.theme=$("theme").value}$("theme").onchange=theme;theme();
function links(){const q=encodeURIComponent($("query").value.trim());const engines=page==="audios"?[["MyInstants","https://www.myinstants.com/en/search/?name="+q]]:[["Tenor","https://tenor.com/search/"+q+"-gifs"],["GIPHY","https://giphy.com/search/"+q],["Sticker.fan","https://www.google.com/search?q=site%3Asticker.fan+"+q]];
 $("links").replaceChildren();for(const [label,url] of engines){const a=el("a",label+" ↗");a.className="pill";a.href=url;a.target="_blank";a.rel="noopener noreferrer";$("links").append(a)}}
$("query").oninput=links;
async function allowed(address){const u=new URL(address);if(u.protocol!=="https:"||u.username||u.password)throw Error("Usa una URL HTTPS directa.");if(!await chrome.permissions.request({origins:[u.origin+"/*"]}))throw Error("Permiso de lectura del dominio denegado.");return u}
async function remote(u){const res=await fetch(u,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error("El proveedor respondió "+res.status);const reader=res.body.getReader(),chunks=[];let n=0;while(true){const {done,value}=await reader.read();if(done)break;if((n+=value.length)>32*1024*1024){await reader.cancel();throw Error("Archivo mayor de 32 MB.")}chunks.push(value)}return new Blob(chunks,{type:res.headers.get("content-type")?.split(";")[0]||""})}
async function fetchAsset(address,name){const u=await allowed(address),b=await remote(u);let base=name||decodeURIComponent(u.pathname.split("/").pop());if(!types[extension(base)]){const ext=Object.keys(types).find(k=>types[k]===b.type);if(!ext)throw Error("El enlace debe apuntar a un archivo multimedia.");base+="."+ext}await imports([new File([b],base,{type:b.type})])}
$("fetchUrl").onclick=()=>task(()=>fetchAsset($("url").value));
$("searchForm").onsubmit=e=>{e.preventDefault();links();task(async()=>{const q=$("query").value.trim().toLowerCase(),results=$("results");results.replaceChildren();for(const item of assets.filter(x=>x.name.toLowerCase().includes(q)&&(page==="audios")===x.file.type.startsWith("audio/"))){const tile=mediaTile(item.name,item.file);tile.append(button("Usar en editor",async()=>{show("edit");$(item.file.type.startsWith("audio/")?"sound":"visual").value=item.id;await prepare(true)}));results.append(tile)}
 status("Buscando en Wikimedia Commons…");const u=await allowed("https://commons.wikimedia.org");const params=new URLSearchParams({action:"query",generator:"search",gsrsearch:q+" filetype:"+(page==="audios"?"audio":"bitmap"),gsrnamespace:"6",gsrlimit:"12",prop:"imageinfo",iiprop:"url|mime",iiurlwidth:"160",format:"json",origin:"*"});
 const data=JSON.parse(await (await remote(u.origin+"/w/api.php?"+params)).text());if(data.error)throw Error(data.error.info);
 for(const file of Object.values(data.query?.pages||{})){const info=file.imageinfo?.[0];if(!info||!Object.values(types).includes(info.mime))continue;
 const card=el("div");card.className="tile";const name=file.title.replace(/^File:/,"");const preview=el(page==="audios"?"audio":"img");preview.src=info.thumburl||info.url;preview.controls=true;preview.referrerPolicy="no-referrer";card.append(preview,el("strong",name),button("Importar",()=>fetchAsset(info.url,name)));const link=el("a","Fuente y licencia ↗");link.href=info.descriptionurl;link.target="_blank";link.rel="noreferrer";card.append(link);results.append(card)}
 status(results.childElementCount+" resultados. También puedes abrir los catálogos externos.")})};
assets=await records("assets");items=await records("stickers");fill();show("home");
