/**
 * Variant 1: the first example for a declinable headword should use its
 * visible basic form (same-looking other cases are permitted). Other
 * nominative singular genders may be necessary for a natural collocation.
 * The check concerns the trained headword; surrounding syntax, fixed
 * phrases, numerals with counted nouns and later additional examples can
 * retain grammatically necessary forms. Run from repository root.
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
const declinable=new Set(['ma','mi','f','n','adj','pron','num']);
const exceptions=new Map([
 // The learned collocation is "gulášová polévka": adjective and noun
 // are both feminine nominative singular; no artificial masculine pairing.
 ['gulášový','gulášová']
]);
const issue=[];
for(const x of cards.filter(c=>declinable.has(c.t))){
 const first=api.visibleExamples(x)[0];
 const words=normalize(first?.cz);
 const expected=normalize(x.w)[0];
 const exception=exceptions.get(x.w);
 if(!words.includes(expected)&&!(exception&&words.includes(exception)))issue.push(`${x.w}: ${first?.cz}`);
 if(x.w==='gulášový'&&!/^Gulášová polévka je /.test(first?.cz))issue.push('gulášový: use nominative feminine singular with polévka');
}
assert(!issue.length,issue.join('\n'));
console.log(`OK: ${cards.length} Karten, ${cards.filter(c=>declinable.has(c.t)).length} deklinierbare Grundwörter; alle Hauptbeispiele in Grundform, formgleicher Variante oder geprüftem Nominativ-Ausnahmefall.`);
