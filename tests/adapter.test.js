import test from "node:test";
import assert from "node:assert/strict";
global.window={WAAS:{_internals:{}}}; const {send,sendConfirmation}=await import("../studio/wa-client.js");
function client({enabled=true,ack=1,withAudio=true,chatId="test",target="active",confirmed=true,rejectUpload=false}={}){
 const calls=[];const wa={check:()=>enabled,getActiveChat:()=>({id:{_serialized:chatId}}),getSelfChat:async()=>({id:{_serialized:"self"}}),
 uploadAudio:async blob=>{calls.push(["upload",blob.type]);if(rejectUpload)throw Error("WhatsApp rechazó el audio");return {local:true}},sendSticker:async chat=>{calls.push(["send",chat.id._serialized]);return {stickerAudio:withAudio}},waitForAck:async()=>ack,acknowledged:a=>a>=1};
 global.window={SoundStickerTransport:{wa}};
 global.chrome={scripting:{executeScript:async request=>request.func?[{result:await request.func(...request.args)}]:[]}};
 const run=()=>send({id:1},{webp:new Blob(["visual"]),ogg:new Blob(["audio"]),info:{segundosAudio:1}},target,"test",confirmed);
 return {run,calls};
}
test("editor deshabilitado permite un intento confirmado",async()=>{const c=client({enabled:false});assert.deepEqual(await c.run(),{confirmed:true});assert.equal(c.calls.length,2)});
test("cambio de destinatario aborta antes de la subida",async()=>{const c=client({chatId:"otro"});await assert.rejects(c.run,/Cambió el chat/);assert.equal(c.calls.length,0)});
test("el envío propio conserva audio y requiere acuse del servidor simulado",async()=>{const c=client({target:"self"});assert.deepEqual(await c.run(),{confirmed:true});assert.deepEqual(c.calls,[["upload","audio/ogg; codecs=opus"],["send","self"]])});
test("un mensaje sin audio no se presenta como confirmado",async()=>{await assert.rejects(client({withAudio:false}).run,/confirmar el audio/)});
test("un acuse pendiente deja el resultado incierto",async()=>{await assert.rejects(client({ack:0}).run,/Sin confirmación/)});


test("editor desconocido permite intento confirmado",async()=>{assert.deepEqual(await client({enabled:null}).run(),{confirmed:true})});
test("sin confirmación no sube medios",async()=>{const c=client({confirmed:false});await assert.rejects(c.run,/Confirma/);assert.deepEqual(c.calls,[])});
test("conserva el rechazo real y no envía el sticker",async()=>{const c=client({rejectUpload:true});await assert.rejects(c.run,/WhatsApp rechazó el audio/);assert.equal(c.calls.length,1)});
test("la confirmación advierte y muestra el destinatario",()=>{for(const flag of [false,null]){const text=sendConfirmation("ejemplo","Mi chat",flag);assert.match(text,/podría rechazarlo/);assert.match(text,/Mi chat/)}assert.doesNotMatch(sendConfirmation("ejemplo","Mi chat",true),/podría rechazarlo/)});
