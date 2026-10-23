import {lessons,knowledge,retrieve} from './assets/knowledge.js';
import {categories as suxiuCategories,scopes as suxiuScopes} from './assets/suxiu-knowledge-store.js';
import {icon,primaryNav,routeIcons,activeSection} from './assets/ui.js';
import {homeMarkup,stitchArchive,palette as brandPalette} from './assets/exhibition.js?v=library-visibility-20261020';
import {REGION_GROUPS,STYLE_GROUPS,canonicalRegion,filteredMotifs,matchesMotifStyle} from './assets/library-filter-model.js?v=20261021';
import {getStorySession,recordAction,exportSession} from './assets/story-session.js';
import './assets/agents/libao-pet.js';
import {createCloudAccountController} from './assets/cloud-account-controller.js?v=cloud-20261021-1';
const cloudAccount=createCloudAccountController();
let cloudSyncTimer=0;
window.addEventListener('lihuaji:save-changed',()=>{
 if(!cloudAccount.current||cloudAccount.paused)return;
 clearTimeout(cloudSyncTimer);
 cloudSyncTimer=setTimeout(()=>{cloudAccount.syncNow().catch(error=>console.warn('云端暂时无法同步，保留本机数据：',error.message))},900);
});
window.addEventListener('online',()=>{
 if(cloudAccount.current)cloudAccount.syncNow().catch(()=>{});
});
const $=(s,r=document)=>r.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asset=p=>'./assets/'+p, main=$('#main');let site,patterns,products,cleanups=[],cleanup=()=>{for(const fn of cleanups){try{fn()}catch{}};cleanups=[]},epoch=0,fetchSignal=null;let worldLibraryRows=[],basicElementRows=[],libraryItems=[];const worldImageCache=new Map();let worldMotifVerifier=null,worldCmaVerifier=null,worldAicVerifier=null;const catalogData=new Map(),catalogLoads=new Map(),storeKey='lihuaji.pages.progress.v1';let progress={days:[],best:0};try{progress={...progress,...JSON.parse(localStorage.getItem(storeKey)||'{}')}}catch{}
function loadCatalog(name){if(catalogData.has(name))return Promise.resolve(catalogData.get(name));let pending=catalogLoads.get(name);if(!pending){const opts={signal:fetchSignal};pending=fetch(`./content/${name}.json?v=perf-v10`,opts).then(r=>{if(!r.ok)throw Error('目录加载失败，请刷新重试');return r.json()}).then(data=>{catalogData.set(name,data);if(name==='site')site=data;if(name==='patterns')patterns=data;if(name==='products')products=data;return data}).catch(error=>{catalogLoads.delete(name);if(error?.name==='AbortError')throw error;throw error});catalogLoads.set(name,pending)}return pending}
function save(){try{localStorage.setItem(storeKey,JSON.stringify(progress))}catch{toast('浏览器未允许本地保存，本次仍可继续体验。')}}
function toast(text){const t=$('#toast');if(!t)return;t.textContent=text;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),4500)}
function debounce(fn,ms=150){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}}
const _modal=$('#modal'),_modalBody=$('#modal-body'),_closeModal=$('#close-modal');
if(_modalBody)_modalBody.innerHTML='';
if(_closeModal){_closeModal.innerHTML=icon('close');_closeModal.onclick=()=>_modal?.close?.();}
if(_modal){_modal.addEventListener('click',e=>{if(e.target===_modal){const r=_modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)_modal.close()}});}
function modal(html){if(!_modalBody||!_modal)return;_modalBody.innerHTML=html;_modal.showModal();}
function download(name,content,type='text/plain'){const u=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)}
const title=(a,b='')=>`<div class="page-title"><div><h1>${esc(a)}</h1><p class="sub">${esc(b)}</p></div></div>`;
function image(p,src,alt){return `<img src="${esc(src)}" alt="${esc(alt)}" width="320" height="320" loading="lazy" decoding="async">`}
const patternCard=p=>`<button class="card card-image" data-pattern="${esc(p.id)}">${p.isBasicElement?image(p,p.image,p.title+' · 独立SVG教学元素'):p.isWorldMotif?(worldImageCache.get(p.id)?.ok?`<img src="${esc(worldImageCache.get(p.id).image)}" alt="${esc(p.title)} · 官方核验公有领域馆藏原作" width="320" height="320" loading="lazy" decoding="async">`:'<span class="world-safe-thumbnail" style="display:grid;place-items:center;min-height:170px;aspect-ratio:1;background:#f6f3eb;color:#66706a;text-align:center;padding:1em">馆藏图片核验中</span>'):image(p,p.thumbnail,p.title)}<div class="card-body"><h3>${esc(p.title)}</h3><p class="sub">${esc(p.region)} · ${p.isBasicElement?'基础元素 · 可导出SVG':p.isWorldMotif?'馆藏原作 · '+esc(p.sourcePlatform):p.collection==='basic'?'简易':'复杂参考'}</p></div></button>`;
async function loadWorldPreview(p){if(worldImageCache.has(p.id))return worldImageCache.get(p.id);try{const response=await fetch(p.sourceApiUrl);if(!response.ok)throw Error('馆方暂时不可用');const api=await response.json();let verified=(p.sourcePlatform==='CMA'?worldCmaVerifier?.verifyCmaPatternImage(p,api):p.sourcePlatform==='AIC'?worldAicVerifier?.verifyAicPatternImage(p,api):worldMotifVerifier?.verifyMetPatternImage(p,api))||{ok:false};worldImageCache.set(p.id,verified);return verified;}catch{return {ok:false,reason:'馆方图像核验暂不可用'}}}
function fillWorldPreviews(root){let observer;const pending=new Set();const hydrate=async box=>{const btn=box.closest('[data-pattern]');const p=libraryItems.find(x=>x.id===btn?.dataset.pattern);if(!p?.isWorldMotif||pending.has(p.id))return;pending.add(p.id);const proof=await loadWorldPreview(p);if(!document.contains(box))return;if(proof.ok){const img=document.createElement('img');img.src=proof.image;img.alt=p.title+' · 官方核验公有领域馆藏原作';img.width=320;img.height=320;img.loading='lazy';img.decoding='async';img.onerror=()=>{img.replaceWith(box)};box.replaceWith(img)}else box.textContent='暂未核验到开放馆藏图片';};const placeholders=[...root.querySelectorAll('.world-safe-thumbnail')];if('IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);void hydrate(e.target)}},{rootMargin:'100px'});placeholders.forEach(x=>observer.observe(x));}else placeholders.slice(0,12).forEach(x=>void hydrate(x));return()=>observer?.disconnect()}

const productCard=p=>`<a class="card card-image link" href="#product/${encodeURIComponent(p.id)}">${image(p,asset(p.thumbnail_path||p.image_path),p.title)}<div class="card-body"><h3>${esc(p.title)}</h3><p class="sub">${esc(p.category)} · ${p.variants.length}种规格参考</p></div></a>`;
function bindPatterns(root=main){root.querySelectorAll('[data-pattern]').forEach(b=>b.onclick=()=>showPattern(libraryItems.find(x=>x.id===b.dataset.pattern)))}
function safeLink(v){try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?esc(u.href):'#'}catch{return '#'}}
async function showPattern(p){if(!p)return;if(p.isBasicElement){modal(`<h2>${esc(p.title)}</h2><img class="image-fit" src="${esc(p.image)}" alt="${esc(p.title)} · 独立SVG元素"><p><strong>基础元素 · 教学简化重绘 · ${esc(p.elementForm==='repeatable'?'可拼接边饰':'单体单元')}</strong></p><p>${esc(p.region)} · ${esc(p.culture)} · ${esc(p.date)}</p><p>类别：${esc(p.motifClass)}</p><p>${esc(p.description)}</p><p class="small">参考馆藏来源：${esc(p.source)} · 藏品编号：${esc(p.accession)}</p><p class="small">${esc(p.usageCaution)}</p><div class="row"><a class="btn primary" download="${esc(p.id)}.svg" href="${esc(p.image)}">下载独立SVG纹样</a><a class="btn" href="${safeLink(p.sourceUrl)}" rel="noopener noreferrer" target="_blank">查看官方来源</a><a class="btn" href="${safeLink(p.licenseUrl)}" rel="noopener noreferrer" target="_blank">馆藏许可政策</a></div><p class="small">本图是依照馆藏主题进行的原创简化教学构形，并非馆藏局部裁切或经过专家核实的历史复原。可下载重组，但不得视为对应文化的原样传承。</p>`);return;}if(p.isWorldMotif){modal(`<h2>${esc(p.title)}</h2><div id="world-pattern-modal-preview" class="small">正在核验馆方开放图像…</div><p>${esc(p.description)}</p><p>${esc(p.region)} · ${esc(p.culture)} · ${esc(p.date)}</p><p>纹样构成：${esc(p.motif)} · 文化边界：${esc(p.semanticScope)}</p><p>来源机构：${esc(p.source)} · 藏品编号：${esc(p.museumObjectId)} · 馆方原标题：${esc(p.originalTitle)}</p><div class="row"><a class="btn" href="${safeLink(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">查看博物馆原始藏品</a><a class="btn" href="${safeLink(p.licenseUrl)}" target="_blank" rel="noopener noreferrer">馆方图像许可政策</a></div><p class="small">这是馆藏原作参考，不是从原物自动提取或复原的独立纹样。特殊仪式和文化图像不代表可任意商业使用。</p>`);const target=$('#world-pattern-modal-preview');const proof=await loadWorldPreview(p);if(!target?.isConnected)return;if(proof.ok){const pic=document.createElement('img');pic.src=proof.image;pic.alt=p.title+' · 馆藏原作';pic.className='image-fit';pic.onerror=()=>pic.replaceWith(document.createTextNode('馆方原图暂时不可显示'));target.replaceChildren(pic);}else target.textContent=proof.reason||'馆方未开放该图像';return;}modal(`<h2>${esc(p.title)}</h2><img class="image-fit" src="${esc(p.image)}" alt="${esc(p.title)}"><p>${esc(p.description||'')}</p><p>${esc(p.region)} · ${esc(p.source||'')} · ${esc(p.license||'')}</p><p>作者：${esc(p.author||'请查看原始出处')}</p><div class="row"><a class="btn" href="${safeLink(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">原始出处</a><a class="btn" href="${safeLink(p.licenseUrl)}" target="_blank" rel="noopener noreferrer">使用许可</a><a class="btn primary" href="#create/${encodeURIComponent(p.id)}">以此纹样练习转稿</a></div><p class="small">图片来源及授权以逐件标注的出处和许可为准；未核验图片不得视为可自由使用。</p>${p.batch?`<details class="pattern-source-details"><summary>纹样资料与取样建议</summary><p>原作名称：${esc(p.originalTitle)}</p><p>年代：${esc(p.date||'馆方未注明')} · 馆藏编号：${esc(p.accession)}</p><p>文化归属：${esc((p.culture||[]).join('；'))}</p><p>材料与技法（馆方原文）：${esc(p.technique)}</p><p>题材：${esc((p.tags||[]).join('、'))}</p><p>${esc(p.curationNote)}</p><p>${esc(p.labelNote)}</p><p>图片处理：${esc(p.changes)} · 来源核对：${esc(p.rightsVerifiedAt)}</p>${p.sourcePlatform==='The Met'?`<p>来源平台：${esc(p.sourcePlatform)} · 来源级别：${esc(p.license)} · 质量标记：精选 · 二维转三维：适配参考</p><p>馆藏对象 ID：${esc(p.museumObjectId)} · 对象名称：${esc(p.museumObjectTitle)}</p><p>馆方记录：<a href="${safeLink(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">查看 The Met 藏品页</a> · <a href="${safeLink(p.sourceApiUrl)}" target="_blank" rel="noopener noreferrer">查看开放 API 记录</a></p><p>本条为从馆藏图像中筛选的祥云母版方向；展示整件馆藏图，未单独裁切云纹。</p>`:''}</details>`:''}<div id="pattern-cultural-note"></div>`);if((p.license==='CC0'&&/克利夫兰|Cleveland/.test(String(p.source||'')))||(p.sourcePlatform==='The Met'&&p.publicDomain===true)){const row=$('#modal-body').querySelector('.row');if(row){const link=document.createElement('a');link.className='btn';link.href='#palette';link.textContent='查看此馆藏图像的六色配色';link.onclick=()=>{try{sessionStorage.setItem('lihuaji:color-atlas-query',p.sourcePlatform==='The Met'?String(p.museumObjectId):p.id);}catch{}$('#modal').close();};row.append(link);}}const {appendPatternKnowledge}=await import('./assets/story-page.js');appendPatternKnowledge($('#pattern-cultural-note'),p)}
const names={story:'故事译绣',home:'首页',library:'灵感 · 祥云纹样库',create:'译绣 · 照片转稿',ar:'AR 绣境',face:'文创试搭',gallery:'梨花绣馆',game:'祥云配对挑战',guide:'刺绣文化百科',palette:'东方色谱',profile:'我的学习记录',collaborate:'协作修改',about:'功能与隐私说明',search:'搜索绣品、针法、文化',exhibit:'梨花新绣'};
function menu(open){
 document.body.classList.toggle('menu-open',open);
 $('#nav-scrim').hidden=!open;$('#menu').setAttribute('aria-expanded',String(open));
 $('#sidebar').inert=!open;
 if(open)$('#close-nav').focus();else if($('#sidebar').contains(document.activeElement))$('#menu').focus();
}
$('#menu').innerHTML=icon('menu');$('#close-nav').innerHTML=icon('close');
$('#site-search .search-submit').innerHTML=icon('search');$('#scan-shortcut').innerHTML=icon('scan');
$('#menu').onclick=()=>menu(!document.body.classList.contains('menu-open'));
$('#close-nav').onclick=()=>menu(false);$('#nav-scrim').onclick=()=>menu(false);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')menu(false);
 if(e.key==='Tab'&&document.body.classList.contains('menu-open')){
  const all=[...$('#sidebar').querySelectorAll('a,button,input,select')].filter(x=>!x.disabled);
  const first=all[0],last=all.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 }
});
function navigate(hash){if(location.hash===hash)route();else location.hash=hash}
$('#site-search').onsubmit=e=>{e.preventDefault();navigate('#search/'+encodeURIComponent($('#global-search').value.trim()))};
function home(){
 if(!document.querySelector('link[data-home-library-stats]')){const link=document.createElement('link');link.rel='stylesheet';link.href='./assets/home-library-stats.css?v=20261020';link.dataset.homeLibraryStats='';document.head.append(link)}
 main.innerHTML=homeMarkup(site,esc);
 void loadCatalog('library-stats').then(stats=>{
  const target=main.querySelector('#home-library-metrics');if(!target)return;
  if(!Number.isSafeInteger(stats.totalCatalogRecords)||stats.totalCatalogRecords!==stats.originalPatterns+stats.worldMuseumReferences+(stats.basicElementReferences||0))return;
  target.querySelector('[data-home-motifs-total]').textContent=stats.totalCatalogRecords.toLocaleString('zh-CN');
  target.querySelector('[data-home-motifs-new]').textContent=stats.addedMuseumReferences.toLocaleString('zh-CN');
  target.querySelector('[data-home-motifs-regions]').textContent=String(Object.keys(stats.addedByRegion||{}).length);
  const basicLabel=target.querySelector('[data-home-basic-count]');if(basicLabel)basicLabel.textContent=(stats.basicElementReferences||0).toLocaleString('zh-CN');
  target.classList.add('is-ready');
 }).catch(()=>{});
 main.querySelectorAll('[data-stitch]').forEach(b=>b.onclick=()=>{
  const st=stitchArchive[Number(b.dataset.stitch)];
  modal(`<article class="stitch-detail"><img src="./assets/ivory/${st.image}.webp" alt="丝线工艺概念特写"><h2>${esc(st.name)}</h2><p>${esc(st.body)}</p><p class="small">图片为针线质感概念示意。实际操作以课堂练习和专业指导为准。</p><a class="btn primary" href="#ar">进入基础针法课堂 ${icon('arrow')}</a></article>`);
 });
}
const libraryState={q:'',kind:'',region:'',page:1};
function renderRegionOptions(items){
 const counts=new Map();
 for(const row of items)counts.set(canonicalRegion(row),(counts.get(canonicalRegion(row))||0)+1);
 let options='<option value="">全部文化地区（'+items.length.toLocaleString('zh-CN')+'）</option>';
 const accounted=new Set();
 for(const group of REGION_GROUPS){
  const present=group.regions.filter(region=>(counts.get(region)||0)>0);
  if(!present.length)continue;
  options+='<optgroup label="'+esc(group.label)+'">'+present.map(region=>{accounted.add(region);return '<option value="'+esc(region)+'">'+esc(region)+' · '+counts.get(region).toLocaleString('zh-CN')+'</option>'}).join('')+'</optgroup>';
 }
 const remaining=[...counts.keys()].filter(region=>!accounted.has(region));
 if(remaining.length)options+='<optgroup label="其他待细分">'+remaining.map(region=>'<option value="'+esc(region)+'">'+esc(region)+' · '+counts.get(region).toLocaleString('zh-CN')+'</option>').join('')+'</optgroup>';
 return options;
}
function renderStyleOptions(items){
 let html='<option value="">全部纹样风格（'+items.length.toLocaleString('zh-CN')+'）</option>';
 for(const group of STYLE_GROUPS){
  const listed=group.styles.map(style=>({...style,n:items.filter(item=>matchesMotifStyle(item,style.value)).length})).filter(style=>style.n>0);
  if(!listed.length)continue;
  html+='<optgroup label="'+esc(group.label)+'">'+listed.map(style=>'<option value="'+esc(style.value)+'">'+esc(style.label)+' · '+style.n.toLocaleString('zh-CN')+'</option>').join('')+'</optgroup>';
 }
 return html;
}
function mountLibraryFilterStyle(){
 if(document.querySelector('link[data-library-filters]'))return;
 const link=document.createElement('link');link.rel='stylesheet';link.href='./assets/library-filters.css?v=20261021';link.dataset.libraryFilters='';
 document.head.append(link);
}
function blendWorldLibraryRows(entries){
 const basics=entries.filter(x=>x.isBasicElement),originals=entries.filter(x=>!x.isWorldMotif&&!x.isBasicElement),world=entries.filter(x=>x.isWorldMotif);
 if(!world.length)return entries;
 const regionOrder=['中亚','东亚邻邦','波斯与西亚','埃及与地中海','欧洲','非洲','南亚','东南亚','美洲'];
 const bins=new Map(regionOrder.map(name=>[name,[]]));
 const sourceRank=row=>row.sourcePlatform==='CMA'?0:row.sourcePlatform==='AIC'?1:2;
 for(const row of world.slice().sort((a,b)=>sourceRank(a)-sourceRank(b))){if(!bins.has(row.region))bins.set(row.region,[]);bins.get(row.region).push(row)}
 const rotated=[];
 while(rotated.length<world.length){for(const name of bins.keys()){const item=bins.get(name).shift();if(item)rotated.push(item)}}
 const merged=[];let i=0,j=0,k=0;
 while(i<originals.length||j<rotated.length||k<basics.length){if(k<basics.length)merged.push(basics[k++]);if(i<originals.length)merged.push(originals[i++]);if(j<rotated.length)merged.push(rotated[j++]);if(i<originals.length)merged.push(originals[i++])}
 return merged;
}
function library(){
 const basicCount=patterns.filter(p=>p.collection==='basic').length,archiveCount=patterns.filter(p=>p.collection==='archive').length;
 libraryItems=[...patterns,...worldLibraryRows,...basicElementRows];
 mountLibraryFilterStyle();
 main.innerHTML=title('灵感图录 · 祥云纹样库',`${patterns.length}份原有传统纹样全部保留，并持续纳入世界各地可溯源的馆藏纹样参考。`)+`<div class="filter-bar library-filter-bar" id="library-filters" role="search" aria-label="筛选祥云纹样"><div class="library-filter-header"><div><span class="library-filter-kicker">PATTERN INDEX / 图录检索</span><h2>从一枚纹样，找到创作灵感</h2><p>按名称检索，再按文化地区和装饰风格逐步缩小范围。</p></div><span class="library-filter-decoration" aria-hidden="true">纹 · 样</span></div><label class="library-filter-field library-search-field"><span class="library-filter-label">搜索题材或名称</span><input id="pattern-search" type="search" autocomplete="off" placeholder="例如：莲花、祥云、蝴蝶、八角星…" value="${esc(libraryState.q)}"><small>可搜索中文名称、馆藏名称、母题或编号</small></label><label class="library-filter-field library-region-field"><span class="library-filter-label">文化地区</span><select id="pattern-region" aria-label="按文化地区筛选">${renderRegionOptions(libraryItems)}</select><small>按原始文化归属整理，保留跨区域来源</small></label><label class="library-filter-field library-style-field"><span class="library-filter-label">纹样风格</span><select id="pattern-kind" aria-label="按纹样风格筛选">${renderStyleOptions(libraryItems)}</select><small>独立元素、花草、几何、边饰等</small></label><div class="library-filter-footer"><div class="library-filter-hints"><span>试试搜索</span>${['莲花','云纹','鱼纹','几何'].map(q=>'<button type="button" class="library-search-suggestion" data-library-query="'+esc(q)+'">'+esc(q)+'</button>').join('')}</div><button type="button" id="library-filter-reset" class="library-filter-reset" aria-label="清除所有筛选">清空筛选</button></div></div><p id="pattern-count" role="status" aria-live="polite"></p><div id="patterns" class="grid four"></div><div id="pagination" class="row"></div>`;
 $('#pattern-kind').value=libraryState.kind;$('#pattern-region').value=libraryState.region;
 let rows=[],observer,previewCleanup=()=>{};
 const visible=()=>Math.min(rows.length,libraryState.page*24),pageCount=()=>Math.max(1,Math.ceil(rows.length/24));
 const updatePager=()=>{
  const pages=pageCount(),count=visible();$('#pattern-count').textContent=`找到${rows.length}份 · 已显示${count}份 · 第${libraryState.page}/${pages}页`;
  $('#pagination').innerHTML=`<button id="prev" ${libraryState.page<=1?'disabled':''}>上一页</button><button id="next" ${libraryState.page>=pages?'disabled':''}>继续加载</button>`;
  $('#prev').onclick=()=>{libraryState.page=Math.max(1,libraryState.page-1);render();$('#pattern-count').scrollIntoView()};$('#next').onclick=()=>loadNext(true);
  observer?.disconnect();if(libraryState.page<pages&&'IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))loadNext(false)},{rootMargin:'240px'});observer.observe($('#pagination'))}
 };
 const loadNext=scroll=>{if(libraryState.page>=pageCount())return;const start=visible();libraryState.page++;$('#patterns').insertAdjacentHTML('beforeend',rows.slice(start,visible()).map(patternCard).join(''));bindPatterns();previewCleanup();previewCleanup=fillWorldPreviews($('#patterns'));updatePager();if(scroll)$('#pattern-count').scrollIntoView()};
 const render=()=>{
  const q=libraryState.q.trim().toLowerCase();
  rows=filteredMotifs(libraryItems,{keyword:q,region:libraryState.region,style:libraryState.kind}).sort((a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured))||(b.sortWeight||0)-(a.sortWeight||0));
  // Default gallery view interleaves accession-backed new world sources and original works without adding any extra tabs or layouts.
  if(!q&&!libraryState.kind&&!libraryState.region)rows=blendWorldLibraryRows(rows);
  const reset=$('#library-filter-reset');if(reset)reset.disabled=!q&&!libraryState.kind&&!libraryState.region;
  libraryState.page=Math.min(libraryState.page,pageCount());$('#patterns').innerHTML=rows.slice(0,visible()).map(patternCard).join('')||'<p>没有匹配结果，请换个关键词。</p>';bindPatterns();previewCleanup();previewCleanup=fillWorldPreviews($('#patterns'));updatePager();
 };
 for(const [id,key] of [['pattern-search','q'],['pattern-kind','kind'],['pattern-region','region']])$('#'+id).oninput=debounce(e=>{libraryState[key]=e.target.value;libraryState.page=1;render()},150);
 $('#library-filter-reset').onclick=()=>{libraryState.q='';libraryState.kind='';libraryState.region='';libraryState.page=1;$('#pattern-search').value='';$('#pattern-region').value='';$('#pattern-kind').value='';render();$('#pattern-search').focus()};
 main.querySelectorAll('[data-library-query]').forEach(button=>button.onclick=()=>{libraryState.q=button.dataset.libraryQuery;libraryState.page=1;$('#pattern-search').value=libraryState.q;render()});
 render();
 const worldEpoch=epoch;
 void Promise.all([
  import('./assets/world-motifs-page.js').then(async m=>({module:m,data:await m.loadWorldMotifCatalog()})),
  import('./assets/world-motifs-cma.js').then(async m=>({module:m,data:await m.loadCmaWorldMotifs()})),
  import('./assets/world-motifs-aic.js').then(async m=>({module:m,data:await m.loadAicWorldMotifs()})),
  import('./assets/world-motifs-cma.js').then(async m=>({module:m,data:await m.loadCmaExpansionWorldMotifs()})),
  import('./assets/basic-elements-page.js?v=20261020').then(async m=>({module:m,data:await m.loadBasicElements()}))
 ]).then(([met,cma,aic,extra,basic])=>{
  if(worldEpoch!==epoch)return;
  const fromMet=met.module.validateWorldMotifs(met.data,patterns).rows;
  const fromCma=cma.module.validateCmaWorldMotifs(cma.data,[...patterns,...fromMet]).rows;
  const fromAic=aic.module.validateAicWorldMotifs(aic.data,[...patterns,...fromMet,...fromCma]).rows;
  const fromExtra=extra.module.validateCmaExpansionWorldMotifs(extra.data,[...patterns,...fromMet,...fromCma,...fromAic]).rows;
  const counted=Object.fromEntries(['东亚邻邦','东南亚','南亚','中亚','波斯与西亚','埃及与地中海','欧洲','非洲','美洲'].map(region=>[region,[...fromCma,...fromAic].filter(x=>x.region===region).length]));
  if(Object.values(counted).some(count=>count!==50))throw Error('每个文化地区需要50件馆方可溯源馆藏');
  worldMotifVerifier=met.module;worldCmaVerifier=cma.module;worldAicVerifier=aic.module;
  // Newest CC0 artworks are interleaved at the top of the unchanged library grid, rather than hidden on later pages.
  worldLibraryRows=[...fromExtra,...fromCma,...fromAic,...fromMet].map(p=>({...p,isWorldMotif:true,collection:'archive'}));
  basicElementRows=basic.module.validateBasicElements(basic.data,[...fromCma,...fromAic,...fromExtra],patterns).rows;
  libraryItems=[...patterns,...worldLibraryRows,...basicElementRows];
  const caption=main.querySelector('.page-title .sub');
  if(caption)caption.textContent='纹样库共 '+libraryItems.length.toLocaleString('zh-CN')+' 条：原有传统纹样 '+patterns.length.toLocaleString('zh-CN')+' 份、世界馆藏参考 '+worldLibraryRows.length.toLocaleString('zh-CN')+' 件、方案B新增独立基础SVG元素 '+basicElementRows.length+' 件（1000件规划目标，当前为首批教学简化重绘）；保留三个原有筛选，馆藏原图按官方许可核验。';
  const select=$('#pattern-region');if(!select)return;
  select.innerHTML=renderRegionOptions(libraryItems);select.value=libraryState.region;
  const styleSelect=$('#pattern-kind');styleSelect.innerHTML=renderStyleOptions(libraryItems);styleSelect.value=libraryState.kind;
  render();
 }).catch(error=>{console.warn('全球馆藏数据需要重新核验，原始1088条资料不受影响',error)});

 cleanups.push(()=>{observer?.disconnect();previewCleanup()});
}

