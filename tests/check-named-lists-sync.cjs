const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
for (const script of scripts) {
 if(script.includes('firebase-app.js')) {
  const clean=script.replace(/await import\('https:\/\/[^']+'\)/g,'await Promise.resolve({})');
  new vm.Script(clean);
 } else new vm.Script(script);
}
console.log('All scripts parsed.');
const app=scripts.find(s=>s.includes('const namedListsStorage='));
const named=app.slice(app.indexOf('const namedListsStorage='),app.indexOf("const BK='cz-backup-v1'"));
const journal=app.slice(app.indexOf('const canonical=new Map(base.map'),app.indexOf('initPointReset();',app.indexOf('const canonical=new Map(base.map')));
const moduleCode=scripts.find(s=>s.includes('async function sync(){'));
const syncCode=moduleCode.slice(moduleCode.indexOf('async function sync(){'),moduleCode.indexOf('async function start(){'));
const shared={backup:null,writes:0};
const record=(name,keys,folded=[])=>({name,keys,folded,labels:['Lektion 1'],score:'desc',alphabet:'de',order:'asc',date:'2027-01-02T00:00:00.000Z'});
function device(legacy=[]){
 const store=new Map([['cz-named-wordlists-v1',JSON.stringify(legacy)]]);
 let localPoints={'sample':{points:['green']}};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const world={console, Event:function(type){this.type=type}, window:{addEventListener(){},dispatchEvent(){},czCloudNamedListsChanged(){}},
  testStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)||null},
  base:[{w:'sample',lesson:1,t:'n'}],key:x=>x.w,sourceKeys:x=>[String(x.lesson)],attachSources:x=>x,currentWord:()=>true,sharedFilters:[],
  navigator:{onLine:true},ready:true,ref:{},user:{uid:'same-test-user'},busy:false,resync:false,db:{},statusText:'',
  get:(k,d)=>store.has(k)?JSON.parse(store.get(k)):d,
  api:{serverTimestamp:()=>0,runTransaction:async(_,fn)=>{const copy=shared.backup;let commit=null;const r=await fn({get:async()=>({exists:()=>copy!==null,data:()=>({backup:JSON.stringify(copy)})}),set:(_,doc)=>{commit=JSON.parse(doc.backup)}});if(commit){shared.backup=commit;shared.writes++}return r}},
  schedule(){},offline(){world.statusText='offline'},confirmed(){world.statusText='confirmed'},say(s){world.statusText=s}
 };
 vm.createContext(world);
 vm.runInContext(named+`
  let points={sample:{points:['green']}};
  function snapshot(){return {cards:base,namedLists:getNamedListState(),worths:{},marks:{},splitMarks:points,settings:{lessons:['1']}}}
  function writeBackup(){return true}
  window.czCloudBridge={hook(fn){let before=writeBackup;writeBackup=()=>{const ok=before();if(ok)fn(snapshot());return ok}},apply(b){applyNamedListState(b.namedLists);points=b.splitMarks;writeBackup()}};
 `+journal+`
  const J=window.czJournal,bridge={snapshot,valid:()=>true};
 `+syncCode+`
  globalThis.test={sync,getNamedListState,updateNamedList,applyNamedListState,snapshot,J,savePoints(v){points=v;writeBackup()},getCloudState:()=>snapshot()};
 `,world);
 return {world, ...world.test};
}
const names=d=>d.getNamedListState().filter(x=>x.list).map(x=>x.name).sort().join(',');
(async()=>{
 const A=device([record('Mac alt',['a','b'],['b'])]),B=device([record('iPhone alt',['c'])]);
 await A.sync();await B.sync();await A.sync();assert.equal(names(A),'Mac alt,iPhone alt');assert.equal(names(B),names(A));assert.deepEqual([...A.getNamedListState().find(x=>x.name==='Mac alt').list.folded],['b']);
 A.updateNamedList('Mac neu',record('Mac neu',['a']));B.updateNamedList('iPhone neu',record('iPhone neu',['c','d'],['d']));
 assert.equal(A.J.count(),1);assert.equal(B.J.count(),1);
 await A.sync();await B.sync();await A.sync();assert.equal(names(A),names(B));assert.equal(names(A),'Mac alt,Mac neu,iPhone alt,iPhone neu');assert.equal(A.J.count(),0);assert.equal(B.J.count(),0);
 B.world.navigator.onLine=false;B.updateNamedList('Offline',record('Offline',['a','b'],['a']));await B.sync();assert.equal(B.world.statusText,'offline');assert.equal(B.J.count(),1);
 await A.sync();assert.ok(!names(A).includes('Offline'));B.world.navigator.onLine=true;await B.sync();await A.sync();assert.ok(names(A).includes('Offline'));assert.equal(B.J.count(),0);
 A.updateNamedList('Mac neu',null);await A.sync();await B.sync();assert.equal(names(A),names(B));assert.ok(!names(B).includes('Mac neu'));
 assert.ok(B.getNamedListState().some(e=>e.name==='Mac neu'&&e.list===null));
 // An old trainer can remove the optional cloud field, but an updated client
 // retains both lists and tombstones and repairs the cloud on next sync.
 delete shared.backup.namedLists;await B.sync();assert.ok(shared.backup.namedLists.some(e=>e.name==='Mac neu'&&e.list===null));await A.sync();assert.equal(names(A),names(B));
 B.updateNamedList('Mac alt',record('Mac alt',['a','b'],['a','b']));await B.sync();await A.sync();assert.deepEqual([...A.getNamedListState().find(x=>x.name==='Mac alt').list.folded],['a','b']);
 A.savePoints({sample:{points:['green','red']}});await A.sync();await B.sync();assert.equal(B.snapshot().splitMarks.sample.points.join(','),'green,red');assert.equal(names(A),names(B));
 const before=shared.writes;await A.sync();await B.sync();assert.equal(shared.writes,before);
 A.updateNamedList('__proto__',record('__proto__',['x']));await A.sync();await B.sync();assert.ok(names(B).includes('__proto__'));
 console.log('PASS: migration both devices, new lists both directions, fold state, offline retry, deletion tombstones, repair legacy overwrite, edits, learning points, no redundant cloud writes, safe name.');
})().catch(e=>{console.error(e);process.exit(1)});
