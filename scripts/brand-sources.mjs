import sharp from 'sharp';
import {mkdir, writeFile} from 'node:fs/promises';
const sources={
  "drawing": "https://tsdr.uspto.gov/img/90115476/large",
  "mark": "https://uspto.report/TM/90115476/mark",
  "chicane": "https://trademarks.justia.com/media/image.php?serial=90115476",
  "logo": "https://uspto.report/TM/90115476/mark.png"
};
await mkdir('assets/originals',{recursive:true});
await writeFile('assets/source-urls.json', JSON.stringify(sources,null,2));
for (const [key,url] of Object.entries(sources)) {
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'follow'});
    if(!response.ok) throw new Error('HTTP '+response.status);
    const data=Buffer.from(await response.arrayBuffer());
    if(data.length>4000000) throw new Error('Too large');
    const {format,width,height} = await sharp(data).metadata();
    if(!['svg','png','jpeg','webp'].includes(format)) throw new Error('Format');
    if(format==='svg' && /<script|onload=|<foreignObject|<image\b|<!ENTITY/i.test(data.toString())) throw new Error('Unexpected SVG');
    await writeFile('assets/originals/'+key+'.'+format,data);
    const preview=await sharp(data,{density:format==='svg'?240:72})
      .resize(420,200,{fit:'inside',withoutEnlargement:format!=='svg'}).webp({lossless:true}).toBuffer();
    await writeFile('assets/'+key+'.webp',preview);
    console.log('Mark',key,format,width,height,data.length,preview.length);
    // Data URIs for the public, rasterized review sheet. Retain original files separately.
    if(data.length<150000) for(const chunk of data.toString('base64').match(/.{1,5000}/g)) console.log('Drawing',key+'.'+format,chunk);
if(preview.length<65000){
      for(const chunk of preview.toString('base64').match(/.{1,5000}/g)) console.log('Preview',key,chunk);
    }
  } catch(e){console.log('Unavailable',key,e.message)}
}
