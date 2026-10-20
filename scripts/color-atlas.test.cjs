const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const sixHex=value=>Array.isArray(value)&&value.length===6&&value.every(x=>/^#[0-9A-F]{6}$/.test(x));
const design=read('content/color-atlas-design.json');
const museum=read('content/color-atlas-museum.json');

test('Traditional color and Radix sources are preserved as attributed data',()=>{
 assert.equal(design.colors.filter(x=>x.source==='chinese-colors').length,161);
 assert.equal(design.colors.filter(x=>x.source==='radix-colors').length,372);
 assert.equal(design.colors.filter(x=>x.source==='brand').length,6);
 assert.equal(design.schemes.length,124);
 assert.ok(design.colors.every(x=>/^#[0-9A-F]{6}$/.test(x.hex)));
 assert.ok(new Set(design.colors.map(x=>x.hex)).size>=300);
 assert.ok(design.colors.every(x=>x.sourceUrl.startsWith('https://')));
});
test('Exactly 100 museum-derived six-color combinations use verifiable CC0 source artwork',()=>{
 assert.equal(museum.schemes.length,100);
 assert.equal(museum.colors.length,600);
 assert.ok(museum.schemes.every(x=>sixHex(x.colors)&&x.source==='museum-derivative'));
 assert.ok(museum.schemes.every(x=>x.artwork.license==='CC0'&&x.artwork.url===x.sourceUrl));
 assert.ok(museum.schemes.every(x=>x.artwork.imagePath.startsWith('assets/patterns/')&&fs.existsSync(path.join(root,x.artwork.imagePath))));
 assert.equal(new Set(museum.schemes.map(x=>x.artwork.workId)).size,100);
});
test('Total sourced color data exceeds 300 distinct HEX and 100 compositional palettes',()=>{
 const colors=[...design.colors,...museum.colors];
 const sources=new Set(colors.map(c=>c.source));
 assert.ok(sources.has('brand')&&sources.has('chinese-colors')&&sources.has('radix-colors')&&sources.has('museum-derivative'));
 assert.ok(new Set(colors.map(c=>c.hex)).size>=300);
 assert.ok(design.schemes.length+museum.schemes.length>=100);
});
test('Published color editor has identical numeric palette mapping and unchanged original four presets',async()=>{
 const engine=await import('../assets/engine.js');
 const presets=await import('../assets/palette-presets.js');
 const museumPresets=await import('../assets/museum-palette-presets.js');
 assert.equal(engine.palettes.length,4+design.schemes.length+museum.schemes.length);
 assert.equal(presets.additionalPalettes.length,design.schemes.length);
 assert.equal(museumPresets.museumPalettes.length,museum.schemes.length);
 for(let i=0;i<design.schemes.length;i++){
  assert.deepEqual(engine.palettes[4+i].colors,design.schemes[i].colors);
 }
 for(let i=0;i<museum.schemes.length;i++){
  assert.deepEqual(engine.palettes[4+design.schemes.length+i].colors,museum.schemes[i].colors);
 }
 assert.equal(engine.palettes[0].name,'梨白 · 苔绿');
});
test('Motif drawing works for original, Radix-derived and museum-derived palette indices',async()=>{
 const {motifSVG,palettes}=await import('../assets/engine.js');
 for(const i of [0,4,4+design.schemes.length,palettes.length-1]){
  const svg=motifSVG(0,1,i);
  assert.match(svg,/^<svg[\s>]/);
  assert.match(svg,/<\/svg>$/);
 }
});
