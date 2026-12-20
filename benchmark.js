'use strict';
const D=require('./src/engine'), fs=require('node:fs'), assert=require('node:assert/strict');
const batch=D.parse(fs.readFileSync(process.argv[2] || 'examples/batch.csv','utf8'));
const m=D.model(batch,D.invoices(fs.readFileSync(process.argv[3]||'examples/invoices.csv','utf8')));
assert(m.initial.length && m.initial.length<=40,'Benchmark requires 1–40 post-filter tariffs');
function greedy(s) {
  let best=Infinity,q;
  D.answers.forEach((row,j)=>{
    const counts={};
    for(const [i] of s) counts[row[i]]=(counts[row[i]]||0)+1;
    const score=Object.values(counts).reduce((a,x)=>a+x*x,0);
    if(score<best) { best=score; q=j; }
  });
  return q;
}
function evaluate(select) {
  let worst=0,total=0,paths=0,clean=0;
  function visit(s,i,left,slip) {
    assert(s.some(([j])=>i===j));
    const w=m.width(s);
    if(!left||!w) {
      worst=Math.max(worst,w); paths++;
      if(!slip){total+=w;clean++;}
      return;
    }
    const q=select(s,left), correct=D.answers[q][i];
    for(const v of slip?[correct]:[...new Set(s.map(([j])=>D.answers[q][j])),-1])
      visit(m.step(s,q,v),i,left-1,slip||v!==correct);
  }
  m.initial.forEach(([i])=>visit(m.initial,i,3,false));
  assert.equal(clean,m.initial.length);
  return {paths,worst:worst/100,meanClean:total/clean/100};
}
const adaptive=evaluate((s,d)=>m.plan(s,d).q);
assert.equal(adaptive.worst,m.plan(m.initial).worst/100);
console.log(JSON.stringify({policies:m.initial.length,initial:m.width(m.initial)/100,adaptive,greedy:evaluate(greedy)},null,2));
