export async function validateMedia(blob,type){
  const a=new Uint8Array(await blob.slice(0,64).arrayBuffer()),tag=(p,n)=>String.fromCharCode(...a.slice(p,p+n));
  const frame=a[0]===255&&(a[1]&224)===224;
  const match={
    "image/webp":tag(0,4)==="RIFF"&&tag(8,4)==="WEBP","image/png":a[0]===137&&tag(1,3)==="PNG","image/jpeg":a[0]===255&&a[1]===216,
    "image/gif":["GIF87a","GIF89a"].includes(tag(0,6)),"audio/wav":tag(0,4)==="RIFF"&&tag(8,4)==="WAVE",
    "audio/ogg":tag(0,4)==="OggS","audio/mpeg":frame||tag(0,3)==="ID3","audio/aac":frame||tag(0,3)==="ID3"||tag(0,4)==="ADIF",
    "audio/mp4":tag(4,4)==="ftyp","video/mp4":tag(4,4)==="ftyp","video/quicktime":["ftyp","moov","wide","mdat","free"].includes(tag(4,4)),
    "video/webm":a[0]===26&&a[1]===69&&a[2]===223&&a[3]===163
  };if(!match[type])throw Error("El contenido del archivo no coincide con su formato declarado.");
}
