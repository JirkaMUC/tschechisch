/**
 * Regression check for the trainer's baked-in word stock. Run from repository
 * root: node tests/check-early-vocab.mjs
 *
 * Lesson 1 and every dated teaching source (including secondary origins) form
 * the admissible vocabulary. Inflections, negations and register variants of
 * these lexemes are allowed; examples themselves do NOT expand the vocabulary.
 * New unmatched forms require a reviewed lemma mapping or a new dated source.
 */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf('const base=') + 'const base='.length;
const end = html.indexOf('];', start) + 1;
assert(start >= 'const base='.length && end > start);
const cards = JSON.parse(html.slice(start, end));
const src = html.slice(html.indexOf('const sentencePairs='), html.indexOf('const $=id=>'));
const api = vm.runInNewContext(src + '\n({sentenceVariants,visibleExamples,preferredGroundWord,groundAlternatives})');
const dates = x => [x.lesson, ...(x.origins || []).map(o => o.lesson)];
const early = x => dates(x).some(l => l === 1 || /^\d{2}[A-Z]{3}\d{2}$/.test(String(l)));
const earlyCards = cards.filter(early);
const tokens = s => String(s ?? '').toLocaleLowerCase('cs').replace(/\[e\]/g, 'e').match(/[\p{L}]+(?:-[\p{L}]+)*/gu) || [];
const allowed = new Set(earlyCards.flatMap(x =>
  [x.w, ...(x.v || []).slice(1, 5), ...(x.declForms || []), ...(x.wordVariants || []), ...(x.searchForms || [])].flatMap(tokens)
));

// Reviewed inflections/case forms and spoken variants that are not literally
// in the headword, supplied conjugation columns or supplied declension table.
const forms = {
  'Amerika':'ameriky', 'banka':'bance', 'Bavorsko':'bavorsku', 'Bulharsko':'bulharska',
  'centrum':'centru', 'cena':'cenu', 'Čech':'čecha', 'český':'česká české',
  'česat':'češi', 'Češka':'češkou', 'čeština':'češtině češtinu češtiny',
  'číslo':'čísel čísla', 'čistý':'čisté', 'číšník':'číšníkem', 'člověk':'člověka',
  'číst':'čte', 'děkovat':'děkují děkujou', 'dělat':'dělá', 'dobrý':'dobrá',
  'doktor':'doktora doktorem', 'doktorka':'doktorce', 'drahý':'drahé',
  'film':'filmu', 'forma':'formu', 'fotografie':'fotografii', 'hasič':'hasiče',
  'hasička':'hasičkou', 'herečka':'herečku', 'hotel':'hotelu', 'hotový':'hotové',
  'informace':'informaci', 'inženýrka':'inženýrkou', 'jaký':'jaká jaké',
  'jeden':'jednoho', 'jiný':'jinou', 'kamarád':'kamaráda kamaráde kamarádem',
  'kamarádka':'kamarádce kamarádkou kamarádku',
  'komunikovat':'komunikuje komunikuji komunikují komunikujou',
  'končit':'končí', 'konference':'konferenci',
  'kontrolovat':'kontroluji kontrolují kontrolujou', 'krok':'krokem',
  'lekce':'lekci lekcí', 'mít':'máme', 'já':'mi', 'mluvit':'mluví mluvíte',
  'moci':'můžeme můžete mohu nemohu', 'Němka':'němkou', 'být':'není seš',
  'pracovat':'nepracujeme pracuje pracuji pracují pracujou nepracuji',
  'vědět':'nevím', 'noc':'noci', 'nový':'nová nové',
  'obrázek':'obrázkem obrázku obrázků', 'odpovídat':'odpovídá',
  'organizovat':'organizuje organizujeme organizuji organizují organizujou',
  'otázka':'otázek otázky', 'pamatovat':'pamatuji pamatují pamatujou',
  'pan':'panem', 'psát':'píše píši', 'plánovat':'plánuji plánují plánujou',
  'počítat':'počítá', 'podobný':'podobnou', 'policista':'policistou',
  'politik':'politika', 'Polsko':'polska', 'pomáhat':'pomáhá',
  'Praha':'prahy', 'prodavač':'prodavače',
  'představovat':'představuji představují představujou', 'pes':'psa',
  'ptát':'ptá', 'rád':'ráda', 'reagovat':'reaguje reaguji reagují reagujou',
  'redaktor':'redaktora', 'republika':'republice', 'restaurace':'restauraci',
  'rozumět':'rozumějí rozumí', 'seznamovat':'seznamujeme seznamuji seznamují seznamujou',
  'slavný':'slavná slavného', 'slečna':'slečno', 'slovo':'slov', 'spojit':'spojíte',
  'stát':'stojí', 'studentka':'studentek', 'student':'studentů',
  'studovat':'studuje studujeme studujete studuji studují studujou',
  'supermarket':'supermarketu', 'škola':'škole', 'štědrý':'štědrá',
  'ten':'ta toho tu', 'telefon':'telefonů telefony',
  'telefonovat':'telefonuje telefonuji telefonují telefonujou',
  'text':'textu', 'ty':'ti', 'tykat':'tykáme', 'typický':'typická',
  'ujít':'ujde', 'univerzita':'univerzitě', 'vařit':'vaří', 'vy':'vás',
  'veselý':'veselá', 'voda':'vodu', 'vykat':'vykáme',
  'zajímavý':'zajímavá', 'zavolat':'zavolejte', 'zdobit':'zdobíme',
  'znamenat':'znamená', 'zpěvák':'zpěváka', 'nakupovat':'nakupuji',
  'opakovat':'opakuji', 'procvičovat':'procvičuji'
};
for (const [lemma, inflected] of Object.entries(forms)) {
  if (tokens(lemma).every(w => allowed.has(w))) for (const w of tokens(inflected)) allowed.add(w);
}

