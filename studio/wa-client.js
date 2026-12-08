import {toBase64} from "./media.js";
const pattern="https://web.whatsapp.com/*";
export async function waTab(open=false){
  const tabs=await chrome.tabs.query({url:pattern});
  const tab=tabs.find(t=>t.active)||tabs[0];if(open)return tab?chrome.tabs.update(tab.id,{active:true}):chrome.tabs.create({url:"https://web.whatsapp.com/"});
  if(!tab)throw Error("Abre WhatsApp Web y vincula tu cuenta.");return tab;
}
async function execute(tab,func,args=[]){
  const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:"MAIN",func,args});
  if(!r?.result||r.result.error)throw Error(r?.result?.error||"WhatsApp Web no respondió.");return r.result;
}
export async function inspect(tab){return execute(tab,()=>{
  try{const req=window.require;if(!req)throw Error("Espera a que WhatsApp Web termine de cargar.");
    const me=req("WAWebUserPrefsMeUser"),user=me.getMaybeMePnUser?.()||me.getMaybeMeLidUser?.();
    if(!user)throw Error("Vincula WhatsApp Web con tu teléfono.");
    const active=req("WAWebChatCollection").ChatCollection.getActive();
    return {enabled:req("WAWebSoundStickerGating").isSoundStickerCreationEnabled()===true,name:active?.formattedTitle||active?.name||"",id:String(active?.id?._serialized||"")};
  }catch(e){return {error:"Sesión o integración no disponible. "+e.message}}
})}
export async function send(tab,item,target,expected){
  await chrome.scripting.executeScript({target:{tabId:tab.id},world:"MAIN",files:["transport-init.js","vendor/wa.js"]});
  return execute(tab,async (visual,sound,info,target,expected)=>{
    try{const w=window.SoundStickerTransport.wa;if(!w.check())throw Error("La creación de stickers con audio está deshabilitada en esta sesión.");
      const chat=target==="self"?await w.getSelfChat():w.getActiveChat();
      if(!chat||(target!=="self"&&String(chat.id._serialized)!==expected))throw Error("Cambió el chat. Revisa el destino.");
      const blob=(raw,type)=>new Blob([Uint8Array.from(atob(raw),x=>x.charCodeAt(0))],{type});
      const audio=await w.uploadAudio(blob(sound,"audio/ogg; codecs=opus"),info.segundosAudio,chat);
      const msg=await w.sendSticker(chat,blob(visual,"image/webp"),info,audio);
      if(!msg||!(msg.stickerAudio||msg.attributes?.stickerAudio))throw Error("No se pudo confirmar el audio en el mensaje. Revisa tu chat antes de repetir.");
      const ack=await w.waitForAck(msg);if(!w.acknowledged(ack))throw Error("Sin confirmación del servidor. Revisa tu chat antes de repetir.");
      return {confirmed:true};
    }catch(e){return {error:e.message}}
  },[await toBase64(item.webp),await toBase64(item.ogg),item.info,target,expected]);
}
