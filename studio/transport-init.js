window.SoundStickerTransport = {
  log() {}, maskIds() {return ""},
  t(key,vars={}){return ({"wa.noSelfWid":"No se pudo identificar el chat propio.","wa.invalidAudio":"WhatsApp rechazó los metadatos del audio.","wa.sendFailed":"WhatsApp rechazó el envío.","wa.msgError":"WhatsApp indicó un error de entrega."})[key]||key},
  _internals:{async sha256b64(bytes){return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))))}}
};