const issues = [];
let count = 0, visible = 0;
for (const x of earlyCards) {
  const variants = api.sentenceVariants(x);
  count += variants.length;
  visible += api.visibleExamples(x).length;
  for (const text of [x.cz, ...(x.examples2 || []).map(e => e.cz), ...variants.map(e => e.cz), x.supplement?.cz]) {
    const bad = tokens(text).filter(w => !allowed.has(w));
    if (bad.length) issues.push(`${x.w} [${x.lesson}]: ${text} → ${[...new Set(bad)].join(', ')}`);
  }
}

// Mathematical consistency: the result governs the usual verb form.
const numbers = ['nula','jedna','dvě','tři','čtyři','pět','šest','sedm','osm','devět','deset'];
for (const x of cards) for (const text of [x.w, ...api.sentenceVariants(x).map(e => e.cz)]) {
  const match = /\bplus\b.*\b(je|jsou)\s+([\p{L}]+)[.!?]?$/u.exec(text);
  if (!match) continue;
  const n = numbers.indexOf(match[2]);
  if (n >= 0 && match[1] !== (n >= 2 && n <= 4 ? 'jsou' : 'je'))
    issues.push(`Rechenregel: ${text}`);
}

// Preferred expression forms must align in the ground word and first example.
for (const x of cards.filter(x => x.preferredWord)) {
  assert.equal(api.preferredGroundWord(x), api.visibleExamples(x)[0].cz, x.w);
  assert(api.groundAlternatives(x).includes(x.w), x.w);
}
const manifest = new Set(JSON.parse(fs.readFileSync('audio-offline.json','utf8')).files.map(f=>f.path));
const audioStart = html.indexOf('const premiumAudioFiles=') + 'const premiumAudioFiles='.length;
const audioEnd = html.indexOf('};', audioStart) + 1;
const premium = JSON.parse(html.slice(audioStart,audioEnd));
for (const x of cards.filter(x => x.preferredWord)) {
  const t = api.preferredGroundWord(x);
  assert(manifest.has('audio/' + (premium[t] || crypto.createHash('sha256').update(t).digest('hex')) + '.m4a'), 'Audio fehlt: ' + t);
}
assert(!issues.length, issues.join('\n'));
console.log(`OK: ${cards.length} Karten; ${earlyCards.length} frühe Karten; ${count} Satzvarianten (${visible} sichtbar). Keine nicht freigegebenen Wörter.`);
