import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildIngredientIndex,ingredientHtml,ingredientDirectoryHtml,writeIngredientPages} from '../scripts/ingredient-pages.mjs';
import {productHtml,safeSource,validDate} from '../scripts/product-pages.mjs';
const row=(i,ingredients,extra={})=>({id:'aaaaaaaa-aaaa-aaaa-aaaa-'+String(i).padStart(12,'0'),__slug:'fixture-'+i,brand:'Fixture',name:'Product '+i,category:'serum',market:'singapore',ingredient_names:ingredients,ingredient_list_type:'full',data_completeness:100,...extra});
const products=[row(1,['Niacinamide','NIACINAMIDE','Glycerin'],{source_url:'https://example.org/formula',verified_at:'2026-09-01'}),row(2,['niacinamide','Glycerin'],{ingredient_list_type:'partial'}),row(3,['Niacinamide','Sodium Hyaluronate']),row(4,['Niacinamide derivative'])];
const index=buildIngredientIndex(products);
const pairs=html=>[...html.matchAll(/data-pair="([^"]+)"/g)].map(m=>m[1]).sort();
const json=html=>JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
test('ingredient topics use exact names, deduplicate products and omit thin topics',()=>{
 assert.deepEqual([...index.keys()],['niacinamide']);
 assert.equal(index.get('niacinamide').products.length,3);
 assert.equal(index.get('niacinamide').products[1].ingredient_list_type,'partial');
 const en=ingredientHtml(index.get('niacinamide'),true),zh=ingredientHtml(index.get('niacinamide'),false);
 assert.deepEqual(pairs(en),pairs(zh));
 assert.match(en,/3 public catalog records/);
 assert.match(en,/Partial ingredient list/);
 assert.doesNotMatch(en,/fixture-4/);
 assert.match(en,/href="\/product\/fixture-1\/"/);
 assert.match(zh,/href="\/zh\/product\/fixture-1\/"/);
 assert.equal(json(en).about.name,'Niacinamide');
 assert.match(ingredientDirectoryHtml(index,true),/href="\/ingredients\/niacinamide\/"/);
});
test('product provenance and schema use factual fields, links and consistent IDs',()=>{
 const en=productHtml(products[0],new Map(),true,index,[products[1]]),zh=productHtml(products[0],new Map(),false,index,[products[1]]);
 assert.deepEqual(pairs(en),pairs(zh));
 assert.match(en,/href="https:\/\/example.org\/formula"/);
 assert.match(en,/Catalog verification date: 2026-09-01/);
 assert.match(en,/href="\/ingredients\/niacinamide\/"/);
 assert.match(zh,/href="\/zh\/ingredients\/niacinamide\/"/);
 assert.match(en,/href="\/product\/fixture-2\/"/);
 assert.equal(json(en)['@id'],json(zh)['@id']);
 assert.equal(json(en).identifier,products[0].id);
 assert.equal(json(en).aggregateRating,undefined);
 assert.equal(json(en).offers,undefined);
 assert.match(productHtml(products[1],new Map(),true),/No public source link is recorded/);
 assert.equal(safeSource('javascript:alert(1)'),null);
 assert.equal(safeSource('https://user:pass@example.org'),null);
 assert.equal(validDate('2026-02-31'),null);
 assert.equal(validDate('2026-09-01T00:00:00Z'),'2026-09-01');
});
test('both language ingredient directories and pages are generated on disk',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'peacedskin-geo-'));
 try{
  const routes=await writeIngredientPages(dir,index);
  assert.equal(routes.length,4);
  for(const route of routes){
   const html=await fs.readFile(path.join(dir,route,'index.html'),'utf8');
   assert.match(html,/rel="canonical"/);
   assert.match(html,/hreflang="en"/);
   assert.match(html,/hreflang="zh-Hans"/);
  }
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('AI identity pages, schema, navigation and llms manifest are consistent', async()=>{
 const sitemap=await fs.readFile('dist/sitemap.xml','utf8');
 const homepage=await fs.readFile('dist/index.html','utf8');
 const llms=await fs.readFile('dist/llms.txt','utf8');
 const read=route=>fs.readFile(path.join('dist',route,'index.html'),'utf8');
 const schemaAll=html=>[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
 const org=schemaAll(homepage).find(x=>x['@type']==='Organization');
 assert.equal(org['@id'],'https://peacedskin.com/#organization');
 assert.equal(org.name,'Peaced Skin');
 assert.equal(org.alternateName,'Peacedskin');
 assert.equal(org.url,'https://peacedskin.com/');
 const website=schemaAll(homepage).find(x=>x['@type']==='WebSite');
 assert.equal(website.publisher['@id'],org['@id']);
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#x27;');
 for(const route of ['/ai-info/','/zh/ai-info/']){
   const html=await read(route);
   assert.ok(html.includes(`rel="canonical" href="https://peacedskin.com${route}"`));
   assert.match(html,/rel="alternate" hreflang="en" href="https:\/\/peacedskin\.com\/ai-info\//);
   assert.match(html,/rel="alternate" hreflang="zh-Hans" href="https:\/\/peacedskin\.com\/zh\/ai-info\//);
   assert.match(html,/getpeakskin\.com/);
   assert.ok(html.includes('peacedskin.com'));
   assert.ok(!html.includes('noindex'));
   assert.equal((html.match(/<h1\b/g)||[]).length,1);
   const schemas=schemaAll(html);assert.deepEqual(schemas.find(x=>x['@type']==='Organization'),org);
   const faq=schemas.find(x=>x['@type']==='FAQPage');
   assert.equal(faq.mainEntity.length,7);
   assert.equal(faq.publisher['@id'],org['@id']);
   for(const entry of faq.mainEntity){
     assert.ok(html.includes('<h3>'+escape(entry.name)+'</h3>'));
     assert.ok(html.includes('<p>'+escape(entry.acceptedAnswer.text)+'</p>'));
   }
   assert.ok(sitemap.includes(`<loc>https://peacedskin.com${route}</loc>`));
   assert.ok(homepage.includes(`href="${route}"`));
   assert.ok(llms.includes('https://peacedskin.com'+route));
   for(const [,href] of html.matchAll(/href="(\/[^"]*)"/g)){
     const url=new URL(href,'https://peacedskin.com');
     if(url.search)continue;
     await fs.access(path.join('dist',url.pathname,url.pathname.endsWith('/')?'index.html':''));
   }
 }
 for(const slug of ['luxury-skincare-pairing-across-brands','singapore-humid-climate-am-pm-routine','sensitive-skin-routine-reset','compare-skincare-ingredient-lists-region-versions']){
   for(const prefix of ['/blog/','/en/blog/']){
    const route=prefix+slug+'/';const html=await read(route);
    assert.ok(sitemap.includes(`<loc>https://peacedskin.com${route}</loc>`));
    assert.ok(html.includes('href="'+(prefix==='/blog/'?'/zh/ai-info/':'/ai-info/')+'"'));
    assert.equal(schemaAll(html)[0].publisher['@id'],org['@id']);
   }
   assert.ok(llms.includes('https://peacedskin.com/en/blog/'+slug+'/'));
 }
});
