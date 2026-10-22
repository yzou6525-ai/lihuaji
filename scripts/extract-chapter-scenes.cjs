const fs=require('fs'),path=require('path'),sharp=require('sharp'),crypto=require('crypto');
const config={
link:{nodes:[[187,470],[443,365],[481,587],[728,534],[851,376],[988,582],[1145,425],[955,177],[1229,236]],panels:[[1385,157,239,88],[1381,337,246,304],[85,778,1490,106]],start:[1390,604,225,43]},
jigsaw:{nodes:[[183,601],[470,460],[715,348],[950,539],[1106,339],[1320,538]],panels:[[1384,140,239,151],[76,759,522,123]],start:[1401,801,192,48]},
color:{nodes:[[310,498],[586,375],[803,235],[992,454],[1216,307],[1450,516]],panels:[[1386,145,238,158],[76,770,522,122]],start:[1400,807,192,45]},
studio:{nodes:[[254,535],[559,396],[738,253],[955,486],[1117,319],[1280,532]],panels:[[1417,139,213,349],[95,788,1135,108]],start:[1400,803,192,50]},
memory:{nodes:[[246,528],[514,398],[824,290],[791,543],[1063,401],[1344,572]],panels:[[1414,142,216,352],[75,766,522,121]],start:[1405,802,187,49]}
};
(async()=>{const src=path.resolve(process.argv[2]||'../chapter-references'),out=path.resolve('assets/chapter-scenes');fs.mkdirSync(out,{recursive:true});const paper=await sharp('assets/reference-art/silk.webp').png().toBuffer();const manifest=[];
for(const [mode,c]of Object.entries(config)){const file=path.join(src,mode+'.png'),bytes=fs.readFileSync(file),layers=[];const rect=async(x,y,w,h)=>layers.push({input:await sharp(paper).resize(w,h).toBuffer(),left:x,top:y});
await rect(39,103,138,36);const patches={
link:[[1460,145,170,72],[1388,221,185,18],[1415,332,190,44],[1434,382,185,212],[130,812,264,62],[484,866,950,29],[511,807,34,35]],
jigsaw:[[1379,132,245,64],[1392,274,224,23]],
color:[[1384,140,243,61],[1392,282,230,25]],
studio:[[1413,133,214,63],[1412,280,218,27],[1428,343,195,83],[1465,451,130,42],[130,815,267,65],[475,818,38,35],[451,880,784,22]],
memory:[[1415,138,215,64],[1416,275,216,56],[1430,343,193,105],[1461,467,142,30]]};
for(const r of patches[mode])await rect(...r);await rect(...c.start);
for(const [x,y]of c.nodes){layers.push({input:Buffer.from(`<svg width="1672" height="941"><ellipse cx="${x}" cy="${y}" rx="23" ry="25" fill="#947d59"/></svg>`),left:0,top:0});await rect(x-40,y+25,80,['memory','studio','link'].includes(mode)?29:36);}
const edited=await sharp(await sharp(bytes).resize(1672,941).png().toBuffer()).composite(layers).png().toBuffer();await sharp(edited).extract({left:0,top:75,width:1672,height:866}).webp({quality:96}).toFile(path.join(out,mode+'.webp'));manifest.push({mode,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),size:[1672,941],nodes:c.nodes,removedTextRectangles:patches[mode],start:c.start});}
fs.writeFileSync(path.join(out,'sources.json'),JSON.stringify({provenance:'Five images supplied by the user on 2026-10-22. Original landscapes retained; only sample controls and mutable data masked for live DOM. No generated images.',scenes:manifest},null,2));fs.writeFileSync('assets/chapter-scene-points.js','export const CHAPTER_POINTS='+JSON.stringify(Object.fromEntries(Object.entries(config).map(([k,c])=>[k,c.nodes])))+';\n');})();

