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
