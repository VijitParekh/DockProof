const test=require('node:test'), assert=require('node:assert/strict');
const D=require('../src/engine');
test('free time and rounding boundaries',()=>{
  const r={free:60,unit:30,delay:true,rate:60};
  assert.deepEqual([70,71,100,101].map(dwell=>D.fee(r,{dwell,early:10})),[0,3000,3000,6000]);
});
test('distinct response vectors',()=>{
  assert.equal(new Set(D.rules.map((_,i)=>D.answers.map(row=>row[i]).join())).size,240);
});
test('reject malformed batches',()=>{
  for(const row of ['a,1,2,1','a,1,0,0','a,1,0,1\na,1,0,2','<a>,1,0,1'])
    assert.throws(()=>D.parse('id,dwell,early,count\n'+row));
});
test('stop on batch agreement even when policy is unknown',()=>{
  const m=D.model([{dwell:12,early:0,count:1}]);
  assert.equal(m.plan(m.initial).q,null);
});
test('contradiction refuses to report ranges',()=>{
  const m=D.model([]), s=m.step(m.initial,0,-1);
  assert.equal(s.length,240);
  assert.throws(()=>m.ranges(m.step(s,1,-1)));
});
test('recover all policies with a flipped response in each possible slot',()=>{
  const m=D.model(D.probes.map(p=>({...p,count:1})));
  D.rules.forEach((_,i)=>{
    for(let flip=-1;flip<12;flip++){
      let s=m.initial;
      for(let t=0;t<12&&m.width(s);t++){
        const q=m.plan(s,s.length>40?1:3).q, v=D.answers[q][i];
        s=m.step(s,q,t===flip?D.options[q].find(x=>x!==v):v);
      }
      assert.deepEqual(s.map(x=>x[0]),[i]);
    }
  });
});
test('history filters before review and never consumes the error allowance',()=>{
  const past=D.invoices('id,dwell,early,fee\r\nA,105,0,60.00');
  const m=D.model([],past);
  assert.equal(m.initial.length,14);
  assert(m.initial.every(([i,b])=>b===1&&D.fee(D.rules[i],past[0])===6000));
  const bad=D.model([],past.concat({id:'B',dwell:105,early:0,fee:5000}));
  assert.equal(bad.conflict,'B');
  assert.equal(bad.initial.length,0);
});
test('exact cents and invalid histories',()=>{
  const csv='id,dwell,early,fee\n';
  assert.equal(D.invoices(csv+'A,60,0,11.25')[0].fee,1125);
  assert.equal(D.fee({free:45,delay:false,unit:15,rate:45},{dwell:60,early:0}),1125);
  for(const line of ['','A,60,0,','A,60,0,1.005','A,60,61,50','A,0,0,0\nA,0,0,0'])
    assert.throws(()=>D.invoices(csv+line));
});
test('historical evidence alone can close the batch',()=>{
  const past=D.invoices('id,dwell,early,fee\nA,105,0,60');
  const m=D.model([{dwell:105,early:0,count:3}],past);
  assert.deepEqual(m.ranges(m.initial),[[18000,18000]]);
  assert.equal(m.plan(m.initial).q,null);
});
