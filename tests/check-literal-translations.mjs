import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('const base=')+'const base='.length;
const cards=JSON.parse(html.slice(start,html.indexOf('];',start)+1));
const map=new Map(cards.map(x=>[JSON.stringify([x.lesson,x.w,x.t]),x]));
const expected=JSON.parse(fs.readFileSync('tests/approved-literal-translations.json'));
const pendingPath='tests/pending-woertliche-audio.json';
const pending=fs.existsSync(pendingPath)?JSON.parse(fs.readFileSync(pendingPath)):[],
      manifest=JSON.parse(fs.readFileSync('audio-offline.json')).files;
const paths=new Set([...manifest,...pending].map(x=>x.path));
const api=vm.runInNewContext(html.slice(html.indexOf('const sentencePairs='),html.indexOf('const $=id=>'))+'\n({sentenceVariants,visibleExamples})');
assert.equal(expected.length,146);
assert.equal(new Set(expected.map(x=>JSON.stringify(x.key))).size,119);
for(const r of expected){
 const x=map.get(JSON.stringify(r.key));assert(x,JSON.stringify(r.key));
 const target=r.field.startsWith('examples2.')?x.examples2[+r.field.split('.')[1]]:x;
 const field=r.field==='d'?'d':'de';
 assert.equal(target[field],r.new,x.w);
 assert.equal(target[field+'Alt'],r.old,x.w);
 assert(paths.has('audio-de-viktor/'+crypto.createHash('sha256').update(r.new.trim()).digest('hex')+'.m4a'),r.new);
 if(field==='de'){
  for(const v of api.sentenceVariants(x).filter(e=>e.de===r.new)){
   assert.equal(v.deAlt,r.old,x.w);
  }
 }
}
console.log('OK: 146 approved German translations on 119 cards; old translations preserved. Required new audio '+(pending.length?'listed for recording ('+pending.length+')':'in manifest')+'.');
