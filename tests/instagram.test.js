import test from 'node:test';
import assert from 'node:assert/strict';
import {reelCode,readReel,importReel,captureClip} from '../studio/instagram.js';
test('solo acepta enlaces de reels de Instagram HTTPS',()=>{
 assert.equal(reelCode('https://www.instagram.com/reels/Ab_12/'),'Ab_12');
 for(const u of ['https://evil.test/reel/abc/','https://www.instagram.com.evil.test/reel/abc/','http://www.instagram.com/reel/abc/','https://www.instagram.com/direct/'])assert.equal(reelCode(u),null);
});
function setup(){
 global.location={pathname:'/reel/abc/'};global.innerWidth=800;global.innerHeight=600;
 const video={currentSrc:'https://cdn.example/video.mp4',getBoundingClientRect:()=>({left:0,top:0,right:500,bottom:500})};
 global.document={querySelectorAll:()=>[video]};return video;
}
test('rechaza navegar a otro reel antes de descargar',async()=>{setup();global.fetch=()=>{throw Error('No debe descargar')};assert.match((await readReel('other')).error,/Cambió/)});
test('importa el archivo visible y valida su formato',async()=>{setup();global.fetch=async()=>new Response(new Uint8Array([0,0,0,20,102,116,121,112,0,0,0,0]));const r=await readReel('abc');assert.equal(r.type,'video/mp4');assert.equal(atob(r.base64).length,12)});
test('rechaza HTML y contenido demasiado grande',async()=>{setup();global.fetch=async()=>new Response('<html>login</html>');assert.match((await readReel('abc')).error,/completo/);global.fetch=async()=>new Response('x',{headers:{'content-length':String(33*1024*1024)}});assert.match((await readReel('abc')).error,/32 MB/)});
test('no importa contenido protegido',async()=>{setup().mediaKeys={};assert.match((await readReel('abc')).error,/protegido/)});
test('fallo de origen blob ofrece captura, no éxito falso',async()=>{global.chrome={scripting:{executeScript:async()=>[{result:{error:'No hay archivo'}}]}};await assert.rejects(()=>importReel(1,'abc'),/Capturar solo el reel/)});
test('captura sin audio detiene las pistas',async()=>{
 let stopped=false;const track={stop:()=>{stopped=true}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getDisplayMedia:async()=>({getAudioTracks:()=>[],getTracks:()=>[track]})}}});
 await assert.rejects(()=>captureClip(()=>{}),/Compartir audio/);assert.equal(stopped,true);
});

test('contador inicia solo con aviso de la captura correcta y elimina listener',async()=>{
 const {captureSelectedReel}=await import('../studio/instagram.js');let listener,removed=false,started=0;
 global.chrome={runtime:{onMessage:{addListener:fn=>listener=fn,removeListener:fn=>{removed=fn===listener}}},scripting:{executeScript:async req=>{
  const progressId=req.args[2];listener({type:'studio-reel-started',progressId},{tab:{id:99}});
  listener({type:'studio-reel-started',progressId},{tab:{id:7}});
  return [{result:{error:'fin simulado'}}];
 }}};
 await assert.rejects(()=>captureSelectedReel(7,'abc',()=>started++),/fin simulado/);
 assert.equal(started,1);assert.equal(removed,true);
});
