import sharp from 'sharp';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
const rows=[
 "https://www.hmsmotorsport.com/products/alpinestars-supertech-ultra-suit-fia-8856-2018-sfi-3-4a",
 "https://www.hmsmotorsport.com/products/alpinestars-stella-gp-pro-comp-v3-suit-fia-sfi",
 "https://www.hmsmotorsport.com/products/astars-tech-1-zx-v4-gloves-sfi-3-3-5-fia-8856-2018",
 "https://www.hmsmotorsport.com/products/astars-tech-1-start-v3-gloves-sfi-3-3-5-fia-8856-2018",
 "https://www.hmsmotorsport.com/products/astars-sp-shoes-sfi-3-3-5-fia-8856-2018",
 "https://www.hmsmotorsport.com/products/astars-zx-top-evo-v3-long-sleeve-sfi-3-3-fia-8856-2018",
 "https://www.hmsmotorsport.com/products/astars-kmx-9-v3-kart-suit-fia-8877-2022",
 "https://www.hmsmotorsport.com/products/astars-tech-1-kx-v3-karting-shoe-fia",
 "https://www.hmsmotorsport.com/products/astars-kmx-9-v3-youth-karting-suite-graphic-3-fia-8877-2022-grade-1",
 "https://www.hmsmotorsport.com/products/tech-1k-race-v2-pure-karting-gloves",
 "https://www.alpinestars.com/collections/auto/products/tech-1-race-v4-gloves",
 "https://www.hmsmotorsport.com/products/arai-gpv-r-helmet-white-sa-2025",
 "https://www.hmsmotorsport.com/products/arai-gp-j3-helmet",
 "https://www.hmsmotorsport.com/products/arai-sk-6-kart-helmet",
 "https://www.hmsmotorsport.com/products/arai-skv-r-helmet-white-k-2025",
 "https://www.hmsmotorsport.com/products/arai-gpv-r-visor",
 "https://www.hmsmotorsport.com/products/arai-ck-6-cheekpads",
 "https://www.us.bellracing.com/p/mag-sa2025/",
 "https://www.us.bellracing.com/p/k1-sport/",
 "https://www.us.bellracing.com/p/m8-sport/",
 "https://www.us.bellracing.com/p/xd7-ultra/",
 "https://www.us.bellracing.com/p/rs7-pro-sa2025/",
 "https://www.us.bellracing.com/p/rs7-k-k2025/",
 "https://www.us.bellracing.com/p/rs7-k-stamina-sa2025/",
 "https://www.us.bellracing.com/p/rs7-k-ultra/",
 "https://www.us.bellracing.com/p/kc7-cmr-helmet/",
 "https://www.us.bellracing.com/p/shield-se07-3mm/",
 "https://www.us.bellracing.com/p/shield-se07-3mm/",
 "https://www.us.bellracing.com/p/air-intake-central-kit/",
 "https://www.us.bellracing.com/p/pivot-kit-mag-mag-rally/",
 "https://bisontrack.com/products/bison-bright-future-colorway-motorcycle-racing-suits",
 "https://bisontrack.com/products/bison-bright-future-colorway-thor-1-motorcycle-racing-suit",
 "https://bisontrack.com/products/bison-maverick-colorway-thor-1-motorcycle-racing-suit",
 "https://bisontrack.com/products/bison-maverick-colorway-thor-2-motorcycle-racing-suit",
 "https://bisontrack.com/products/bison-bright-future-colorway-motorcycle-racing-gloves",
 "https://bisontrack.com/collections/bison-ready-to-wear-gloves/products/bison-bright-future-colorway-motorcycle-racing-thor-2-gloves",
 "https://bisontrack.com/collections/bison-ready-to-wear-gloves/products/bison-bright-future-colorway-motorcycle-thor-3-racing-gloves",
 "https://bisontrack.com/collections/bison-ready-to-wear-gloves/products/bison-thor-4-custom-motorcycle-racing-gloves-copy",
 "https://bisontrack.com/products/bison-maverick-colorway-motorcycle-thor-4-racing-gloves",
 "https://www.hmsmotorsport.com/products/chicane-racing-mens-gt3-race-shoe",
 "https://www.hmsmotorsport.com/products/chicane-racing-womens-gt3-race-shoe",
 "https://www.hmsmotorsport.com/products/cobra-imola-profit-grp-fia-8855-1999-pro-fit-black-spacer-fabric-all-over",
 "https://www.flyracing.com/kinetic-lite-helmet/",
 "https://www.flyracing.com/kinetic-verdict-helmet/",
 "https://www.flyracing.com/kinetic-verdict-kryptek-helmet/",
 "https://www.flyracing.com/formula-cp-solid-helmet/",
 "https://www.flyracing.com/formula-cc-glide-helmet/",
 "https://www.flyracing.com/formula-s-carbon-helmet-2024/",
 "https://www.flyracing.com/formula-s-carbon-protocol-helmet/",
 "https://www.hmsmotorsport.com/products/gforce-racing-gear-rookie-helmet-sfi-24-1",
 "https://www.simpsonraceproducts.com/products/head_and_neck_restraints/hans/hans_iii/parts/DK14237411SFI",
 "https://www.simpsonraceproducts.com/products/head_and_neck_restraints/hans/hans_iv/parts/H4M20PASFI",
 "https://www.hmsmotorsport.com/products/hjc-h10-lightweight-fiberglass-helmet",
 "https://www.hmsmotorsport.com/products/rad-hytera-bd502-uhf-48-ch-business-digital-radio-4w",
 "https://www.hmsmotorsport.com/products/hytera-tc508-analog-uhf-16-channel-radio-4w",
 "https://www.hmsmotorsport.com/products/i-o-port-seat-back-brace",
 "https://www.hmsmotorsport.com/products/motorola-cm200d-uhf-radioradio-see-notes-for-more-details",
 "https://www.hmsmotorsport.com/products/omp-tecnica-super-light-fia-8856-2018",
 "https://www.hmsmotorsport.com/products/omp-first-elle-2-layer-womans-suit-fia8856-2018-color",
 "https://www.hmsmotorsport.com/products/omp-tecnica-gloves-my2021-external-seams-fia8856-2018",
 "https://www.hmsmotorsport.com/products/omp-first-shoes-my2021-fia-8865-2018",
 "https://www.hmsmotorsport.com/products/omp-ks-3-karting-shoes-my2021",
 "https://www.hmsmotorsport.com/products/omp-seat-hrc-r-air-carbon-fia-8855-1999-seat-size-large",
 "https://www.hmsmotorsport.com/products/racecom-headset-w-push-to-talk-on-earcup-noise-canceling-mic-flexible-boom",
 "https://www.hmsmotorsport.com/products/racecom-headset-for-dual-radios-separate-push-to-talk-on-each-earcup-flixible-boom-mic",
 "https://www.hmsmotorsport.com/products/traccom-helmet-kit-w-adapter-helmet-kit-w-speakers-and-boom-mic-imsa-male-end-traccom-5ft-adapter-cord",
 "https://www.hmsmotorsport.com/products/racecom-portable-car-harness-integrated-box",
 "https://www.hmsmotorsport.com/products/traccom-version-4-intercom",
 "https://www.holley.com/products/safety_equipment/helmets/helmets/pro25_helmet/parts/277115RQP",
 "https://www.holley.com/products/safety_equipment/belts/6_point_harnesses/parts/712002RQP",
 "https://www.hmsmotorsport.com/products/schroth-enduro-2x2",
 "https://www.hmsmotorsport.com/products/schroth-flexi-2x2",
 "https://www.hmsmotorsport.com/products/schroth-formula-2x2",
 "https://www.hmsmotorsport.com/products/shr-super-sport-xlt-20-degree-fia",
 "https://www.hmsmotorsport.com/products/schroth-shr-flex-sfi-38-1-cutout-for-collar-bone-with-comfort-pads-includes-helmet-posts",
 "https://www.hmsmotorsport.com/products/schuberth-sp1-evo-carbon-sa2025",
 "https://www.hmsmotorsport.com/products/schuberth-sp1-hybrid-sa2025",
 "https://www.hmsmotorsport.com/products/schuberth-sk1-carbon-evo-karting-helmet",
 "https://www.hmsmotorsport.com/products/schuberth-dual-locking-visors-1",
 "https://www.hmsmotorsport.com/products/schuberth-cheekpads-sp1-sf4",
 "https://www.hmsmotorsport.com/products/seraphina-inherent-flame-resistant-fabric-womens-long-sleeve-mock-neck-shirt",
 "https://www.simpsonraceproducts.com/products/helmets/accessories/automotive/shields_and_visors/viper/parts/VPR03",
 "https://www.simpsonraceproducts.com/products/head_and_neck_restraints/accessories/anchors/parts/M61HAKSAH",
 "https://www.simpsonraceproducts.com/products/head_and_neck_restraints/hybrid/hybrid_s/parts/HYSSML11PA",
 "https://www.hmsmotorsport.com/products/stand-21-club-series-3-20-degree",
 "https://www.hmsmotorsport.com/products/takata-race-4-snap",
 "https://www.hmsmotorsport.com/products/takata-race4-asm-3in-shoulder-2in-lap-belt-pull-up-lap-adjuster-bolt-on-attachments",
 "https://www.hmsmotorsport.com/products/takata-drift-iii-snap",
 "https://www.hmsmotorsport.com/products/takata-drift-iii-bolt",
 "https://www.hmsmotorsport.com/products/takata-race-2x2",
 "https://www.hmsmotorsport.com/products/walero-sfi-long-tops"
];
fs.mkdirSync('assets',{recursive:true});
const htmlDecode=s=>s?.replaceAll('&amp;','&').replaceAll('&#x2F;','/').replaceAll('&quot;','"').trim();
const get=async url=>{
 const r=await fetch(url,{signal:AbortSignal.timeout(13000),headers:{'User-Agent':'Mozilla/5.0 (compatible; ApexRelayCatalogReview/1.0)'}});
 if(!r.ok)throw Error('HTTP '+r.status);return r;
};
const mediaUrl=(src,url)=>{try {const u=new URL(htmlDecode(src),url);if(u.protocol!=='https:'||!/\.(?:com|net|org|co|io|us|cloud|shop)$/i.test(u.hostname))return;return u.href}catch{return}};
const chunks=(type,i,data)=>{for(const chunk of data.toString("base64").match(/.{1,6500}/g)) console.log(type,i,chunk)};
const parse=html=>{try{return JSON.parse(html)}catch{return null}};
const group=Number(process.argv[2]);
for(let i=0;i<rows.length;i++){
 if(i%7!==group)continue;
 const url=rows[i];
 try {
  const source={i,url,images:[],variants:[]};const add=im=>{const link=mediaUrl(im,url);if(im&&link&&!source.images.includes(link))source.images.push(link)};
  if(url.includes("hmsmotorsport")||url.includes("bisontrack")){
   try{
    const js=await (await get(url.replace(/\/collections\/[^/]+\/products\//,"/products/")+'.js')).json();
    if(js.title){
     source.title=js.title;source.options=js.options?.map(o=>o.name);
     js.images.forEach(add);
     source.variants=js.variants.map(v=>[v.title,v.price,v.sku,v.available,js.images.indexOf(v.featured_image?.src)]);
    }
   }catch(e){source.jsonError=e.message}
  }
  if(!source.images.length){
   const r=await get(url);const html=await r.text();source.page=r.url;
   source.title=htmlDecode(html.match(/<title[^>]*>([^<]+)/i)?.[1]);
   for(const meta of html.match(/<meta\b[^>]+>/gi)||[])if(/(?:og:image|twitter:image)(?:["'])/i.test(meta))add(meta.match(/content=["']([^"']+)/i)?.[1]);
   for(const item of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
    const ld=parse(item[1]);for(const ob of [ld].flat().filter(Boolean).flatMap(l=>l['@graph']||[l])){
     if(!String(ob['@type']).includes('Product'))continue;
     source.title=ob.name||source.title;for(const pic of [ob.image].flat())add(pic?.url||pic);
     source.offers=[ob.offers].flat().filter(Boolean).slice(0,3).map(o=>[o.price||o.lowPrice,o.availability]);source.sku=ob.sku;
    }
   }
   source.selects=(html.match(/<select\b[^>]*>[\s\S]*?<\/select>/gi)||[]).slice(0,12).map(s=>s.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,390));
   for(const tag of html.match(/<img\b[^>]+>/gi)||[]){
    const src=tag.match(/(?:data-src|src)=["']([^"']+)/i)?.[1];
    if(src&&!/logo|banner|header|favicon|icon|sprite|promo|loading|pixel|cdn-cgi|thumbnail-navigation/i.test(src))add(src);
   }
  }
  source.images=source.images.slice(0,26);
  const pics=source.images.slice();
  if(i===27)pics.sort((a,b)=>Number(/blue|2010047/i.test(b))-Number(/blue|2010047/i.test(a)));
  for(const pic of pics.slice(0,5)){
   try {
    const resp=await get(pic);const raw=Buffer.from(await resp.arrayBuffer());
    if(raw.length>24000000)continue;
    const meta=await sharp(raw).metadata();if(!['png','webp','jpeg','avif','heif'].includes(meta.format)||Math.max(meta.width,meta.height)<260)continue;
    source.chosen=pic;source.dim=[meta.width,meta.height];
    let photo;
    for(const [n,q] of [[900,82],[760,77],[650,72],[580,66]]){
     photo=await sharp(raw).rotate().resize(n,n,{fit:'inside',withoutEnlargement:true}).flatten({background:'white'}).webp({quality:q,effort:4}).toBuffer();
     if(photo.length<35500)break;
    }
    fs.writeFileSync('assets/'+i+'.webp',photo);chunks("Photo",i,photo);break;
   }catch(err){source.problem=err.message}
  }
  const data=JSON.stringify(source);fs.writeFileSync('assets/'+i+'.json',data);chunks("Info",i,gzipSync(data));
  console.log("Review",i,source.images.length,source.variants.length,source.chosen?'ok':'no image',source.problem||'');
 }catch(e){console.log('Unavailable',i,e.message)}
 await new Promise(done=>setTimeout(done,520));
}
