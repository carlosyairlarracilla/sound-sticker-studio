// Integración con WhatsApp Web: usa sus propios módulos internos (window.require) para
// subir el audio, enviar el sticker con stickerAudio y abrir el diálogo nativo de "Reenviar".
(() => {
  const WAAS = window.SoundStickerTransport;
  const log = (lvl, ev, data) => WAAS.log(lvl, ev, data);
  const T = (k, vars) => (WAAS.t ? WAAS.t(k, vars) : k);
  const W = (WAAS.wa = {});

  function ns(name) {
    if (typeof window.importNamespace === "function") {
      try { const m = window.importNamespace(name); if (m) return m; } catch (e) { /* probar require */ }
    }
    return window.require(name);
  }
  function def(name) {
    const m = ns(name);
    return m && m.default !== undefined ? m.default : m;
  }
  const describeChat=()=>null;
  W.getActiveChat = function () {
    return ns("WAWebChatCollection").ChatCollection.getActive() || null;
  };

  W.getSelfChat = async function () {
    const Me = ns("WAWebUserPrefsMeUser");
    const CC = ns("WAWebChatCollection").ChatCollection;
    const getters = ["getMaybeMePnUser", "getMeUserOrThrow", "getMaybeMeLidUser"];
    let firstWid = null;
    for (const g of getters) {
      try {
        const wid = Me[g] && Me[g]();
        if (!wid) continue;
        firstWid = firstWid || wid;
        const c = CC.get(wid) || CC.get(String(wid._serialized || wid));
        if (c) { log("info", "chat-propio:encontrado", { via: g, chat: describeChat(c) }); return c; }
      } catch (e) { /* siguiente */ }
    }
    if (!firstWid) throw new Error(T("wa.noSelfWid"));
    const r = await ns("WAWebFindChatAction").findOrCreateLatestChat(firstWid, "forwardSelectedModals");
    const chat = r && (r.chat || r);
    log("info", "chat-propio:creado", { chat: describeChat(chat) });
    return chat;
  };

  // ------------------------------------------------------------ subida del audio
  function toB64(v) {
    if (v == null) return v;
    if (typeof v === "string") return v;
    const bytes = v instanceof ArrayBuffer ? new Uint8Array(v) : new Uint8Array(v.buffer || v);
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }
  function b64Len(s) { try { return atob(s).length; } catch (e) { return -1; } }

  const noopQpl = new Proxy({}, { get: () => () => undefined });

  W.uploadAudio = async function (oggBlob, seconds, chat) {
    const MT = ns("WAWebMmsMediaTypes").MEDIA_TYPES;
    let uploadOrigin = 1;
    try { uploadOrigin = def("WAWebMediaGetUploadOriginForChat")(chat); } catch (e) { log("warn", "subida:origen", e); }
    const params = {
      blob: oggBlob, type: MT.AUDIO, signal: new AbortController().signal, uploadQpl: noopQpl,
      uploadOrigin, fileOrigin: undefined, userUploadAttemptCount: 0, forwardedFromWeb: false, isViewOnce: false, isHdPhoto: false,
    };
    let res, via;
    try {
      const metrics = def("WAWebCreateMediaUploadMetrics")(params);
      res = await def("WAWebUploadManagerMainThread").encryptAndUpload(params, metrics);
      via = "MainThread";
    } catch (e) {
      log("warn", "subida:mainthread-fallo", e);
      res = await def("WAWebUploadManager").encryptAndUpload(params);
      via = "UploadManager";
    }
    const bytes = new Uint8Array(await oggBlob.arrayBuffer());
    const filehash = await WAAS._internals.sha256b64(bytes);
    const stickerAudio = {
      deprecatedMms3Url: res.url || undefined,
      directPath: res.directPath,
      mediaKey: toB64(res.mediaKey),
      mediaKeyTimestamp: res.mediaKeyTimestamp,
      filehash,
      encFilehash: toB64(res.encFilehash),
      size: bytes.length,
      mimetype: "audio/ogg; codecs=opus",
      duration: seconds,
    };
    let complete = null;
    try { complete = ns("WAWebSoundStickerUtils").isCompleteStickerAudio(stickerAudio); } catch (e) { complete = "error: " + e.message; }
    log(complete === true ? "info" : "error", "subida:audio", {
      via,
      tiposRespuesta: Object.fromEntries(Object.entries(res || {}).map(([k, v]) => [k, v == null ? String(v) : v.constructor ? v.constructor.name : typeof v])),
      directPath: stickerAudio.directPath ? stickerAudio.directPath.split("?")[0] : null,
      tieneUrl: !!stickerAudio.deprecatedMms3Url,
      mediaKeyBytes: b64Len(stickerAudio.mediaKey),
      encFilehashBytes: b64Len(stickerAudio.encFilehash),
      filehash, size: stickerAudio.size, duration: seconds,
      isCompleteStickerAudio: complete,
    });
    if (complete !== true) throw new Error(T("wa.invalidAudio", { val: complete }));
    return stickerAudio;
  };

  // ------------------------------------------------------------ envío del sticker
  W.sendSticker = async function (chat, webpBlob, info, stickerAudio) {
    const Opaque = def("WAWebMediaOpaqueData");
    const MediaPrep = def("WAWebMediaPrep");
    const opaque = await Opaque.createFromData(webpBlob, "image/webp");
    const data = {
      type: "sticker", mediaBlob: opaque, mimetype: "image/webp", size: webpBlob.size,
      fullWidth: info.lado || 512, fullHeight: info.lado || 512, isAnimated: !!info.isAnimated, emojis: ["🔊"],
    };
    const prep = new MediaPrep("sticker", Promise.resolve(data));
    log("info", "envio:preparado", { chat: describeChat(chat), webpBytes: webpBlob.size, conAudio: !!stickerAudio });
    const res = await prep.sendToChat({ chat, options: stickerAudio ? { stickerAudio } : {} });
    const OK = ns("WAWebSendMsgResultAction").SendMsgResult.OK;
    const msg = res && res.msg;
    const resumen = {
      resultado: res && res.messageSendResult,
      ok: res && res.messageSendResult === OK,
      msgId: msg && msg.id ? WAAS.maskIds(String(msg.id._serialized || msg.id)) : null,
      msgTieneStickerAudio: msg ? !!(msg.stickerAudio || (msg.attributes && msg.attributes.stickerAudio)) : null,
      ack: msg ? msg.ack : null,
    };
    log(resumen.ok ? "info" : "error", "envio:resultado", resumen);
    if (!resumen.ok) throw new Error(T("wa.sendFailed", { res: resumen.resultado }));
    return msg;
  };

  W.waitForAck = async function (msg, timeoutMs = 30000) {
    const ACK = ns("WAWebAck").ACK;
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const a = msg.ack;
      if (a >= ACK.SENT) { log("info", "envio:ack", { ack: a, ms: Date.now() - t0 }); return a; }
      if (a < 0) throw new Error(T("wa.msgError", { ack: a }));
      await new Promise((r) => setTimeout(r, 300));
    }
    log("warn", "envio:ack-tiempo-agotado", { ack: msg.ack });
    return msg.ack;
  };

  // Some client builds expose the feature query on a default export.
  W.check = async () => {
    try {
      const mod = ns("WAWebSoundStickerGating");
      const api = typeof mod?.isSoundStickerCreationEnabled === "function" ? mod : mod?.default;
      const value = await api?.isSoundStickerCreationEnabled?.();
      return typeof value === "boolean" ? value : null;
    } catch {
      return null;
    }
  };
  W.acknowledged = ack => Number.isFinite(ack) && ack >= ns("WAWebAck").ACK.SENT;
})();
