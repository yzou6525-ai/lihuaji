const fs=require('fs'),path=require('path'),sharp=require('sharp'),crypto=require('crypto');
(async()=>{
 const input=path.resolve(process.argv[2]||'../references'),out=path.resolve('assets/reference-art/home');fs.mkdirSync(out,{recursive:true});
 const crops={match3:['garden',650,95,390,180],link:['garden',950,415,290,150],jigsaw:['jigsaw',1110,90,360,150],color:['color',410,95,340,195],studio:['garden',636,401,238,182],memory:['memory',1190,90,420,650]};
 const side=await sharp(path.join(input,'memory.png')).extract({left:1160,top:80,width:512,height:690}).png().toBuffer();
 const left=await sharp(side).flop().toBuffer();
 await sharp({create:{width:1024,height:690,channels:3,background:'#efe8d8'}}).composite([{input:left,left:0,top:0},{input:side,left:512,top:0}]).webp({quality:93}).toFile(path.join(out,'landscape.webp'));
 for(const [id,[file,left,top,width,height]]of Object.entries(crops))await sharp(path.join(input,file+'.png')).extract({left,top,width,height}).webp({quality:94}).toFile(path.join(out,id+'.webp'));
 fs.writeFileSync(path.join(out,'sources.json'),JSON.stringify({method:'User supplied references. Scenery-only rectangular crops; landscape mirrors the memory scene right-hand scenery. No generated artwork or baked controls.',landscape:{source:'memory.png',crop:[1160,80,512,690],mirrored:true},crops,hashes:Object.fromEntries([...new Set(Object.values(crops).map(v=>v[0]))].map(v=>[v,crypto.createHash('sha256').update(fs.readFileSync(path.join(input,v+'.png'))).digest('hex')]))},null,2));
})();

