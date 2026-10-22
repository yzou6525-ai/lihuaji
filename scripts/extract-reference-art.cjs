const fs=require('fs'),path=require('path'),crypto=require('crypto');
const sharp=require('sharp');
const base=path.join(__dirname,'../assets/reference-art');fs.mkdirSync(base,{recursive:true});
// User supplied compositions. Coordinates are in the original 1672 x 941 canvas.
// Every game board, mutable text, input and action is removed from scenic art.
const sources=[
 ['match3','NK1nIH','21712173e6e4d0ad51255f4bdbd4de33',[[36,98,150,47],[90,195,310,100],[90,325,320,65],[582,160,569,484],[1294,222,260,292],[70,724,1530,175]]],
 ['link','1Ly53c','b5d230236aac248b1958c0fca8975010',[[40,98,130,48],[75,181,290,169],[599,161,580,474],[1333,155,182,431],[271,791,1360,123]]],
 ['jigsaw','KmtKJJ','5eec7637ef0528f28ed474923a9761e5',[[35,104,210,40],[78,151,290,660],[589,167,496,500],[1197,246,256,252],[1198,544,252,211],[545,782,650,104]]],
 ['color','78RzWv','631a501fdc92b468d3725d182dba0962',[[33,91,150,42],[92,154,260,184],[103,416,280,358],[1346,270,245,414]]],
 ['studio','5dud8s','f9e739d4130a9aa1f09c648c4ca8df29',[[52,107,322,170],[78,320,399,540],[1227,128,392,180],[1194,350,54,274],[629,817,550,49]]],
 ['memory','posrhD','6250707b456e63499a494ded3756c168',[[119,124,322,172],[107,356,305,340],[598,238,548,446],[42,787,1394,130]]],
 ['garden','rElLTc','258dba2f3c29728275b02346b91b891d',[[37,98,201,46],[90,160,293,237],[1380,142,252,165],[1412,367,225,182],[40,742,575,145],[1374,805,230,65],[1210,665,85,30]]],
 ['result','0vd3dQ','286da73157a8750d97392d18baaa636f',[[35,98,150,46],[661,167,365,200],[748,381,285,98],[554,499,572,109],[551,635,575,84],[1246,332,360,346],[408,800,255,43],[722,792,246,61],[1030,804,232,42]]],
 ['duel','3l8fnV','2e346c691cb8c796aca696a903a368be',[[38,101,110,43],[65,170,255,160],[374,225,195,390],[685,153,307,510],[1105,227,193,389],[461,741,211,44],[732,752,204,42],[1004,739,204,44],[70,840,1540,56]]],
 ['shop','MRVGfA','521db1bb18e23ffcdee5637c2088c448',[[111,190,106,270],[403,166,1038,144],...Array.from({length:5},(_,i)=>[316+i*238,399,186,344])]]
];
(async()=>{
 const manifest=[];const originals=path.resolve(process.argv[2]||'reference-input');
 const shopFile=path.join(originals,'shop.png');
 const paper=await sharp(shopFile).extract({left:635,top:170,width:35,height:15}).resize(200,200).blur(1).png().toBuffer();
 await sharp(paper).webp({quality:95}).toFile(path.join(base,'silk.webp'));
 for(const [name,folder,hash,rects] of sources){
  const src=path.join(originals,name+'.png');
  const bytes=fs.readFileSync(src);
  const layers=[];
  for(const [left,top,width,height] of rects)layers.push({input:await sharp(paper).resize(width,height).png().toBuffer(),left,top});
  if(name==='color')layers.push({input:Buffer.from('<svg width="1672" height="941"><defs><pattern id="p" width="200" height="200" patternUnits="userSpaceOnUse"><image width="200" height="200" href="data:image/png;base64,'+paper.toString('base64')+'"/></pattern></defs><path d="M551 309 L1192 309 L1273 784 L458 767 Z" fill="url(#p)"/></svg>'),left:0,top:0});
  if(name==='studio')layers.push({input:Buffer.from('<svg width="1672" height="941"><defs><pattern id="p" width="200" height="200" patternUnits="userSpaceOnUse"><image width="200" height="200" href="data:image/png;base64,'+paper.toString('base64')+'"/></pattern></defs><ellipse cx="877" cy="441" rx="287" ry="275" fill="url(#p)"/></svg>'),left:0,top:0});
  if(name==='garden')for(const [cx,cy] of [[313,559],[527,413],[592,269],[627,574],[900,321],[1180,361],[1285,471],[1390,625],[1185,700]]){
   layers.push({input:Buffer.from('<svg width="1672" height="941"><ellipse cx="'+cx+'" cy="'+(cy-14)+'" rx="23" ry="25" fill="#998970"/><rect x="'+(cx-30)+'" y="'+(cy+9)+'" width="60" height="24" rx="7" fill="#eee4d2"/></svg>'),left:0,top:0});
  }
  const composite=await sharp(bytes).composite(layers).png().toBuffer();
  await sharp(composite).extract({left:0,top:75,width:1672,height:866}).webp({quality:92}).toFile(path.join(base,name+'-scene.webp'));
  manifest.push({screen:name,source:hash+'(1).png',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),sourceSize:[1672,941],removedRectangles:rects,additionalMasks:['color','studio','garden'].includes(name),output:name+'-scene.webp'});
 }
 // Independent static illustration crops. No text, totals, or actions baked in.
 const crop=async(file,name,box)=>sharp(file).extract(box).webp({quality:95}).toFile(path.join(base,name+'.webp'));
 for(let i=0;i<5;i++)await crop(shopFile,'shop-item-'+i,{left:326+i*238,top:445,width:170,height:147});
 await crop(shopFile,'avatar',{left:1435,top:15,width:49,height:50});
 await crop(shopFile,'flower',{left:1037,top:24,width:34,height:30});
 const match=path.join(originals,'match3.png');

 // Empty tile from scene after content removal, with its original edge retained by CSS.
 await sharp(paper).resize(96,96).webp().toFile(path.join(base,'tile-silk.webp'));
 fs.writeFileSync(path.join(base,'manifest.json'),JSON.stringify({provenance:'Ten user supplied UI references retrieved from the referenced conversation, 2026-10-22. Permission limited to this requested implementation. Not asserted public-domain. Deterministic crops and masks only; no image generation.',assets:manifest},null,2));
 console.log('Extracted ten reference scenes and reusable original material crops.');
})();


