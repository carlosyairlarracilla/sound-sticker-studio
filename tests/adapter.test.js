import test from "node:test";
import assert from "node:assert/strict";
global.window={WAAS:{_internals:{}}}; const {send}=await import("../studio/wa-client.js");
function client({enabled=true,ack=1,withAudio=true,chatId="test",target="active"}={}){
 const calls=[];const wa={check:()=>enabled,getActiveChat:()=>({id:{_serialized:chatId}}),getSelfChat:async()=>({id:{_serialized:"self"}}),
 uploadAudio:async blob=>{calls.push(["upload",blob.type]);return {local:true}},sendSticker:async chat=>{calls.push(["send",chat.id._serialized]);return {stickerAudio:withAudio}},waitForAck:async()=>ack,acknowledged:a=>a>=1};
 global.window={SoundStickerTransport:{wa}};
 global.chrome={scripting:{executeScript:async request=>request.func?[{result:await request.func(...request.args)}]:[]}};
 const run=()=>send({id:1},{webp:new Blob(["visual"]),ogg:new Blob(["audio"]),info:{segundosAudio:1}},target,"test");
 return {run,calls};
}
test("sesión deshabilitada impide subir ambos medios",async()=>{const c=client({enabled:false});await assert.rejects(c.run,/deshabilitada/);assert.equal(c.calls.length,0)});
test("cambio de destinatario aborta antes de la subida",async()=>{const c=client({chatId:"otro"});await assert.rejects(c.run,/Cambió el chat/);assert.equal(c.calls.length,0)});
test("el envío propio conserva audio y requiere acuse del servidor simulado",async()=>{const c=client({target:"self"});assert.deepEqual(await c.run(),{confirmed:true});assert.deepEqual(c.calls,[["upload","audio/ogg; codecs=opus"],["send","self"]])});
test("un mensaje sin audio no se presenta como confirmado",async()=>{await assert.rejects(client({withAudio:false}).run,/confirmar el audio/)});
test("un acuse pendiente deja el resultado incierto",async()=>{await assert.rejects(client({ack:0}).run,/Sin confirmación/)});