function gallery(query=''){
 main.innerHTML=title('梨花绣馆','让工艺走进日常。75件文创资料，2418种规格，慢慢看见一针一线的心意。')+`<div class="gallery-heading"><img src="./assets/ivory/garden.webp" alt="梨花园林概念场景"><p>从眼罩、丝巾到身边的小物，探索传统手艺的当代表达。<br><span class="small">图册仅作文化展示与搭配体验，不提供交易。</span></p></div><label>查找文创<input id="product-search" value="${esc(query)}" placeholder="眼罩、丝巾、手链、团扇…"></label><div id="product-categories" class="catalog-tabs" aria-label="文创分类"></div><p id="product-count" role="status"></p><div id="products" class="grid four"></div><div id="product-pagination" class="row"></div>`;
 let category='',observer,limit=12;const groups=[...new Set(products.map(p=>p.preview_group||p.category))];
 const render=()=>{const q=$('#product-search').value.trim().toLowerCase(),list=products.filter(p=>(!category||(p.preview_group||p.category)===category)&&(!q||(p.title+p.category).toLowerCase().includes(q)));const shown=Math.min(limit,list.length);$('#product-count').textContent=`共${list.length}件文创资料 · 已显示${shown}件`;$('#products').innerHTML=list.slice(0,shown).map(productCard).join('')||'<p class="empty">暂未找到这件文创。换个名称，或看看其他分类。</p>';$('#product-categories').innerHTML=['',...groups].map(c=>`<button data-category="${esc(c)}" aria-pressed="${category===c}">${esc(c||'全部')}</button>`).join('');$('#product-categories').querySelectorAll('button').forEach(b=>b.onclick=()=>{category=b.dataset.category;limit=12;render()});$('#product-pagination').innerHTML=list.length>shown?'<button id="product-more">继续加载</button>':'';$('#product-more')?.addEventListener('click',()=>{limit+=12;render()});observer?.disconnect();if(list.length>shown&&'IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){limit+=12;render()}},{rootMargin:'240px'});observer.observe($('#product-pagination'))}};
 $('#product-search').oninput=debounce(()=>{limit=12;render()},150);render();cleanups.push(()=>observer?.disconnect())
}
function product(id){const p=products.find(x=>x.id===id);if(!p)throw Error('文创条目不存在');main.innerHTML=title(p.title,'文创资料展示，不提供购买、库存承诺或真实订单。')+`<div class="split"><img class="image-fit" src="${asset(p.image_path)}" alt="${esc(p.title)}"><div class="card"><p>${esc(p.description||'')}</p><label>选择款式<select id="sku">${p.variants.map(s=>`<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('')}</select></label><p id="sku-note"></p><a id="product-tryon" class="btn primary">查看此款搭配</a></div></div>`;const render=()=>{const v=p.variants.find(x=>x.id===$('#sku').value);$('#sku-note').textContent=v.note;$('#product-tryon').href=`#face/${encodeURIComponent(p.id)}~${encodeURIComponent(v.id)}`};$('#sku').onchange=render;render()}
async function create(id){const storySession=id==='story'?getStorySession():null;const {readImage,generate,designSVG,pathCSV,dataURL}=await import('./assets/engine.js');if(id==='story'&&!storySession?.selected){main.innerHTML=title('先选一套故事纹样')+'<a class="btn primary" href="#story">返回故事译绣</a>';return;}let source=storySession?dataURL(storySession.selected.svg):'./assets/ivory/embroidery.webp',sourceRecord=patterns?.find(x=>x.id===id);if(sourceRecord)source=sourceRecord.image;main.innerHTML=title('译绣 · 把灵感绣出来','从一张照片出发，试着安排线色与针路。图像在本机处理，工艺评估仅供小样参考。')+`<ol class="step-strip"><li><b>01</b> 选择图片</li><li><b>02</b> 调整线色</li><li><b>03</b> 下载绣稿</li></ol><p class="small"><a href="#story">从一段故事生成纹样</a></p><div class="split create-layout"><div class="card"><img id="source-preview" class="image-fit" src="${esc(source)}" alt="当前转稿素材"><label>选择自己有权使用的图片<input id="upload" type="file" accept="image/png,image/jpeg,image/webp"></label><p class="small">照片不上传，不保存到公共仓库。刷新页面会清除当前照片。</p></div><form id="create-form" class="card"><label>作品名称<input name="title" value="${esc(sourceRecord?.title||(storySession?'故事数字工艺参考稿':'花间绣稿'))}" maxlength="60" required></label><label>成品边长（厘米）<input name="size" type="number" value="16" min="5" max="50" required></label><label>参考线距（毫米）<input name="spacing" type="number" value="0.6" min="0.3" max="1.5" step="0.1" required></label><label>颜色数量<select name="colors"><option>4</option><option selected>6</option><option>8</option><option>12</option></select></label><label>针法<select name="stitch"><option>直线针</option><option>套针</option><option>滚针</option></select></label><label class="check"><input type="checkbox" required>我有权使用该图片，并会遵守素材的署名与使用许可。</label><button id="generate" class="primary">生成工艺参考稿</button><p id="create-status" role="status"></p></form></div><div id="result"></div>`;let storySource=!!storySession,loadTask=Promise.resolve();$('#upload').onchange=e=>{const file=e.target.files[0];if(!file)return;loadTask=readImage(file).then(v=>{source=v;sourceRecord=null;storySource=false;$('#source-preview').src=v}).catch(e=>{$('#create-status').textContent=e.message;throw e});loadTask.catch(()=>{})};const runEpoch=epoch;$('#create-form').onsubmit=async e=>{e.preventDefault();$('#generate').disabled=true;$('#create-status').textContent='正在分色与计算针路…';try{await loadTask;await new Promise(r=>setTimeout(r,30));const opt=Object.fromEntries(new FormData(e.target));opt.colors=Number(opt.colors);opt.ignoreBg=false;const d=await generate(source,opt);if(epoch!==runEpoch)return;if(storySource){storySession.finalOutput={type:'数字工艺参考稿',options:opt,score:d.score,metrics:d.metrics,svg:d.svg,csv:pathCSV(d)};recordAction('embroidery',{options:opt,score:d.score,stitches:d.paths.length});}if(sourceRecord){d.archiveSource={title:sourceRecord.title,sourceUrl:sourceRecord.sourceUrl,author:sourceRecord.author,license:sourceRecord.license,licenseUrl:sourceRecord.licenseUrl};d.svg=designSVG(d)}$('#result').innerHTML=`<h2>工艺参考稿</h2><div class="split"><div class="result-svg">${d.svg}</div><div class="card"><h3>参考评分 ${d.score}/100</h3><p>${d.paths.length}段针路 · ${d.colors.length}种数字参考色</p><p>${d.tips.map(esc).join('<br>')}</p><p>该评分不是可生产保证；先试绣小样。没有提交版权登记或上链。</p><div class="row"><button id="save-svg">下载 SVG 绣稿</button><button id="save-csv">下载针路 CSV</button></div></div></div>`;$('#save-svg').onclick=()=>download('梨花季绣稿.svg',d.svg,'image/svg+xml');$('#save-csv').onclick=()=>download('梨花季针路.csv',pathCSV(d),'text/csv');if(storySource){const row=document.createElement('p');row.className='row';row.innerHTML='<a class="btn primary" href="#ar/story">进入我的绣境</a><button id="save-story-session">下载完整创作过程</button><a class="btn" href="#story">返回调整纹样</a>';$('#result').append(row);$('#save-story-session').onclick=async()=>download('lihuaji-aigc-session.json',JSON.stringify(await exportSession(),null,2),'application/json');}$('#create-status').textContent='已完成，结果仅在当前页面内。'}catch(err){if(epoch===runEpoch)$('#create-status').textContent=err.message}finally{if(epoch===runEpoch)$('#generate').disabled=false}}}
function shuffle(rows){const a=[...rows];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
async function game(){
 const gameEpoch=epoch;
 const {mountMotifGamePark}=await import('./assets/motif-game-park.js?v=20261021-unified-wallet-drag');
 if(gameEpoch!==epoch)return;
 let archivePromise=null;
 const getArchive=()=>{
  if(!archivePromise)archivePromise=Promise.all([
   import('./assets/world-motifs-page.js').then(async m=>({m,data:await m.loadWorldMotifCatalog()})),
   import('./assets/world-motifs-cma.js').then(async m=>({m,data:await m.loadCmaWorldMotifs()})),
   import('./assets/world-motifs-aic.js').then(async m=>({m,data:await m.loadAicWorldMotifs()})),
   import('./assets/world-motifs-cma.js').then(async m=>({m,data:await m.loadCmaExpansionWorldMotifs()}))
  ]).then(([met,cma,aic,extra])=>{
   const fromMet=met.m.validateWorldMotifs(met.data,patterns).rows;
   const fromCma=cma.m.validateCmaWorldMotifs(cma.data,[...patterns,...fromMet]).rows;
   const fromAic=aic.m.validateAicWorldMotifs(aic.data,[...patterns,...fromMet,...fromCma]).rows;
   const fromExtra=extra.m.validateCmaExpansionWorldMotifs(extra.data,[...patterns,...fromMet,...fromCma,...fromAic]).rows;
   worldMotifVerifier=met.m;worldCmaVerifier=cma.m;worldAicVerifier=aic.m;
   return [...fromMet,...fromCma,...fromAic,...fromExtra];
  }).catch(e=>{archivePromise=null;throw e});
  return archivePromise;
 };
 const dispose=mountMotifGamePark(main,{
  patterns,
  loadBasic:async()=>{
   const [basic,archive]=await Promise.all([import('./assets/basic-elements-page.js?v=20261020'),getArchive()]);
   const raw=await basic.loadBasicElements();
   return basic.validateBasicElements(raw,archive,patterns).rows;
  },
  loadMuseum:async()=>{const archive=await getArchive();return archive.map(row=>({...row,isWorldMotif:true,collection:'archive'}))},
  verifyMuseum:async row=>loadWorldPreview(row),
  onLegacyScore:score=>{progress.best=Math.max(progress.best,score);save()},
  isCurrent:()=>gameEpoch===epoch
 });
 if(gameEpoch===epoch)cleanups.push(dispose);else dispose();
}
function face(value=''){const [id,sku]=value.split('~');main.innerHTML=title('文创试搭','所有规格可选择；缺独立款式图时显示主图参考。目前只有银杏蓝眼罩有专用自动跟脸贴图。')+`<iframe id="face-frame" class="demo-frame" title="文创照片搭配" allow="camera" src="./face.html?v=ivory-20261005&product=${encodeURIComponent(id||'')}&sku=${encodeURIComponent(sku||'')}"></iframe>`;cleanups.push(()=>$('#face-frame')?.contentWindow?.postMessage({scope:'lihua-face-host',type:'stop'},location.origin))}
async function story(){const ticket=epoch;const {mountStory}=await import('./assets/story-page.js');if(ticket!==epoch)return;const dispose=await mountStory(main,{download,navigate,isCurrent:()=>epoch===ticket});if(epoch===ticket)cleanups.push(dispose);else dispose();}
async function ar(id=''){
 const arEpoch=epoch;
 // Backward-compatible learning/course links now belong to the encyclopedia.
 if(['learn-tao','learn-gun','mooc-suxiu'].includes(id)){
  navigate('#guide/'+encodeURIComponent(id));return;
 }
 const custom=id==='story'?getStorySession()?.selected:null;
 if(id==='story'&&!custom){main.innerHTML=title('先选一套故事纹样')+'<a class="btn primary" href="#story">返回故事译绣</a>';return;}
 main.innerHTML=title(custom?'AR 绣境 · 我的故事纹样':'AR 绣境 · 立体观绣',
  '这里专注于实景识别、立体绣品分层、空间针迹显影。针法文字讲解、官方课程和练习路径统一放入刺绣文化百科。')+
  `<div class="row"><a class="btn" href="#guide">进入刺绣文化百科与智能绣娘 ↗</a><a class="btn" href="#guide/learn-tao">学习套针课程</a></div><label class="check"><input id="camera-consent" type="checkbox">同意本次在设备内使用相机，不上传画面。</label><iframe id="ar-frame" class="demo-frame" title="AR绣境：立体纹样、识别追踪与动态针迹" allow="camera; xr-spatial-tracking" src="./assets/ar-experience.html?v=layers-20261009"></iframe><p class="small">这是空间动态工艺示意，不是实体刺绣教学认证。有关散套针历史、材料和工艺的解说请返回百科。</p>`;
 const frame=$('#ar-frame');let active=true,customSent=false;
 const sendCustom=async()=>{if(!custom||customSent)return;customSent=true;try{const {createARLayersFromSVG}=await import('./assets/ar/svg-layers.js');const generated=await createARLayersFromSVG(custom.svg);if(active){frame.contentWindow.postMessage({scope:'lihua-ar-host',type:'generated-pattern',pattern:{...generated,name:custom.title.slice(0,70)}},location.origin);}}catch(e){if(active)toast('作品分层未完成：'+e.message);}};
 const send=()=>frame.contentWindow?.postMessage({scope:'lihua-ar-host',type:'consent',value:$('#camera-consent').checked},location.origin);
 const receive=e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.scope!=='lihua-ar')return;if(e.data.type==='ready'){send();sendCustom();}if(e.data.type==='resize'&&Number.isFinite(e.data.height))frame.style.height=Math.min(2200,Math.max(500,Math.ceil(e.data.height)+2))+'px';};
 window.addEventListener('message',receive);$('#camera-consent').onchange=send;frame.onload=send;
 cleanups.push(()=>{active=false;window.removeEventListener('message',receive);frame.contentWindow?.postMessage({scope:'lihua-ar-host',type:'stop'},location.origin);});
}
function officialKnowledgeCard(k,data,heading='h2'){
 const sourceById=new Map(data.sources.map(s=>[s.id,s])),byId=new Map(data.knowledge.map(x=>[x.id,x]));
 const links=ids=>ids.map(id=>sourceById.get(id)).filter(Boolean).map(s=>`<a href="${safeLink(s.url)}" target="_blank" rel="noopener noreferrer">查看官方来源：${esc(s.organization)} · ${esc(s.title)}</a>`).join('<br>');
 const relations=[...k.relations.map(r=>({id:r.target,label:({subtypeOf:'属于',relatedTo:'相关',partOf:'所属',stepOf:'所属流程'})[r.type]})),...data.knowledge.filter(x=>x.relations.some(r=>r.target===k.id&&r.type==='subtypeOf')).map(x=>({id:x.id,label:'分型'}))];
 return `<article class="card" data-suxiu="${esc(k.id)}"><${heading}>${esc(k.title)}</${heading}><p>${esc(k.summary)}</p><p class="small">官方来源核验 · ${esc(suxiuCategories[k.category])} · ${esc(suxiuScopes[k.scope])}</p><p class="small">${links(k.sourceIds)}</p><details><summary>事实与关联资料</summary>${k.facts.map(f=>`<p>${esc(f.text)}</p><p class="small">${links(f.sourceIds)}</p>`).join('')}${k.orderedSteps?'<ol>'+k.orderedSteps.map(id=>`<li><a href="#guide/${encodeURIComponent(id)}">${esc(byId.get(id)?.title)}</a></li>`).join('')+'</ol>':''}${relations.map(r=>`<p class="small">${esc(r.label)}：<a href="#guide/${encodeURIComponent(r.id)}">${esc(byId.get(r.id)?.title)}</a></p>`).join('')}${k.limitations?`<p>${esc(k.limitations)}</p>`:''}<p class="small">核验日期：${esc(k.review.accessedDate)}。${esc(k.review.note)}</p></details></article>`;
}
function practiceKnowledgeCard(k,heading='h2'){return `<article class="card" data-practice="true"><${heading}>${esc(k.title)}</${heading}><p>${esc(k.body)}</p><p class="small">${esc(k.source)}${k.url?' · 原项目概述，非本次核验条目':' · 项目自编内容，非官方教程'}</p>${heading==='h3'?'<a class="text-link" href="#ar">进入基础课堂 '+icon('arrow')+'</a>':''}</article>`}
async function guide(query=''){
 const routeEpoch=epoch;
 const module=await import('./assets/embroidery-encyclopedia.js');if(routeEpoch!==epoch)return;
 const {mountEmbroideryEncyclopedia}=module;
 const dispose=await mountEmbroideryEncyclopedia(main,{
  initialQuery:query,officialRenderer:officialKnowledgeCard,practiceRenderer:practiceKnowledgeCard,
  isCurrent:()=>routeEpoch===epoch,onOpenAR:()=>navigate('#ar')
 });
 if(routeEpoch!==epoch){dispose?.();return;}
 // Learning paths and official MOOC remain intact; only their page changes.
 const [learningModule,labModule,videoModule,toolsModule]=await Promise.all([
  import('./assets/learning-path.js'),import('./assets/stitch-lab.js'),
  import('./assets/stitch-video-store.js'),import('./assets/digital-tools-store.js')
 ]);
 if(routeEpoch!==epoch){dispose?.();return;}
 let videoController,labController,digitalController;
 const learningController=learningModule.mountLearningPath($('#learning-path'),{
  initialPath:query==='learn-gun'?'gun':'tao',
  onOpenCourse:({target})=>{document.querySelector('#official-videos')?.scrollIntoView({behavior:'smooth',block:'start'});return videoController?.selectCourseModule(target)??false;},
  onOpenKnowledge:({target})=>{navigate('#guide/'+encodeURIComponent(target));return true;},
  onOpenPractice:async({target})=>{document.querySelector('#stitch-lab')?.scrollIntoView({behavior:'smooth',block:'start'});return await labController?.selectDemo(target)??false;},
  onOpenArt:()=>{navigate('#ar');return true;},
  onOpenTool:async()=>{document.querySelector('#digital-tools')?.scrollIntoView({behavior:'smooth',block:'start'});return await digitalController?.focusOpenButton()??false;}
 });
 labController=labModule.mountStitchLab($('#stitch-lab'),{onDemoProgress:detail=>learningController.recordDemoProgress(detail)});
 digitalController=toolsModule.mountDigitalTools($('#digital-tools'));
 videoController=videoModule.mountVideoArchive($('#official-videos'),{openCourse:query==='mooc-suxiu'});
 $('#encyclopedia-practice').innerHTML=lessons.map((l,i)=>`<article class="card"><h3>${esc(l.name)}</h3><p>${esc(l.summary)}</p><ol>${l.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol><p class="small">${esc(l.tip)}</p><button type="button" data-learn="${i}">记录今日练习</button></article>`).join('');
 main.querySelectorAll('[data-learn]').forEach(b=>b.onclick=()=>{const day=new Date().toLocaleDateString('sv-SE');if(!progress.days.includes(day))progress.days.push(day);save();toast('今日练习已记在此浏览器')});
 cleanups.push(()=>{dispose?.();learningController.dispose();labController?.();digitalController?.();videoController?.();});
 if(['learn-tao','learn-gun','mooc-suxiu'].includes(query))requestAnimationFrame(()=>document.querySelector('#encyclopedia-learning')?.scrollIntoView({block:'start'}));
}
function profile(){const profileEpoch=epoch;main.innerHTML=title('我的 · 慢绣日常','游戏的125关、绣点与道具可在登录后进行云端同步；访客数据仍只留在本机。')+'<section class="card cloud-account-panel" id="cloud-account-panel" aria-label="账号和云端存档"></section>'+`<div class="metrics"><div class="metric-box"><span class="metric">${progress.days.length}</span><p>练习天数</p></div><div class="metric-box"><span class="metric">${progress.best}</span><p>配对最高分</p></div></div><div class="card"><h2>365天慢绣计划</h2><p>按自己的节奏，练习直线针、套针与滚针。</p><a class="btn primary" href="#ar">开始练习</a><p>${progress.days.slice(-14).map(esc).join('、')||'尚无练习记录'}</p><button id="export-progress">导出本机学习记录</button></div><div class="profile-links"><a class="card" href="#game">${icon('game')} 纹样配对 ${icon('arrow')}</a><a class="card" href="#palette">${icon('palette')} 东方色谱 ${icon('arrow')}</a><a class="card" href="#collaborate">${icon('users')} 协作修改 ${icon('arrow')}</a></div>`;$('#export-progress').onclick=()=>download('梨花季学习记录.json',JSON.stringify(progress,null,2),'application/json');
 void import('./assets/cloud-account-ui.js?v=cloud-20261021-1').then(async({mountCloudAccountPanel})=>{
  if(profileEpoch!==epoch)return;
  const target=$('#cloud-account-panel');
  const dispose=await mountCloudAccountPanel(target,cloudAccount);
  if(profileEpoch===epoch)cleanups.push(dispose);else dispose?.();
 }).catch(error=>console.warn('账号面板暂时不可用：',error.message));
}
function collaborate(){main.innerHTML=title('一起修改梨花季','通过公开GitHub仓库协作，提交到main分支后自动更新网站。')+`<article class="card docs-text"><h2>给朋友开放修改权限</h2><p>仓库所有者打开下方“管理合作者”，选择 Add people，输入朋友的GitHub用户名，发送邀请。朋友接受后即可编辑仓库文件。</p><div class="row"><a class="btn primary" href="${site.repository}" target="_blank" rel="noopener">打开公开仓库</a><a class="btn" href="${site.repository}/settings/access" target="_blank" rel="noopener">管理合作者（仅所有者）</a></div><h2>从哪里改内容</h2><ul><li>content/site.json：网站标题、介绍和提示。</li><li>content/patterns.json：纹样标题、地区、来源和许可。</li><li>content/products.json：文创图册与款式介绍。</li><li>app.js、style.css、pages.css：页面布局、交互与样式。</li></ul><a class="btn" href="${site.repository}/edit/main/content/site.json" target="_blank" rel="noopener">编辑首页文字</a><h2>怎样重新发布</h2><p>编辑后点击 Commit changes，提交到 main；如果创建了分支，则由所有者合并 Pull Request 到 main。仓库会自动运行 Publish GitHub Pages。等待 Actions 显示绿色成功，再刷新网站。也可在 Actions → Publish GitHub Pages → Run workflow 手动重新发布。</p><a class="btn" href="${site.repository}/actions" target="_blank" rel="noopener">查看发布进度</a><p>不需要服务器、信用卡或自购域名。公开仓库里的文件所有人都能看，请勿上传密码、客户照片或订单。</p></article>`}
function about(){main.innerHTML=title('功能与隐私说明','这是独立托管的静态文化展示与协作版，不是原后端平台的商业运营替代品。')+`<article class="card docs-text"><h2>无需作者电脑开机</h2><p>所有页面、目录和浏览器运行资源由GitHub Pages提供，不调用原电脑、临时隧道或本地端口。只要仓库与Pages服务保持可用，作者关机不影响网站托管。</p><h2>本版可以做什么</h2><p>${patterns.length}份纹样筛选与出处查询、75件文创图册、照片快速转工艺稿与启发式评估、SVG和针路下载、文创照片搭配、已有眼罩贴图的FaceMesh、3D针路和图像识别教学、图片配对和本机学习记录。</p><h2>本版不运行什么</h2><p>真实注册登录、会员账号、商城下单、支付、订单、定制生产、绣娘接单、上传社区、管理后台、服务器AI大模型推理与模拟链存证均未启用。没有虚构登录、支付、确权或AI成功结果。GitHub Pages不提供这些后端服务；此站也不导向商业交易。</p><h2>照片与设备权限</h2><p>照片和相机帧在浏览器内存处理，不提交服务器；保存按钮仅下载文件。离开试搭或AR页会停止相机。学习日期与游戏最高分存储在本浏览器，可用浏览器设置清除。网站托管方仍会接收正常网页访问请求。</p><h2>绢白馆藏视觉说明</h2><p>首页梨花绣框、工艺特写、丝线与园林图为AI生成的品牌概念视觉，不是馆藏实拍、商品实拍或针法研究证据。${patterns.length}份纹样与原有文创实拍保持原始资料来源；本次UI改造没有接通服务器AIGC、交易或登录服务。</p><h2>素材与许可</h2><p>纹样保留原始出处、作者和许可；展示图已缩小压缩，原始来源链接仍可查看。商品实拍为项目已导入文创资料。学习素材不保证可商用。第三方运行库保留各自许可，内容不因公开仓库自动变为自由授权。</p><h2>稳定地址的边界</h2><p>地址不随作者关机失效；但GitHub服务、账户状态、仓库删除和访问者网络会影响可用性，不能承诺永远在线或所有地区网络均可达。</p></article>`}

async function palettePage(){
 const routeEpoch=epoch;
 const {mountColorAtlas}=await import('./assets/color-atlas-page.js');
 await mountColorAtlas(main,{isCurrent:()=>routeEpoch===epoch});
}
function exhibit(){
 main.innerHTML=title('梨花新绣','循着一朵花的轮廓，重新发现苏绣的细腻。')+`<article class="exhibit-layout"><img src="./assets/ivory/embroidery.webp" alt="梨花苏绣针脚概念图"><div><span class="english">INSPIRATION ARCHIVE · No.001</span><h2>把春天，留在丝线里。</h2><p>花瓣的柔光、花蕊的细密、叶片的层次，是这次“绢白馆藏”的视觉起点。让画面少一些装饰，让一针一线成为主角。</p><p class="small">本页为品牌视觉专题，图像由AI生成，不是实际馆藏作品。真实纹样请查看灵感图录中的逐条出处与许可。</p><div class="row"><a class="btn primary" href="#library/${encodeURIComponent('花')}">浏览花卉纹样 ${icon('arrow')}</a><a class="btn" href="#create">开始译绣 ${icon('arrow')}</a></div></div></article><a class="museum-banner" href="#ar"><div><h2>从第一针开始</h2><p>先读懂丝理，再练习颜色的过渡。</p><span class="text-link">进入针法课堂 ${icon('arrow')}</span></div><img src="./assets/ivory/silk.webp" alt="丝线材质概念图"></a>`;
}
async function searchPage(query=''){
 const routeEpoch=epoch;
 $('#global-search').value=query;
 main.innerHTML=title('寻一份灵感',query?'关于“'+query+'”的绣品、针法与纹样。':'搜索绣品、针法、灵感，从一个词开始。');
 if(!query){main.innerHTML+='<div class="row"><a class="btn" href="#search/'+encodeURIComponent('花')+'">花卉纹样</a><a class="btn" href="#search/'+encodeURIComponent('套针')+'">套针练习</a><a class="btn" href="#search/'+encodeURIComponent('眼罩')+'">苏绣眼罩</a></div>';return}
 const q=query.toLowerCase(),block=(heading,items)=>'<section class="search-section"><h2>'+heading+'</h2>'+items+'</section>';
 const learningTerms=['学习路径','套针学习','滚针学习','今日学一针'],learningQuery=learningTerms.some(term=>q.includes(term));
 if(learningQuery){const targets=q.includes('滚针')?['gun']:q.includes('套针')?['tao']:['tao','gun'];const cards=targets.map(pathId=>`<article class="card learning-search-result"><p class="small">针法学习导览</p><h3>${pathId==='tao'?'套针':'滚针'} · 从真实教学到数字拆针</h3><p>官方课程、知识档案、数字针迹、作品观察与机器刺绣拓展。</p><a class="btn" href="#guide/learn-${pathId}">进入${pathId==='tao'?'套针':'滚针'}学习路径 →</a></article>`).join('');main.innerHTML+=block('今日学一针 · 学习路径',`<div class="grid">${cards}</div>`);}
 await Promise.all([loadCatalog('patterns'),loadCatalog('products')]);if(routeEpoch!==epoch)return;
 const matchedPatterns=patterns.filter(p=>[p.id,p.title,p.originalTitle,p.region,p.description,p.source,p.sourcePlatform,p.museumObjectId,p.museumObjectTitle,p.accession,p.date,p.technique,p.batch,p.searchTerms,JSON.stringify(p.tags||[])].join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured))||(b.sortWeight||0)-(a.sortWeight||0)),matchedProducts=products.filter(p=>(p.title+p.category).toLowerCase().includes(q)),matchedKnowledge=knowledge.filter(k=>(k.title+k.tags+k.body).toLowerCase().includes(q));
 let official=[],craftData,videos=[],digitalTools=[];
 const [suxiuStore,videoStore,toolsStore,labModule]=await Promise.all([import('./assets/suxiu-knowledge-store.js'),import('./assets/stitch-video-store.js'),import('./assets/digital-tools-store.js'),import('./assets/stitch-lab.js')]);
 const {stitchVideoStore,videoCard}=videoStore,{digitalToolStore,digitalToolSearchCard,ensureDigitalToolsStyles}=toolsStore,{ensureStitchStyles}=labModule;
 await Promise.allSettled([(async()=>{craftData=await suxiuStore.loadSuxiuKnowledge();official=await suxiuStore.searchSuxiuKnowledge(query)})(),(async()=>{videos=await stitchVideoStore.search(query)})(),(async()=>{digitalTools=await digitalToolStore.search(query)})()]);
 if(routeEpoch!==epoch)return;
 if(official.length)main.innerHTML+=block('苏绣知识 · '+official.length+'条','<div class="grid search-knowledge">'+official.slice(0,3).map(k=>officialKnowledgeCard(k,craftData,'h3')).join('')+'</div><a class="text-link" href="#guide/'+encodeURIComponent(query)+'">查看全部知识 '+icon('arrow')+'</a>');
 if(matchedPatterns.length)main.innerHTML+=block('灵感图录 · '+matchedPatterns.length+'份','<div class="grid four">'+matchedPatterns.slice(0,4).map(patternCard).join('')+'</div><a class="text-link" href="#library/'+encodeURIComponent(query)+'">查看全部纹样 '+icon('arrow')+'</a>');
 if(matchedProducts.length)main.innerHTML+=block('梨花绣馆 · '+matchedProducts.length+'件','<div class="grid four">'+matchedProducts.slice(0,4).map(productCard).join('')+'</div><a class="text-link" href="#gallery/'+encodeURIComponent(query)+'">查看全部文创 '+icon('arrow')+'</a>');
 if(matchedKnowledge.length)main.innerHTML+=block('针法与知识','<div class="grid search-knowledge">'+matchedKnowledge.slice(0,3).map(k=>practiceKnowledgeCard(k,'h3')).join('')+'</div>');
 const courseResults=videos.filter(row=>row.sourceType==='official-course'),mediaResults=videos.filter(row=>row.sourceType!=='official-course');
 if(courseResults.length){ensureStitchStyles();main.innerHTML+=block('官方课程 · '+courseResults.length+'门','<div class="grid">'+courseResults.map(videoCard).join('')+'</div>');}
 if(mediaResults.length){ensureStitchStyles();main.innerHTML+=block('官方影像与资料 · '+mediaResults.length+'条','<div class="grid two">'+mediaResults.map(videoCard).join('')+'</div>');}
 if(digitalTools.length){ensureStitchStyles();ensureDigitalToolsStyles();main.innerHTML+=block('数字刺绣工具 · '+digitalTools.length+'项','<div class="grid">'+digitalTools.map(digitalToolSearchCard).join('')+'</div>');}
 if(!matchedPatterns.length&&!matchedProducts.length&&!matchedKnowledge.length&&!official.length&&!videos.length&&!digitalTools.length&&!learningQuery)main.innerHTML+='<div class="empty"><p>暂未找到相关内容，试试“花”“套针”或“眼罩”。</p><a class="btn" href="#library">浏览全部纹样</a></div>';
 bindPatterns();
}
async function route(){
 cleanup();epoch++;menu(false);if($('#modal').open)$('#modal').close();try{fetchSignal?.abort()}catch{}const ac=new AbortController();fetchSignal=ac.signal;cleanups.push(()=>{try{ac.abort()}catch{}});
 let [page,id]=location.hash.replace(/^#/,'').split('/');page=page||'home';try{page=decodeURIComponent(page)}catch{}if(id!=null)try{id=decodeURIComponent(id)}catch{}
 if(page==='mall')page='gallery';if(page==='ai')page='create';if(page==='avatar'||page==='encyclopedia')page='guide';
 if(!names[page]&&page!=='product')page='about';
 document.body.dataset.page=page;
 const section=activeSection(page);
 for(const target of ['top-nav','bottom-nav'])$('#'+target).innerHTML=primaryNav.map(([key,name,glyph])=>`<a href="#${key}" ${key===section?'class="active" aria-current="page"':''}>${target==='bottom-nav'?icon(glyph):''}<span>${name}</span></a>`).join('');
 $('#nav').innerHTML=Object.entries(names).filter(([key])=>!['search','exhibit'].includes(key)).map(([key,name])=>`<a href="#${key}" ${key===page?'class="active" aria-current="page"':''}>${icon(routeIcons[key])}<span>${esc(name)}</span></a>`).join('');
 document.title=(page==='home'?'梨花季·译绣 — 绢白馆藏':(names[page]||'文创详情')+' · 梨花季·译绣');
 try{
  const decoded=decodeURIComponent(id||'');
  const routeEpoch=epoch;
  if(['library','game','about'].includes(page)||(page==='create'&&decoded&&decoded!=='story'))await loadCatalog('patterns');
  if(['gallery','product'].includes(page))await loadCatalog('products');
  if(routeEpoch!==epoch)return;
  if(page==='library'&&id!==undefined){libraryState.q=decoded;libraryState.page=1;libraryState.kind='';libraryState.region=''}
  await ({home,story,library,gallery:()=>gallery(decoded),product:()=>product(decoded),create:()=>create(decoded),game,face:()=>face(decoded),ar:()=>ar(decoded),guide:()=>guide(decoded),profile,collaborate,about,palette:palettePage,search:()=>searchPage(decoded),exhibit}[page]||about)();
  window.scrollTo(0,0);main.focus({preventScroll:true});
 }catch(e){main.innerHTML=title('页面暂时未能打开',e.message)+'<a class="btn" href="#home">回到首页</a>'}
}
window.addEventListener('pageshow',e=>{if(e.persisted&&site)route();});
try{await cloudAccount.init();await loadCatalog('site');$('#mode-banner').textContent=site.notice;window.addEventListener('hashchange',route);await route()}catch(e){main.innerHTML=title('内容未能加载',e.message)+'<button id="reload">重新加载</button>';$('#reload').onclick=()=>location.reload()}
