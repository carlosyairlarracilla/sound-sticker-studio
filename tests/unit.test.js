import test from "node:test";
import assert from "node:assert/strict";
import {zip,unzip} from "../studio/zip.js";
test("respaldo ZIP preserva nombres, bytes y CRC",async()=>{const items=[["edición/voz.ogg",new Blob(["música"])],["studio.json",new Blob(["{}"])]];const result=await unzip(await zip(items));assert.deepEqual(result.map(r=>r[0]),items.map(r=>r[0]));assert.equal(await result[0][1].text(),"música")});
test("rechaza rutas que salen del paquete",async()=>{await assert.rejects(async()=>unzip(await zip([["../voice",new Blob(["x"])]])))});
test("rechaza CRC modificado",async()=>{const b=new Uint8Array(await (await zip([["x",new Blob(["dato"]) ]])).arrayBuffer());b[31]^=7;await assert.rejects(()=>unzip(new Blob([b])))});
test("rechaza directorio incompleto",async()=>{const b=await zip([]);await assert.rejects(()=>unzip(b.slice(0,12)))});
test("ZIP vacío permitido",async()=>{assert.deepEqual(await unzip(await zip([])),[])});
test("el adaptador detiene la operación con la creación desactivada",async()=>{global.window={SoundStickerTransport:{},require:()=>({isSoundStickerCreationEnabled:()=>false})};await import("../studio/vendor/wa.js");assert.equal(await window.SoundStickerTransport.wa.check(),false)});
test("sincronización y mezcla conservan la velocidad de la voz",async()=>{global.window={WAAS:{_internals:{}}};const {audioMix,position}=await import("../studio/media.js");const data=new Float32Array(48000).fill(.5);const buf={numberOfChannels:1,getChannelData:()=>data};const mix=audioMix(buf,null,{duration:1,aStart:0,delay:.5,volume:.5,vStart:0,originalVolume:0});assert.equal(mix[23000],0);assert.equal(mix[25000],.25);assert.equal(position(1.25,1,2,2,true),1.5)});

test("reconoce una respuesta asíncrona y una exportación por defecto",async()=>{
  global.window={SoundStickerTransport:{}, require:()=>({default:{isSoundStickerCreationEnabled:async()=>true}})};
  await import("../studio/vendor/wa.js?async-check");
  assert.equal(await window.SoundStickerTransport.wa.check(),true);
  window.require=()=>({});
  assert.equal(await window.SoundStickerTransport.wa.check(),null);
});
