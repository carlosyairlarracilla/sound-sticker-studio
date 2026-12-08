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
async function loadAdapter(tab) {
  await chrome.scripting.executeScript({target:{tabId:tab.id},world:"MAIN",files:["transport-init.js","vendor/wa.js"]});
}
export const unknownCapability = "WhatsApp Web no confirmó si esta sesión permite enviar stickers con sonido. Espera a que carguen tus chats y vuelve a comprobar la sesión.";
export async function inspect(tab){await loadAdapter(tab);return execute(tab,async()=>{
  try{const req=window.require;if(!req)throw Error("Espera a que WhatsApp Web termine de cargar.");
    const me=req("WAWebUserPrefsMeUser"),user=me.getMaybeMePnUser?.()||me.getMaybeMeLidUser?.();
    if(!user)throw Error("Vincula WhatsApp Web con tu teléfono.");
    const active=req("WAWebChatCollection").ChatCollection.getActive();
    const enabled = await window.SoundStickerTransport.wa.check();
    return {enabled, name:active?.formattedTitle||active?.name||"", id:String(active?.id?._serialized||"")};
  }catch(e){return {error:"Sesión o integración no disponible. "+e.message}}
})}
export function sendConfirmation(name, recipient, enabled) {
  const warning = enabled === true ? "" : "WhatsApp no confirma la creación de stickers con sonido en su editor. Podemos intentar el envío desde Studio, pero WhatsApp podría rechazarlo.\n\n";
  return warning + "¿Intentar enviar «" + name + "» a " + recipient + "?";
}
export async function send(tab,item,target,expected,confirmed=false){
  if(confirmed!==true)throw Error("Confirma el envío antes de continuar.");
  await loadAdapter(tab);
  return execute(tab,async (visual,sound,info,target,expected,unknownText)=>{
    try{const w=window.SoundStickerTransport.wa;
      // Editor availability does not establish whether the transport accepts audio.
      // The user has confirmed this attempt; preserve the actual transport errors.
      const chat=target==="self"?await w.getSelfChat():w.getActiveChat();
      if(!chat||(target!=="self"&&String(chat.id._serialized)!==expected))throw Error("Cambió el chat. Revisa el destino.");
      const blob=(raw,type)=>new Blob([Uint8Array.from(atob(raw),x=>x.charCodeAt(0))],{type});
      const audio=await w.uploadAudio(blob(sound,"audio/ogg; codecs=opus"),info.segundosAudio,chat);
      const msg=await w.sendSticker(chat,blob(visual,"image/webp"),info,audio);
      if(!msg||!(msg.stickerAudio||msg.attributes?.stickerAudio))throw Error("No se pudo confirmar el audio en el mensaje. Revisa tu chat antes de repetir.");
      const ack=await w.waitForAck(msg);if(!w.acknowledged(ack))throw Error("Sin confirmación del servidor. Revisa tu chat antes de repetir.");
      return {confirmed:true};
    }catch(e){return {error:e.message}}
  },[await toBase64(item.webp),await toBase64(item.ogg),item.info,target,expected,unknownCapability]);
}
