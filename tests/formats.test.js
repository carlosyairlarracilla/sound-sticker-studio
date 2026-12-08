import assert from "node:assert/strict";
import test from "node:test";
import {validateMedia} from "../studio/validate.js";
global.window={WAAS:{}};await import("../studio/vendor/convert.js");
const {buildOggOpus,exifWhatsApp,buildAnimatedWebp,readChunks,sha256b64}=window.WAAS._internals;
test("el WebP animado enlaza el Ogg mediante la huella de sus bytes",async()=>{
 const ogg=buildOggOpus([new Uint8Array([248,255,254])],0,960);await validateMedia(new Blob([ogg]),"audio/ogg");
 assert.ok(Buffer.from(ogg).includes(Buffer.from("OpusHead")));assert.ok(Buffer.from(ogg).includes(Buffer.from("OpusTags")));
 const hash=await sha256b64(ogg),exif=exifWhatsApp({"sound-sha256":hash});const still=Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA","base64");
 const webp=buildAnimatedWebp([{payload:still.subarray(12),hasAlpha:false,durationMs:20}],exif,1);
 await validateMedia(new Blob([webp]),"image/webp");
 const chunks=readChunks(webp);assert.deepEqual(chunks.map(x=>x.fourcc),["VP8X","ANIM","ANMF","EXIF"]);assert.equal(JSON.parse(new TextDecoder().decode(chunks.at(-1).data.subarray(26)))["sound-sha256"],hash);
});
test("una página HTML renombrada a MP3 se rechaza",async()=>await assert.rejects(()=>validateMedia(new Blob(["<html>"]),"audio/mpeg")));
