import sharp from 'sharp';
import {mkdir, writeFile} from 'node:fs/promises';
const sources={
  "alpinestars": "https://cdn.prod.website-files.com/621d5b1216b8901776fa8604/621e8632590fab1e6fe72ce1_alpinestars.png",
  "bell-racing": "https://cdn.prod.website-files.com/621d5b1216b8901776fa8604/621e863454538462932a9ef8_Bell_Helmets.png",
  "hans": "https://cdn.prod.website-files.com/621d5b1216b8901776fa8604/621e863224e826ee5c84e299_Hans%20logo.png",
  "racequip": "https://cdn.prod.website-files.com/621d5b1216b8901776fa8604/621e86346b682123b80d8378_RaceQuip-800px.png",
  "simpson": "https://cdn.prod.website-files.com/621d5b1216b8901776fa8604/621e86327e35c104ca4ac08a_Simpson_800px.png",
  "bison": "https://bisontrack.com/cdn/shop/t/27/assets/bison-logo-dark_400x.png?v=109645684372395801951790446090",
  "fly-racing": "https://cdn11.bigcommerce.com/s-zz80yf09m/stencil/7c97ed90-da2d-013f-9fa8-1e8ff65b97b1/e/c42b71f0-d158-013f-99d0-6aff4a67bcd3/img/fly-logo-full-black.svg",
  "schroth": "https://www.hmsmotorsport.com/cdn/shop/files/SSP_Gold.svg?v=1747847287&width=300",
  "schuberth": "https://www.hmsmotorsport.com/cdn/shop/files/SCHUBERTH_Logo-V_4C_P_M.svg?v=1747847287&width=300",
  "cobra": "https://www.hmsmotorsport.com/cdn/shop/files/logo-cobra.svg?v=1747847287&width=300",
  "walero": "https://www.hmsmotorsport.com/cdn/shop/files/V0001967_WALERO_Walero.svg?v=1754318964&width=300",
  "seraphina": "https://www.hmsmotorsport.com/cdn/shop/files/V0001898_0001898_Seraphina-logo-01.svg?v=1762982552&width=300",
  "arai": "https://www.hmsmotorsport.com/cdn/shop/files/V0001046_0001046_arai_60846.svg?v=1762545033&width=300",
  "hytera": "https://www.hmsmotorsport.com/cdn/shop/files/V0001678_0001678_logo-hytera.svg?v=1762981738&width=300",
  "omp": "https://www.hmsmotorsport.com/cdn/shop/files/V0001446_0001446_OMPLOGO.svg?v=1754318963&width=300",
  "hjc": "https://www.hmsmotorsport.com/cdn/shop/files/V0001286_0001286_HJC.svg?v=1762982633&width=300",
  "racecom": "https://www.hmsmotorsport.com/cdn/shop/files/RaceComTracComMaster_FixedRacecomA_July2020.svg?height=50&v=1763082487",
  "takata": "https://www.hmsmotorsport.com/cdn/shop/files/TK-RA-O-Green-P-L_2013.svg?v=1747847287&width=80",
  "mark20": "https://www.hmsmotorsport.com/cdn/shop/files/V0001312_0001312_IOLOGO-high_res.svg?v=1762545395&width=300",
  "mark21": "https://www.hmsmotorsport.com/cdn/shop/files/XX00008_XX00017_Asset_1.svg?v=1762982385&width=300",
  "mark32": "https://www.hmsmotorsport.com/cdn/shop/files/V0001028_0001028_logo_1.svg?v=1762982102&width=300",
  "mark34": "https://www.hmsmotorsport.com/cdn/shop/files/V0001825_0001825_2020-headerlogo_1080x_f09ae4d1-0e84-41b7-8a70-b5e9b9513b0d.png?v=1762545369&width=300",
  "schuberth-performance": "https://www.hmsmotorsport.com/cdn/shop/files/Schuberth-Performance-Logo.svg?height=50&v=1763082209",
  "motorola": "https://raw.githubusercontent.com/simple-icons/simple-icons/develop/icons/motorola.svg"
};
await mkdir('assets/originals',{recursive:true});
await writeFile('assets/source-urls.json', JSON.stringify(sources,null,2));
for (const [key,url] of Object.entries(sources)) {
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error'});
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
    if(preview.length<65000){
      for(const chunk of preview.toString('base64').match(/.{1,5000}/g)) console.log('Preview',key,chunk);
    }
  } catch(e){console.log('Unavailable',key,e.message)}
}
