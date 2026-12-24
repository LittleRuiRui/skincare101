import fs from 'node:fs/promises';
import path from 'node:path';
import {origin,esc,locale,productRoute,directoryRoute,blogRoute} from './static-languages.mjs';

// Deliberately small, stable editorial seed; no inferred concentrations or clinical claims.
const seed=[
 ['glycerin','Glycerin','甘油'],['niacinamide','Niacinamide','烟酰胺'],
 ['panthenol','Panthenol','泛醇'],['sodium-hyaluronate','Sodium Hyaluronate','透明质酸钠'],
 ['hyaluronic-acid','Hyaluronic Acid','透明质酸'],['squalane','Squalane','角鲨烷'],
 ['ceramide-np','Ceramide NP','神经酰胺 NP'],['dimethicone','Dimethicone','聚二甲基硅氧烷'],
 ['ascorbic-acid','Ascorbic Acid','抗坏血酸'],['retinol','Retinol','视黄醇'],
 ['salicylic-acid','Salicylic Acid','水杨酸'],['tocopherol','Tocopherol','生育酚']
];
const key=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ');
export const ingredientRoute=(slug='',en=false)=>`${en?'':'/zh'}/ingredients/${slug?slug+'/':''}`;
export function buildIngredientIndex(products){
 const index=new Map(seed.map(([slug,name,zh])=>[key(name),{slug,name,zh,products:[]}]));
 for(const p of products){
  const names=new Set((p.ingredient_names||[]).filter(x=>typeof x==='string').map(key));
  for(const name of names) if(index.has(name)) index.get(name).products.push(p);
 }
 // Only publish an ingredient if there is useful catalog coverage.
 return new Map([...index].filter(([,v])=>v.products.length>=3));
}
export function ingredientFor(name,index){return index?.get(key(name));}
function page(en,slug,title,desc,render,schema){
 const route=ingredientRoute(slug,en),l=locale(en,ingredientRoute(slug,false),ingredientRoute(slug,true));
 const body=render(l);
 return `<!doctype html><html lang="${en?'en':'zh-CN'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Peacedskin</title><meta name="description" content="${esc(desc)}">${l.head}<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'CollectionPage',name:title,description:desc,url:origin+route,inLanguage:en?'en':'zh-CN',...schema}).replaceAll('<','\\u003c')}</script><style>body{margin:0;background:#fbf6ea;color:#263027;font:17px/1.8 system-ui,sans-serif}main{max-width:850px;margin:auto;padding:28px 22px 80px}a{color:#2f5a40}h1{font-size:clamp(28px,5vw,44px)}li{margin:10px 0;overflow-wrap:anywhere}section{border-top:1px solid #d9d0bc;padding:20px 0}</style></head><body><main><nav><a href="/">Peacedskin</a> · <a href="${directoryRoute(en)}">${l.pick('产品目录','Product directory')}</a> · <a href="${ingredientRoute('',en)}">${l.pick('成分目录','Ingredient directory')}</a></nav>${l.controls}${body}</main><footer style="max-width:850px;margin:auto;border-top:1px solid #d9d0bc;padding:20px 22px 28px;text-align:center;font-size:13px;line-height:1.6;color:#615e54">${l.text('Peaced Skin 由 VERNAL HOUSE PTE. LTD. 运营。','Peaced Skin is operated by VERNAL HOUSE PTE. LTD.','p')}</footer></body></html>`;
}
export function ingredientHtml(entry,en){
 const {slug,name,zh,products}=entry;
 const full=products.filter(p=>p.ingredient_list_type==='full').length;
 const title=en?`${name}: products with this ingredient`:`${zh}（${name}）：含该成分的产品`;
 return page(en,slug,title,en?`Browse ${products.length} catalog products listing ${name}, with market and ingredient-list status.`:`查询收录了 ${name} 的 ${products.length} 款产品及市场版本、成分表状态。`,l=>{
  const t=l.text;
  return `${t(`${zh}（${name}）`,name,'h1')}${t(`当前公开目录中有 ${products.length} 款产品明确列出该 INCI 名称；其中 ${full} 款标记为完整成分表。`,`${products.length} public catalog records explicitly list this INCI name; ${full} are labelled full ingredient lists.`,'p')}<section>${t('如何理解这一结果','How to use this result','h2')}${t('这里按成分名称精确匹配，不自动合并衍生物、盐类或相似名称。未列出不代表不含有，尤其是部分配方；出现某个成分也不能证明浓度、功效或个人耐受。','This is an exact ingredient-name match, not an automatic grouping of derivatives, salts or similar names. Absence is not proof that an ingredient is absent, especially in partial lists. Presence does not establish concentration, efficacy or individual tolerance.','p')}<a href="${blogRoute('ingredient-list-how-to-read',en)}">${t('成分表能告诉我们什么？','What can ingredient lists tell us?')}</a></section><section>${t('含该成分的已收录产品（非排名）','Catalog matches (not a ranking)','h2')}<ul>${products.map(p=>`<li><a href="${productRoute(p.__slug,en)}">${t(p.brand+' '+(p.product_local_name||p.name),p.brand+' '+p.name)}</a> · ${t(p.market||'市场未记录',p.market||'Market not recorded')} · ${t(p.ingredient_list_type==='full'?'完整成分表':p.ingredient_list_type==='partial'?'部分成分表':'成分表类型未确认',p.ingredient_list_type==='full'?'Full ingredient list':p.ingredient_list_type==='partial'?'Partial ingredient list':'List type unconfirmed')}</li>`).join('')}</ul></section>`;
 },{about:{'@type':'DefinedTerm',name,alternateName:zh}});
}
export function ingredientDirectoryHtml(index,en){
 const title=en?'Skincare ingredient index':'护肤成分索引';
 return page(en,'',title,en?'Browse exact ingredient matches in the approved Peacedskin catalog.':'按 INCI 名称浏览已审核产品目录中的成分匹配。',l=>`${l.text('护肤成分索引','Skincare ingredient index','h1')}${l.text('仅显示具有至少三款收录产品的精选成分。不是功效或安全性排名。','Selected ingredients with at least three catalog matches. Not an efficacy or safety ranking.','p')}<ul>${[...index.values()].map(e=>`<li><a href="${ingredientRoute(e.slug,en)}">${l.text(e.zh+'（'+e.name+'）',e.name)}</a> · ${l.text(e.products.length+' 款产品',e.products.length+' products')}</li>`).join('')}</ul>`);
}
export async function writeIngredientPages(out,index){
 const routes=[];
 for(const en of [false,true]){
  for(const [route,html] of [[ingredientRoute('',en),ingredientDirectoryHtml(index,en)],...[...index.values()].map(e=>[ingredientRoute(e.slug,en),ingredientHtml(e,en)])]){
   const dir=path.join(out,route);await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'index.html'),html,'utf8');routes.push(route);
  }
 }
 return routes;
}
