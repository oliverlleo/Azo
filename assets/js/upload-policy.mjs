// Mesmos formatos e teto do bucket azo-media. Verificação preliminar antes de processar o arquivo.
export async function validateMedia(file,path) {
  if(!file?.size || file.size>80*1024*1024)throw Error('Selecione um arquivo válido de até 80 MB.');
  const header=new Uint8Array(await file.slice(0,64).arrayBuffer());
  const prefix=(...bytes)=>bytes.every((value,i)=>header[i]===value);
  const tag=i=>String.fromCharCode(...header.slice(i,i+4));
  const brands=[];
  if(tag(4)==='ftyp'){
    const length=Math.min(new DataView(header.buffer).getUint32(0),header.length);
    for(let i=8;i+4<=length;i+=4)if(i!==12)brands.push(tag(i));
  }
  const avif=brands.some(b=>b==='avif'||b==='avis');
  const formats={
    'image/jpeg':[/\.jpe?g$|\.jfif$/i,prefix(255,216,255)],
    'image/png':[/\.png$/i,prefix(137,80,78,71,13,10,26,10)],
    'image/gif':[/\.gif$/i,/^GIF8[79]a$/.test(String.fromCharCode(...header.slice(0,6)))],
    'image/webp':[/\.webp$/i,tag(0)==='RIFF'&&tag(8)==='WEBP'],
    'image/avif':[/\.avif$/i,avif],
    'video/mp4':[/\.(mp4|m4v)$/i,!avif&&brands.some(b=>/^(iso.|mp4.|avc1|M4V |dash|MSNV)$/i.test(b))],
    'video/webm':[/\.webm$/i,prefix(26,69,223,163)&&String.fromCharCode(...header).includes('webm')]
  };
  const [extension,valid]=formats[file.type]??[];
  if(!valid || !extension.test(path))throw Error('O formato do arquivo não corresponde à extensão. Exporte a imagem ou o vídeo novamente.');
}
