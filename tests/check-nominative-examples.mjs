/**
 * Variant 1 applies only to Lesson 1 and cards with a dated class source,
 * including cards with such a secondary origin. The first example for a
 * declinable headword should use its basic visible form. Other cases with
 * identical spelling and explicit plural/grammatical exceptions are allowed.
 * Pure Lesson 2/3 examples are outside this check.
 */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('const base=')+'const base='.length;
const end=html.indexOf('];',start)+1;
const cards=JSON.parse(html.slice(start,end));
const api=vm.runInNewContext(html.slice(html.indexOf('const sentencePairs='),html.indexOf('const $=id=>'))+'\n({visibleExamples})');
const normalize=s=>String(s??'').toLocaleLowerCase('cs').replace(/\[e\]/g,'e').replace(/\*/g,'').match(/[\p{L}]+(?:-[\p{L}]+)*/gu)||[];
const early=x=>[x.lesson,...(x.origins||[]).map(o=>o.lesson)].some(l=>l===1||/^\d{2}[A-Z]{3}\d{2}$/.test(String(l)));
const declinable=new Set(['ma','mi','f','n','adj','pron','num']);
const relevant=cards.filter(x=>early(x)&&declinable.has(x.t));
const issue=[];
for(const x of relevant){
 const first=api.visibleExamples(x)[0];
 const words=normalize(first?.cz);
 if(!words.includes(normalize(x.w)[0]))issue.push(`${x.w}: ${first?.cz}`);
}
assert(!issue.length,issue.join('\n'));
console.log(`OK: ${cards.filter(early).length} frühe Karten, ${relevant.length} deklinierbare Grundwörter; alle Hauptbeispiele in Grundform oder formgleicher Variante.`);
