// Original educational SVG redraws. These are independent illustrated motif studies,
// NEVER a claimed pixel-perfect extraction or certified historical tracing.
// Every source is matched to one existing museum accession, with original records untouched.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
const definitions=[["cn-lotus-petal","莲瓣独立单元","中国传统","花卉枝叶果实","single",284742,"lotus-petal",["莲花","莲瓣","宋元","绣瓣"]],["cn-lotus-bloom","莲花花心与花瓣","中国传统","花卉枝叶果实","single",76526,"lotus-bloom",["莲花","花朵","对称","苏绣"]],["kr-single-crane","单鹤轮廓","东亚邻邦","鸟兽鱼虫羽毛","single",370715,"crane",["韩国","鹤","鸟"]],["kr-bird-sprig","鸟与单枝简化单元","东亚邻邦","鸟兽鱼虫羽毛","single",152328,"bird-sprig",["韩国","鸟","花枝"]],["ph-lace-loop","蕾丝环形边饰单位","东南亚","连续纹与边饰","repeatable",109462,"lace-loop",["菲律宾","蕾丝","花边"]],["in-scroll-vine","卷草藤叶独立单元","南亚","花卉枝叶果实","single",170873,"scroll-vine",["印度","卷草","藤蔓"]],["np-lotus-stem","带茎莲花单元","南亚","花卉枝叶果实","single",148773,"lotus-stem",["尼泊尔","莲花","莲茎"]],["gd-fish-silhouette","鱼形单体线稿（犍陀罗）","中亚","鸟兽鱼虫羽毛","single",154067,"gandhara-fish",["犍陀罗","鱼","跨区域文化"]],["iq-diamond","菱形嵌套单位","波斯与西亚","基础几何结构","single",127670,"nested-diamond",["伊拉克","菱形","几何"]],["sy-eightstar","八角星独立模块","波斯与西亚","基础几何结构","single",151238,"eight-star",["叙利亚","八角星","几何"]],["sy-palmette","棕榈叶式单元","波斯与西亚","花卉枝叶果实","single",151413,"palmette",["叙利亚","棕榈叶","卷草"]],["ir-lion-profile","侧身狮形元素","波斯与西亚","鸟兽鱼虫羽毛","single",127924,"lion",["伊朗","狮子","动物"]],["eg-grape-leaf","葡萄叶单体","埃及与地中海","花卉枝叶果实","single",151431,"grape-leaf",["埃及","葡萄叶","叶脉"]],["eg-diamond-border","菱形连续饰带单位","埃及与地中海","连续纹与边饰","repeatable",112460,"diamond-band",["埃及","菱形","连续边饰"]],["it-tendril","卷曲花枝单元","欧洲","花卉枝叶果实","single",100740,"italian-tendril",["意大利","卷草","花枝"]],["es-palmette-arch","棕榈叶拱形边饰","欧洲","连续纹与边饰","repeatable",118249,"palmette-arch",["西班牙","拱形","边饰"]],["fr-flower","四瓣花饰单元","欧洲","花卉枝叶果实","single",95159,"four-flower",["法国","花卉","花瓣"]],["es-star-cross","星形与十字镶嵌单元","欧洲","基础几何结构","single",109231,"star-cross",["西班牙","星形","十字"]],["gh-fish-weight","鱼形传统器物轮廓重绘","非洲","鸟兽鱼虫羽毛","single",136918,"ghana-fish",["加纳","鱼","阿散蒂"]],["gh-geometric-weight","抽象几何砝码外轮廓单元","非洲","基础几何结构","single",137316,"ghana-geom",["加纳","几何","砝码"]],["pe-fish-applique","安第斯鱼形贴花简化线稿","美洲","鸟兽鱼虫羽毛","single",114131,"andes-fish",["秘鲁","鱼","贴花"]],["na-diamond-grid","菱格织物结构教学单元","美洲","基础几何结构","single",117291,"navajo-diamond",["Diné","纳瓦霍","菱格","尊重原住民语境"]]];
const bodies={
'lotus-petal':'<path d="M100 20 C150 65 152 114 100 178 C48 114 50 65 100 20Z"/><path d="M100 30V172"/><path d="M64 110Q100 125 136 110"/>',
'lotus-bloom':'<path d="M100 156Q72 111 100 54Q128 111 100 156Z"/><path d="M91 143Q34 115 47 77Q86 90 100 145"/><path d="M109 143Q166 115 153 77Q114 90 100 145"/><path d="M52 140Q77 141 100 159Q123 141 148 140"/><circle cx="100" cy="101" r="6"/>',
'crane':'<path d="M35 115Q73 71 117 107Q130 90 119 67Q113 49 130 39Q141 36 151 42L172 43L152 49Q134 54 140 69Q153 102 122 121Q113 142 83 134L63 149L40 152L57 131Z"/><path d="M102 133L106 175M121 120L132 173M95 174H119M122 173H144M68 110Q94 92 113 111"/>',
'bird-sprig':'<path d="M51 127Q55 74 104 78Q124 56 142 77L165 80L144 89Q143 127 107 137Q88 154 62 139Z"/><path d="M42 160Q91 145 155 147M88 141L86 156M106 139L107 156"/><path d="M133 67L146 53L155 65L141 77M54 159L42 143L28 139M125 151Q145 133 162 141"/><circle cx="132" cy="81" r="3"/>',
'lace-loop':'<path d="M10 72H190M10 132H190"/><path d="M10 72C20 15 40 15 50 72C60 15 80 15 90 72C100 15 120 15 130 72C140 15 160 15 170 72C175 38 185 38 190 72"/><path d="M10 132Q30 192 50 132Q70 192 90 132Q110 192 130 132Q150 192 170 132Q182 163 190 132"/><circle cx="50" cy="104" r="9"/><circle cx="130" cy="104" r="9"/>',
'scroll-vine':'<path d="M39 155C81 147 119 121 113 92C108 57 72 63 72 83Q72 103 91 99Q105 92 98 82"/><path d="M118 92Q159 83 160 38M99 123Q133 151 169 128"/><path d="M133 76Q124 47 147 45Q158 62 133 76ZM109 130Q132 126 140 147Q119 158 109 130Z"/>',
'lotus-stem':'<path d="M100 117Q75 77 99 44Q125 77 100 117Z"/><path d="M97 112Q56 84 60 65Q86 70 100 115M103 112Q144 84 140 65Q114 70 100 115"/><path d="M50 108Q74 107 100 127Q126 107 150 108M99 128C93 149 106 162 96 183"/><path d="M100 84V118"/>',
'gandhara-fish':'<path d="M33 102Q85 38 148 98L179 63V139L148 105Q86 166 33 102Z"/><circle cx="61" cy="98" r="4"/><path d="M84 83L110 65L121 91M90 110Q119 133 137 104M37 101L53 116"/>',
'nested-diamond':'<path d="M100 18L181 100L100 182L19 100Z"/><path d="M100 47L153 100L100 153L47 100Z"/><path d="M100 70L130 100L100 130L70 100Z"/><circle cx="100" cy="100" r="7"/>',
'eight-star':'<path d="M100 18L125 66L176 52L161 100L176 148L125 134L100 182L75 134L24 148L39 100L24 52L75 66Z"/><path d="M100 45L116 81L155 80L132 100L155 120L116 119L100 155L84 119L45 120L68 100L45 80L84 81Z"/>',
'palmette':'<path d="M100 169C68 126 64 73 100 31C136 73 132 126 100 169Z"/><path d="M100 160V49M99 143Q71 113 55 116Q65 92 94 110M101 143Q129 113 145 116Q135 92 106 110M98 103Q65 83 77 57Q95 65 98 103M102 103Q135 83 123 57Q105 65 102 103"/>',
'lion':'<path d="M39 108Q58 74 99 88L116 76L143 81L150 98L165 97L172 110L156 116L149 147L136 149L135 123L110 130L97 160L84 159L87 123L60 131L57 161L44 160L45 129L34 123Z"/><path d="M117 84Q116 49 137 49L149 61L142 79M38 108Q19 96 28 68Q35 58 42 69"/><circle cx="147" cy="99" r="3"/>',
'grape-leaf':'<path d="M100 28Q123 35 130 61L166 52L155 90L178 116L139 130L124 167L100 150L76 167L61 130L22 116L45 90L34 52L70 61Q77 35 100 28Z"/><path d="M100 39V184M100 107L58 77M100 114L145 79M100 136L63 125M100 142L139 126"/>',
'diamond-band':'<path d="M10 68H190M10 132H190"/><path d="M30 100L60 70L90 100L60 130ZM90 100L120 70L150 100L120 130ZM150 100L180 70L200 100L180 130Z"/><path d="M45 100H75M105 100H135M165 100H195"/>',
'italian-tendril':'<path d="M32 153Q89 148 108 113Q131 71 103 54Q77 43 71 68Q65 91 90 88Q107 82 98 69"/><path d="M105 118Q139 139 170 126M105 97Q147 89 159 53M67 143Q55 121 36 119"/><path d="M132 133Q128 150 147 158Q170 150 167 136Q151 125 132 133Z"/>',
'palmette-arch':'<path d="M15 162V92Q15 43 58 43Q100 44 100 92Q100 44 143 43Q185 43 185 92V162"/><path d="M15 162H185M57 141Q37 91 57 64Q77 91 57 141ZM143 141Q123 91 143 64Q163 91 143 141Z"/>',
'four-flower':'<path d="M100 90Q55 65 78 29Q105 27 111 76Q135 42 169 79Q172 105 123 111Q158 134 122 169Q95 171 89 122Q65 158 31 120Q29 95 79 89Z"/><circle cx="100" cy="100" r="14"/><circle cx="100" cy="100" r="4"/>',
'star-cross':'<path d="M100 16L121 78L184 100L121 122L100 184L79 122L16 100L79 78Z"/><path d="M88 46H112V88H154V112H112V154H88V112H46V88H88Z"/>',
'ghana-fish':'<path d="M26 100Q74 43 132 100Q74 157 26 100Z"/><path d="M132 100L178 65V135Z"/><path d="M82 73Q103 99 82 127M91 82Q112 103 92 118"/><circle cx="49" cy="97" r="6"/>',
'ghana-geom':'<path d="M55 35H145L174 100L145 165H55L26 100Z"/><path d="M100 48L146 100L100 152L54 100Z"/><path d="M100 76L124 100L100 124L76 100Z"/><path d="M26 100H54M146 100H174"/>',
'andes-fish':'<path d="M28 100L60 73L111 73L143 100L111 127H60Z"/><path d="M143 100L178 69V131Z"/><path d="M67 73V127M90 73V127M113 75L126 100L113 125"/><circle cx="45" cy="97" r="5"/>',
'navajo-diamond':'<path d="M100 21L179 100L100 179L21 100Z"/><path d="M100 48L151 100L100 152L49 100Z"/><path d="M100 72L128 100L100 128L72 100Z"/><path d="M22 60L60 22M140 22L178 60M22 140L60 178M140 178L178 140"/>'
};
const sources=[
 ...JSON.parse(fs.readFileSync('content/world-motifs-cma.json','utf8')).records,
 ...JSON.parse(fs.readFileSync('content/world-motifs-cma-expansion.json','utf8')).records,
 ...JSON.parse(fs.readFileSync('content/world-motifs-aic.json','utf8')).records
];
const map=new Map(sources.map(x=>[x.museumObjectId,x]));
const outDir='assets/basic-elements';fs.mkdirSync(outDir,{recursive:true});
const records=[];const unique=new Set();
for(const [key,title,region,motifClass,form,objectId,drawKey,keywords] of definitions){
 const src=map.get(objectId);if(!src)throw Error('No original official accession '+objectId);
 if(unique.has(drawKey))throw Error('Reused geometry '+drawKey);
 unique.add(drawKey);
 if(!bodies[drawKey])throw Error('Vector missing '+drawKey);
 const img='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none" stroke="#3f5a4f" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" role="img"><title>'+title+'</title>'+bodies[drawKey]+'</svg>\n';
 const id='basic-'+key;
 fs.writeFileSync(path.join(outDir,id+'.svg'),img);
 const sig=crypto.createHash('sha256').update(bodies[drawKey]).digest('hex');
 records.push({id,title,region,motifClass,elementForm:form,collection:'basic',isBasicElement:true,artworkType:'editorial-redraw',image:'./assets/basic-elements/'+id+'.svg',shapeSignature:sig,shapeKey:drawKey,
  culture:src.culture,date:src.date,source:src.source,sourcePlatform:src.sourcePlatform,museumObjectId:src.museumObjectId,accession:src.accession,sourceUrl:src.sourceUrl,sourceApiUrl:src.sourceApiUrl,
  license:'SVG为梨花季原创简化教学重绘；参照馆方记录图片需单独核验官方许可',licenseUrl:src.licenseUrl||'https://www.artic.edu/image-licensing',sourceImagePolicy:src.imagePolicy,
  description:'依照有出处的馆藏主题进行的简化矢量构形研究，不是馆藏原作像素裁切、忠实描摹或历史图样复原。',semanticScope:'元素仅供学习与二次设计；不推定吉祥寓意或跨文化通用象征',designReferenceOnly:true,historicalOriginCertified:false,
  searchTerms:keywords.join(' '),tags:keywords,rotationReady:true,mirrorReady:!['kr-single-crane','kr-bird-sprig','ir-lion-profile','gh-fish-weight','andes-fish'].includes(key),
  repeatable:form==='repeatable',supportedUse:['单元素临摹','SVG导出','刺绣绣稿元素组合'],review:{uniqueShapeSignature:true,independentVector:true,referencedMuseumRecord:true,curatorialFaithfulnessVerified:false},
  usageCaution:key==='na-diamond-grid'?'涉及Diné传统纺织文化；仅作为通用菱格几何学习示意，避免未经文化核对的图样商业挪用':'尊重原作文化语境；本矢量是现代教学重绘'
 });
}
if(records.length!==22||new Set(records.map(x=>x.shapeSignature)).size!==22)throw Error('Failed original vector uniqueness gate');
const result={version:1,batch:'basic-elements-editorial-study-20261020',updated:'2026-10-20',type:'independent-educational-vector-studies',editorialNote:'22件有官方馆藏出处的独立SVG教学矢量简化示意；不表示对原作图案的精确裁切或历史复原。源藏品文化、视觉吻合度仍需逐件策展复核，尤其跨文化及原住民资料。',records};
fs.writeFileSync('content/basic-elements-v1.json',JSON.stringify(result,null,2)+'\n');
console.log('GENERATED_BASIC_ELEMENTS',records.length,JSON.stringify(Object.fromEntries([...new Set(records.map(x=>x.region))].map(region=>[region,records.filter(x=>x.region===region).length]))));
