'use strict';
const Dock = (() => {
  const grammar = {
    free:[45,60,90,120], unit:[15,30,60], delay:[false,true],
    rate:Array.from({length:10},(_,i)=>40+5*i)
  };
  function generate(g) {
    const rules = [];
  for(const free of g.free)
    for(const unit of g.unit)
      for(const delay of g.delay)
        for(const rate of g.rate) rules.push({free,unit,delay,rate});
    return rules;
  }
  const rules=generate(grammar);
  const demoId=rules.findIndex(r=>r.free===60&&r.unit===30&&r.delay&&r.rate===60);
  // All allowed block prices are exact integer cents.
  function fee(r,s) {
    const minutes = s.dwell - (r.delay ? s.early : 0) - r.free;
    return Math.ceil(Math.max(0,minutes)/r.unit)*r.unit*r.rate*100/60;
  }
  const probes = [61,78,98,111,123,137,161,187,212].flatMap(dwell =>
    [0,25,50].map(early=>({dwell,early})));
  const answers = probes.map(s=>rules.map(r=>fee(r,s)));
  const options = answers.map(row=>[...new Set(row)].sort((a,b)=>a-b));
  function records(csv) {
    const rows=csv.split(/\r\n?|\n/).map((line,i)=>({
      line:line.split(',').map(cell=>cell.trim()).join(','),
      number:i+1
    })).filter(row=>row.line);
    return [rows.shift()?.line,rows];
  }
  function parse(csv) {
    const [head,lines]=records(csv);
    if(head!=='id,dwell,early,count'||!lines.length||lines.length>200)
      throw Error('Use the original header and 1–200 rows.');
    const ids=new Set();
    return lines.map(({line,number})=>{
      const [id,...cols]=line.split(',');
      const [dwell,early,count]=cols.map(Number);
      if(!/^[A-Za-z0-9_-]{1,24}$/.test(id)||ids.has(id)||cols.length!==3||
        cols.some(x=>!/^\d+$/.test(x))||dwell>1440||early>dwell||count<1||count>10000)
        throw Error('Check line '+number+'. Use a unique ID, 0–1440 minutes, early ≤ dwell and count 1–10000.');
      ids.add(id);
      return {id,dwell,early,count};
    });
  }
  function invoices(csv) {
    const [head,lines]=records(csv);
    if(head!=='id,dwell,early,fee'||!lines.length||lines.length>50000)
      throw Error('Use the invoice header and 1–50,000 accepted fees.');
    const ids=new Set();
    return lines.map(({line,number})=>{
      const [id,d,e,f,...extra]=line.split(',');
      if(extra.length||!/^[_A-Za-z0-9-]{1,24}$/.test(id)||ids.has(id)||
        !/^\d+$/.test(d)||!/^\d+$/.test(e)||+d>1440||+e>+d||
        !/^\d{1,6}(?:\.\d{1,2})?$/.test(f))
        throw Error('Invalid invoice or duplicate ID at line '+number);
      ids.add(id);
      const [whole,fraction='']=f.split('.');
      return {id,dwell:+d,early:+e,fee:+whole*100+Number(fraction.padEnd(2,'0'))};
    });
  }
  function model(batch,accepted=[]) {
    let initial=rules.map((_,i)=>[i,1]);
    let conflict=null;
    for(const row of accepted){
      initial=initial.filter(([i])=>fee(rules[i],row)===row.fee);
      if(!initial.length){conflict=row.id;break;}
    }
    const predictions=batch.map(s=>rules.map(r=>fee(r,s)*s.count));
    const key=state=>state.map(([i,b])=>String.fromCharCode(65+i*2+b)).join('');
    function step(state,q,value) {
      return state.map(([i,b])=>[i,b-Number(answers[q][i]!==value)]).filter(x=>x[1]>=0);
    }
    function ranges(state) {
      if(!state.length) throw Error('No compatible policy');
      return predictions.map(p=>{
        const v=state.map(([i])=>p[i]);
        return [Math.min(...v),Math.max(...v)];
      });
    }
    const scores=new Map(),plans=new Map();
    function width(state) {
      const k=key(state);
      if(!scores.has(k)) scores.set(k,ranges(state).reduce((a,[l,h])=>a+h-l,0));
      return scores.get(k);
    }
    // Any response outside the active labels has the same effect as -1.
    // Repetition is legal. A reviewer may correct a transient error.
    function plan(state,depth=3) {
      const k=depth+':'+key(state);
      if(plans.has(k)) return plans.get(k);
      const now=width(state);
      if(!depth||!now) return {q:null,worst:now};
      let best={q:null,worst:Infinity,tie:Infinity};
      for(let q=0;q<probes.length;q++) {
        const counts=new Map();
        for(const [i] of state) {
          const v=answers[q][i];
          counts.set(v,(counts.get(v)||0)+1);
        }
        if(counts.size===1) continue;
        const tie=[...counts.values()].reduce((n,x)=>n+x*x,0);
        let worst=0;
        for(const v of [...counts.keys(),-1]) {
          const next=step(state,q,v);
          if(!next.length) continue;
          worst=Math.max(worst,plan(next,depth-1).worst);
          if(worst>best.worst) break;
        }
        if(worst<best.worst||(worst===best.worst&&tie<best.tie)) best={q,worst,tie};
      }
      if(best.q===null) best.worst=now;
      plans.set(k,best);
      return best;
    }
    return {initial,conflict,step,ranges,width,plan};
  }
  return {grammar,generate,invoices,demoId,rules,fee,probes,answers,options,parse,model};
})();
if(typeof module!=='undefined') module.exports=Dock;
