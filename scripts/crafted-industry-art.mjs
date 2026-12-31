// Artwork-only queue/registration. Never changes recipes, prices or saves.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {INDUSTRY_RECIPES} from '../src/cosmic/industryCrafting.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const resolve=relative=>path.resolve(root,relative);
const read=relative=>JSON.parse(fs.readFileSync(resolve(relative),'utf8'));
const write=(relative,data)=>{fs.mkdirSync(path.dirname(resolve(relative)),{recursive:true});fs.writeFileSync(resolve(relative),JSON.stringify(data,null,2)+'\n');};
const queuePath='art/crafted-industry-jobs-v2.json',manifestPath='art/crafted-industry-v2.json';
const style='Use case: stylized-concept. Asset: ONE collectible item illustration PNG for Cosmic Corporation. STYLE LOCK v2: polished SEMI-FLAT 2D cartoon art; moderate smooth dark navy outer outlines, thinner internal separations, vibrant restrained colors, 2–4 broad cel-shaded tones per material, upper-left light, lower-right shadows, one or two controlled small highlights, rounded chunky recognizable silhouettes. Medium detail with clean smooth edges. Gentle three-quarter side view. Recognizable at 64 pixels; more dimensional than a flat vector icon but less glossy than rendered 3D art.';
const finish='One cohesive isolated product, centered on a square canvas with balanced transparent padding, longest visible extent about 76%. Genuine transparent RGBA background. No lettering, readable text, numbers, logos, frames, watermarks, ground plane, cast shadows, scenery, humans, humanoids, decorative particles, surrounding glow, photorealism, noisy texture, painterly rendering, pixel art or excessive glossy gradients. Products may have pictograms without lettering. No random extra props. Containers and included objects must form one readable silhouette.';

function prepare(){
 const subjects=read('art/crafted-industry-subjects-v2.json');
 const missing=INDUSTRY_RECIPES.filter(r=>!subjects[r.id.slice(8)]);if(missing.length)throw Error('Missing art directions: '+missing.map(r=>r.id).join(', '));
 const jobs=INDUSTRY_RECIPES.map(recipe=>{const slug=recipe.id.slice(8);if(!subjects[slug])throw Error(`Missing art direction: ${slug}`);return {id:recipe.id,name:recipe.name,source:`art/source/crafted-industry-v2/${slug}.png`,runtime:`public/assets/crafted-industry-v2/${slug}.png`,prompt:`${style}\nSubject: ${recipe.name.toUpperCase()}. ${subjects[slug]}\n${finish}`};});
 write(queuePath,{version:2,target:jobs.length,tool:'built-in image_gen',styleReference:'art/source/products-v2/apple.png',status:'in-progress',jobs});
 if(!fs.existsSync(resolve(manifestPath)))write(manifestPath,{version:2,tool:'built-in image_gen',assets:[]});
 update();return jobs;
}
function update(){
 const queue=read(queuePath),manifest=read(manifestPath),ready=manifest.assets.filter(a=>fs.existsSync(resolve(a.runtime)));
 const ids=new Set(ready.map(a=>a.id));
 fs.writeFileSync(resolve('src/cosmic/craftedIndustryArt.js'),'// Generated artwork IDs only. No gameplay data.\nexport const craftedIndustryIcons = '+JSON.stringify([...ids],null,2)+';\n');
 queue.ready=ids.size;queue.status=ids.size===queue.target?'complete':'in-progress';queue.remaining=queue.jobs.filter(j=>!ids.has(j.id)).map(j=>j.id);write(queuePath,queue);
 return {ready:ids.size,target:queue.target,remaining:queue.remaining.length};
}
const [mode,argument]=process.argv.slice(2);
if(mode==='prepare'){prepare();console.log(JSON.stringify(update()));}
else if(mode==='list'){const queue=read(queuePath),ready=new Set(read(manifestPath).assets.map(a=>a.id));console.log(JSON.stringify(queue.jobs.filter(j=>!ready.has(j.id)).slice(0,Number(argument??queue.target))));}
else if(mode==='register'){
 const queue=read(queuePath),manifest=read(manifestPath),batch=read(argument),registered=[];
 for(const item of batch.assets){
  if(manifest.assets.some(a=>a.id===item.id))continue;
  const job=queue.jobs.find(j=>j.id===item.id);if(!job||!fs.existsSync(item.generatedOrigin))throw Error(`Invalid generated asset: ${item.id}`);
  const asset={...job,...item};fs.mkdirSync(path.dirname(resolve(asset.source)),{recursive:true});
  if(fs.existsSync(resolve(asset.source))||fs.existsSync(resolve(asset.runtime)))throw Error(`Refusing to overwrite ${item.id}`);
  fs.copyFileSync(item.generatedOrigin,resolve(asset.source));registered.push(asset);
 }
 const normalized=argument.replace(/\.json$/,'.approved.json');write(normalized,{version:2,assets:registered});
 const result=spawnSync('python',['scripts/prepare-product-art.py',normalized],{cwd:root,encoding:'utf8'});
 if(result.status!==0)throw Error(result.stderr||result.stdout||'PNG normalization failed');
 manifest.assets.push(...registered);write(manifestPath,manifest);console.log(JSON.stringify({...update(),added:registered.map(a=>({id:a.id,name:a.name}))}));
}else throw Error('Use prepare, list or register <batch.json>');
