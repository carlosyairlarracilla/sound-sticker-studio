import {visualSource} from "./media.js";
import {zip} from "./zip.js";
export async function visualPack(group,name){
  if(group.length<3||group.length>30)throw Error("Selecciona una colección de 3 a 30 stickers.");
  if(group.some(x=>x.info.lado!==512||x.webp.size>500000||x.info.segundosAudio>10))throw Error("Este paquete requiere stickers de 512 px, hasta 500 KB y 10 segundos cada uno. Acorta los montajes más grandes.");
  const src=await visualSource(group[0].webp);try{
    const canvas=new OffscreenCanvas(96,96);canvas.getContext("2d").drawImage(await src.frame(0),0,0,96,96);
    const files=[["title.txt",new Blob([name])],["author.txt",new Blob(["Sound Sticker Studio"])],["tray.png",await canvas.convertToBlob({type:"image/png"})]];
    group.forEach((x,i)=>files.push(["sticker_"+(i+1)+".webp",x.webp]));return zip(files)
  }finally{src.close()}
}
