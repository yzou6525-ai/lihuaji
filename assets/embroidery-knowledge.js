// Evidence-first knowledge layer. Local mode is retrieval and extractive summary, NOT an LLM.
import {loadSuxiuKnowledge} from './suxiu-knowledge-store.js';
const normalized=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('zh-CN').replace(/[\s，。？！、“”《》：；,.!?()（）]+/g,'');
const stop=/^(什么|怎么|如何|为什么|有没有|是谁|区别|介绍|告诉我|请问|了解|一下|那些|这些|这个|一下吧)$/;
export const TOPICS=[
 {id:'all',label:'全部刺绣'}, {id:'suxiu',label:'苏绣专藏'}, {id:'four',label:'四大名绣'},
 {id:'china',label:'中国其他刺绣'},{id:'world',label:'世界刺绣'}, {id:'history',label:'历史与发展'},
 {id:'craft',label:'工艺与针法'},{id:'museum',label:'馆藏与名作'},
 {id:'heritage',label:'非遗与传承'}, {id:'modern',label:'数字与现代'}
];
const topicForOfficial=k=>{
 if(['history'].includes(k.category))return 'history';
 if(['stitch','tool','material','process','craft-system','terminology'].includes(k.category))return 'craft';
 if(['institution','branch','inheritor','standard'].includes(k.category))return 'heritage';
 return 'suxiu';
};
export function makeIndex(official,world){
 const out=official.map(k=>({
  id:k.id,title:k.title,section:topicForOfficial(k),
  lineage:'suxiu',summary:k.summary,region:'苏绣体系',period:'',
  keywords:[...(k.aliases||[]),...(k.keywords||[])],
  facts:(k.facts||[]).map(f=>f.text),
  citations:[...new Set(k.sourceIds||[])],
  official:k,verified:true,
 }));
 const expanded=world.map(k=>({
  id:k.id,title:k.title,section:k.section,lineage:k.section==='suxiu'?'suxiu':k.section,
  summary:k.summary,region:k.region,period:k.period,
  keywords:k.keywords||[],facts:(k.facts||[]).map(f=>f.text),
  citations:[k.source?.url],source:k.source,verified:k.verified===true,
 }));
 const ids=new Set();const result=[];
 for(const row of [...out,...expanded]){
  if(ids.has(row.id)||!row.verified)continue;
  ids.add(row.id);result.push(row);
 }
 return result;
}
function phrases(query){
 const q=normalized(query);const keys=new Set();
 for(const token of q.split(/与|和|或|跟|以及|的|有哪些|区别|比较|有什么|是|为什么|怎么样|如何|请|怎么|一下|介绍|简单|详细/).filter(x=>x.length>=2&&!stop.test(x)))keys.add(token);
 for(let i=0;i<q.length-1;i++)keys.add(q.slice(i,i+2));
 return [...keys].filter(x=>x.length>=2&&!stop.test(x)).slice(0,40);
}
export function rankKnowledge(records,query,{section='all',limit=60}={}){
 const filtered=records.filter(row=>section==='all'||row.section===section||(section==='suxiu'&&row.lineage==='suxiu'));
 const q=normalized(query);if(!q)return filtered.slice(0,limit);
 const tokens=phrases(q);
 return filtered.map(row=>{
  const title=normalized(row.title),aliases=(row.keywords||[]).map(normalized);
  const body=normalized([row.summary,...row.facts,row.region,row.period].join(' '));
  const score=title===q?400:(
    (title.includes(q)?140:0)+aliases.reduce((n,a)=>n+(a&&q.includes(a)?25:0),0)
    +tokens.reduce((n,t)=>n+(title.includes(t)?Math.min(12+t.length*6,44):0)
                       +(aliases.some(a=>a.includes(t))?Math.min(10+t.length*3,20):0)
                       +(body.includes(t)?Math.min(2+t.length*2,10):0),0));
  return {...row,score};
 }).filter(x=>x.score>=8).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'zh-CN')).slice(0,limit);
}
export async function loadEmbroideryArchive(fetcher=(...args)=>fetch(...args)){
 const [original,wide]=await Promise.all([
  loadSuxiuKnowledge(),
  fetcher(new URL('../content/embroidery-world.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('跨文化刺绣资料暂时不可用');return r.json()})
 ]);
 if(!Array.isArray(wide.records))throw Error('跨文化刺绣数据格式不正确');
 const allowed=new Set(original.sources.map(s=>s.id));
 const archive=makeIndex(original.knowledge,wide.records.filter(k=>
    /^world-[a-z0-9-]+$/.test(k.id)&&/^https:\/\//.test(k.source?.url||'')&&k.facts?.every(f=>f.sourceUrl===k.source.url)
 ));
 const sources=new Map(original.sources.filter(s=>allowed.has(s.id)).map(s=>[s.id,{url:s.url,title:s.title,organization:s.organization}]));
 for(const item of wide.records)sources.set(item.source?.url,{url:item.source?.url,title:item.title,organization:item.source?.title||'馆藏与非遗权威资料'});
 return {records:archive,sources,original,wide};
}
function citeRows(rows,sources){
 const unique=new Map();
 for(const row of rows)for(const id of row.citations||[]){
  const src=sources.get(id);
  if(src?.url?.startsWith('https://'))unique.set(src.url,{url:src.url,title:src.title,organization:src.organization,recordId:row.id});
 }
 return [...unique.values()].slice(0,5);
}
export function evidenceReply(query,archive,history=[]){
 const q=String(query||'').trim();
 if(!/[\u3400-\u9FFF]/u.test(q)&&!/Zmijanje|embroidery|Palestine|UNESCO/i.test(q))return {mode:'evidence',answer:'当前问题没有匹配到可信的刺绣知识资料，请用中文绣种、针法或时代再试；我不会编造来源。',citations:[],records:[]};
 const comparison=q.includes('苏绣')&&['湘绣','粤绣','蜀绣'].some(x=>q.includes(x));
 const pool=rankKnowledge(archive.records,q,{limit:16});
 const wanted=comparison?['苏绣',...['湘绣','粤绣','蜀绣'].filter(x=>q.includes(x))]:[];
 const picked=comparison?wanted.map(title=>archive.records.find(r=>r.title===title)||archive.records.find(r=>r.title.startsWith(title+'：')||r.title.startsWith(title+':'))).filter(Boolean):pool.slice(0,3);
 if(picked.length===0)return {mode:'evidence',answer:'目前已经核验的资料里没有足够依据直接回答这个问题。我不能用猜测替代文献。可以尝试提供具体绣种、时代、针法或馆藏名称。',citations:[],records:[]};
 const lines=picked.map((r,i)=>['（'+(i+1)+'）'+r.title+'：'+r.summary,...r.facts.slice(0,2)].join(' '));
 const prefix='以下是已核验公开资料的检索归纳（不是大语言模型生成），便于你打开原始来源：';
 return {mode:'evidence',answer:prefix+'\n\n'+lines.join('\n\n')+'\n\n如果需要文献推理式的多轮 AI 回答，须由网站所有者启用安全模型后端；目前不会伪装成已连接大模型。',citations:citeRows(picked,archive.sources),records:picked.map(r=>r.id)};
}
