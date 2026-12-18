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
 if(i%3!==group)continue;
 const url=rows[i];
 try {
  const source={i,url,images:[],variants:[]};const add=im=>{const link=mediaUrl(im,url);if(im&&link&&!source.images.includes(link))source.images.push(link)};
  const alternate={
  "12": [
    "https://cdn.shopify.com/s/files/1/0712/6876/1700/files/394_gp_j3_white_b.jpg?v=1761157581"
  ],
  "15": [
    "https://cdn.shopify.com/s/files/1/0712/6876/1700/files/Arai-GPV-R-Clear.jpg?v=1785424540"
  ],
  "17": [
    "https://competitionmotorsport.com/cdn/shop/files/bell-mag-sport-matte-black-left-side-profile-image_1280x.jpg?v=1769109822",
    "https://www.racingdirect.com/resize/Shared/Images/Product/Bell/mag_sport_sa2025_helmet_matte-black-3.jpg?bh=1000&bw=1000&h=1000&w=1000",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1435B01-1435B07-MAG-SPORT-Matte-Black-A-1024x1024.jpg"
  ],
  "18": [
    "https://competitionmotorsport.com/cdn/shop/files/bell-k1-sport-white-front-right-angle-image_1280x.jpg?v=1769105025",
    "https://cdn.shopify.com/s/files/1/0647/9242/8763/files/bell-k1-sport-white-front-left-angle-image.jpg?v=1769104569",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1420C01-1420C06-K1-SPORT-White-A-1024x1024.jpg"
  ],
  "19": [
    "https://cdn.shopify.com/s/files/1/0647/9242/8763/files/bell-m8-sport-white-front-angle-image.jpg?v=1769106694",
    "https://www.kartingwarehouse.com/resize/Shared/Images/Product/Bell/Bell_M8_SA2025_Helmet_3.jpg?bh=1000&bw=1000&h=1000&w=1000",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1419A51-1419A59-M8-SPORT-White-A-1024x1024.jpg"
  ],
  "20": [
    "https://www.fastracer.com/cdn/shop/files/1264001-1264008-bell-xd-7-carbon-extreme-dirt-racing-helmet-snell-fia-left-fast-racer_1400x1400.jpg?v=1756426499",
    "https://www.racingdirect.com/resize/Shared/Images/Product/Bell/Bell_XD7_Ultra_Carbon_SA2025_Helmet_1.jpg?bh=1000&bw=1000&h=1000&w=1000",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1264001-1264008-XD7-ULTRA-Carbon-A-1024x1024.jpg"
  ],
  "21": [
    "https://competitionmotorsport.com/cdn/shop/files/bell-rs7-pro-matte-black-front-right-image_1280x.jpg?v=1769098490",
    "https://www.racingdirect.com/resize/Shared/Images/Product/Bell/Bell_RS7_Pro_SA2025_Matte_Black.jpg?bh=1000&bw=1000&h=1000&w=1000",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1310B41-1310B52-RS7-PRO-Matte-Black-A-1024x1024.jpg"
  ],
  "22": [
    "https://www.fastracer.com/cdn/shop/files/bell-rs7-k-kart-helmet-snell-k2025-fia-8878-white-main-right-fast-racer_1997x1997.jpg?v=1776995402",
    "https://competitionmotorsport.com/cdn/shop/files/bell-rs7-k-pro-white-helmet-left-side-profile-image_1280x.jpg?v=1769196055",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1310C11-1310C14-RS7-K-PRO-White-A-1024x1024.jpg"
  ],
  "23": [
    "https://discoveryparts.com/cdn/shop/files/bell-rs7k-pro-stamina-anthracite-orange-helmet-front-left-image_1280x.jpg?v=1765992623",
    "https://discoveryparts.com/cdn/shop/files/bell-rs7k-pro-stamina-anthracite-orange-helmet-front-image_1280x.jpg?v=1769199252",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1310B91-1310B94-RS7-K-PRO-Stamina-Anthracite-Orange-A-1024x1024.jpg"
  ],
  "24": [
    "https://www.windingroadracing.com/cdn/shop/files/Bell_RS7K_Ultra_Helmet_2.jpg?v=1761202781&width=2000",
    "https://www.windingroadracing.com/cdn/shop/files/Bell_RS7-K_Helmet.jpg?crop=center&height=1200&v=1759703051&width=1200",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/1204B01-1204B12-RS7-K-ULTRA-Carbon-A-1024x1024.jpg"
  ],
  "25": [
    "https://www.saferacer.com/cdn/shop/files/Bell_KC7_Helmet_3.jpg?v=1760897758",
    "https://www.raceshop.lu/Uploads/BE131100/00kc7cmr.jpg",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/2024/07/KC7-CMR-1024x1024.jpg"
  ],
  "26": [
    "https://cdn.shopify.com/s/files/1/2044/7631/files/Bell_SE07_3mm_Replacement_Shield_For_HP7_and_RS7_Helmets_Clear_1995x1995.jpg?v=1683545952",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/2024/07/regular-mirror-clear-1024x1024.jpg"
  ],
  "27": [
    "https://www.fastracer.com/cdn/shop/files/Bell_SE07_3mm_Replacement_Shield_For_HP7_and_RS7_Helmets_Blue-Mirror.jpg?crop=center&height=2000&v=1737217789&width=2000",
    "https://www.spicycatracing.com/cdn/shop/files/2010047-Bell-se07-visor-DSAF-3mm-blue-chrome_e7eef392-e1f7-475b-8ca9-f9b99a5a6e6f.jpg?v=1776467605&width=1946",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/2024/07/mirror-blue-1024x1024.jpg"
  ],
  "28": [
    "https://www.saferacer.com/cdn/shop/products/2060041_2.jpg?v=1672236997",
    "https://www.saferacer.com/cdn/shop/products/2060041_9ae6b9cb-8983-44a1-bd14-927644c184a7.jpg?v=1672236997",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/2024/07/2060041-1024x1024.jpg"
  ],
  "29": [
    "https://www.fastracer.com/cdn/shop/files/2020213-bell-pivot-kit-for-bell-mag-and-mag-rally-helmets-fast-racer_1995x1995.jpg?v=1755614708",
    "https://www.us.bellracing.com/wp-content/uploads/sites/13/2024/07/2020213-1024x1024.jpg"
  ],
  "42": [
    "https://cdn11.bigcommerce.com/s-zz80yf09m/images/stencil/1280x1280/products/31270/117011/2c75-62435ffe5453b__24775.1764892549.png?c=1"
  ],
  "43": [
    "https://cdn11.bigcommerce.com/s-zz80yf09m/images/stencil/1280x1280/products/29788/115042/559a-67a6875d9d1ba__27421.1792349419.png?c=1"
  ],
  "44": [
    "https://cdn11.bigcommerce.com/s-zz80yf09m/images/stencil/1280x1280/products/29786/115034/a65d-67a687bc9ad88__80887.1751911665.png?c=1"
  ],
  "45": [
    "https://cdn11.bigcommerce.com/s-zz80yf09m/images/stencil/1280x1280/products/272/919/73-0025-0-Helmet-Formula-CP-Solid-2022__75539.1762214764.jpg?c=1"
  ],
  "46": [
    "https://cdn11.bigcommerce.com/s-zz80yf09m/images/stencil/1280x1280/products/30574/116470/e263-67d31addab0ad__56815.1784672942.png?c=1"
  ],
  "47": [
    "https://cdn11.bigcommerce.com/s-zz80yf09m/images/stencil/1280x1280/products/28074/110201/e7d2-6a9b24953c7f6__23522.1789153364.png?c=1"
  ],
  "48": [
    "https://cdn11.bigcommerce.com/s-zz80yf09m/images/stencil/1280x1280/products/25871/104388/eb96-6a9b22cf52dde__07430.1789153435.png?c=1"
  ],
  "50": [
    "https://images.simpsonraceproducts.com/583x/64bfe19dacde1aca52cecbd9d0159dc4e761413d.png",
    "https://images.simpsonraceproducts.com/64bfe19dacde1aca52cecbd9d0159dc4e761413d.png"
  ],
  "51": [
    "https://images.simpsonraceproducts.com/583x/fd16b259207c5f0a105c899ece3d8f4cb7943771.png",
    "https://images.simpsonraceproducts.com/fd16b259207c5f0a105c899ece3d8f4cb7943771.png",
    "https://i5.walmartimages.com/seo/HANS-H4M20PASFI-Gen-IV-SFI-Post-Anchor-20-Degree-Device_f4457272-668e-45a5-aaee-2d3e27127c4d.cd7e90a60bb5cafee3afa9711d851f18.jpeg"
  ],
  "68": [
    "https://www.sriperformance.com/site/product-images/RQP-277115_01.jpg?resizeh=600&resizeid=4&resizew=600",
    "https://www.windingroadracing.com/cdn/shop/files/RaceQuip_Pro_25_Helmet_White_3.jpg?v=1759847971&width=2000",
    "https://stmtuned.com/cdn/shop/files/racequip-pro25-full-face-helmet-white-3_1024x1024.jpg?v=1778166888"
  ],
  "69": [
    "https://lgcracing.com/cdn/shop/files/8bea204ac31d6faf521985e1186afbccL_800x.jpg?v=1795231507",
    "https://contentinfo.autozone.com/znetcs/product-info/en/US/hol/712002RQP/image/4/"
  ],
  "78": [
    "https://cdn.shopify.com/s/files/1/0712/6876/1700/files/Schuberth-SDL-Visor-Clear.jpg?v=1767813597"
  ],
  "81": [
    "https://images.simpsonraceproducts.com/583x/ccf242222ab84647f3ecc02a4f75db3bde6956fc.jpg",
    "https://images.simpsonraceproducts.com/ccf242222ab84647f3ecc02a4f75db3bde6956fc.jpg",
    "https://www.sriperformance.com/site/product-images/SIM-VPR03_01.jpg?resizeh=600&resizeid=4&resizew=600"
  ],
  "82": [
    "https://images.simpsonraceproducts.com/583x/57ff275d8a38cdd4243fb0efbf7412a164f3c533.jpg",
    "https://images.simpsonraceproducts.com/57ff275d8a38cdd4243fb0efbf7412a164f3c533.jpg"
  ],
  "83": [
    "https://images.simpsonraceproducts.com/583x/0ce58d569570e37772a2ac84dc6907fe0f385378.png",
    "https://images.simpsonraceproducts.com/0ce58d569570e37772a2ac84dc6907fe0f385378.png"
  ]
}; if(!alternate[i])continue;alternate[i].forEach(add);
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
