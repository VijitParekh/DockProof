'use strict';
const $=id=>document.getElementById(id);
const dollars=x=>'$'+(x/100).toLocaleString('en-US',{minimumFractionDigits:x%100?2:0});
$('csv').value="__CSV__";
$('past').value="__PAST__";
let accepted=Dock.invoices($('past').value),sample=true;
let batch=Dock.parse($('csv').value),m=Dock.model(batch,accepted),historyRows=[],evidence;
function render(){
  const state=historyRows.reduce((s,h)=>m.step(s,h.q,h.value),m.initial);
  const depth=state.length>40?1:3-historyRows.length%3;
  $('summary').textContent=(sample?'Sample data · ':'Loaded · ')+accepted.length+' accepted invoices narrowed '+Dock.rules.length+' tariffs to '+m.initial.length+'.';
  const {q,worst}=state.length?m.plan(state,depth):{};
  const ask=$('ask'), report=$('report');
  $('status').textContent=state.length+' policies remain';
  $('reset').disabled=false;
  $('undo').disabled=!historyRows.length;
  $('save').disabled=!state.length;
  $('log').innerHTML=historyRows.map(({q,value,demo},i)=>{
    const s=Dock.probes[q];
    return '<p>'+(i+1)+'. '+s.dwell+' min on site · '+s.early+' min early → '+(value===-1?'Other':dollars(value))+(demo?' (demo)':'')+'</p>';
  }).join('')||'<p>No reviewer answers recorded.</p>';
  $('rules').innerHTML=state.map(([i,b])=>{
    const r=Dock.rules[i];
    return '<p>'+dollars(r.rate*100)+'/hr · '+r.free+' min free · '+r.unit+' min blocks · '+(r.delay?'exclude':'include')+' early wait · '+(1-b)+' mismatches</p>';
  }).join('');
  if(!state.length){
    ask.innerHTML=m.conflict?'<h2>No matching tariff</h2><p>Invoice '+m.conflict+' removes the last candidate. Check the accepted history and model assumptions.</p>':'<h2>Answers conflict</h2><p>No rule fits within one error. Undo a response or check the tariff assumptions.</p>';
    report.textContent='Fee estimates withheld.'; return;
  }
  const ranges=m.ranges(state), width=m.width(state);
  evidence={version:2,accepted,batch,history:historyRows,ranges,policies:state.map(x=>x[0])};
  report.innerHTML='<small>Unresolved fee range · summed across lines</small><div class="big">'+dollars(width)+'</div>'+
    '<div class="track"><div style="width:'+100*width/(m.width(m.initial)||1)+'%"></div></div>'+
    '<p>'+ranges.filter(([a,b])=>a===b).length+' of '+batch.length+' lines fixed</p>'+
    '<table><tr><th>Batch</th><th>Stops</th><th>Possible fees</th></tr>'+
    batch.map((s,i)=>{
      const [a,b]=ranges[i];
      return '<tr><td>'+s.id+'</td><td>× '+s.count+'</td><td class="'+(a===b?'fixed':'')+'">'+(a===b?'✓ '+dollars(a):dollars(a)+' – '+dollars(b))+'</td></tr>';
    }).join('')+'</table>';
  if(q===null){
    ask.innerHTML='<small>Review complete</small><h2>Every line agrees.</h2><div class="big">'+dollars(ranges.reduce((a,r)=>a+r[0],0))+'</div><p>Modeled total under the surviving policies. Export the evidence for independent replay.</p>';return;
  }
  const s=Dock.probes[q],x=12+316*s.early/s.dwell;
  ask.innerHTML='<small>Test stop '+(historyRows.length+1)+' · Synthetic</small><h2>'+s.dwell+' minutes on site, '+s.early+' minutes early</h2>'+
    '<svg viewBox="0 0 340 58" aria-hidden="true"><path stroke="#83d5c0" stroke-width="6" d="M12 17H328"/><path stroke="#ff9764" stroke-width="6" d="M12 17H'+x+'"/><path stroke="white" stroke-width="2" d="M'+x+' 6v22"/><g font-size="11" fill="white"><text x="8" y="45">Arrival</text><text x="332" y="45" text-anchor="end">Departure</text></g></svg>'+
    '<p>What would you charge for this one stop? Orange shows early waiting.</p><div class="choices" id="choices"></div>'+
    '<p><button class="orange" id="demo">Use demo answer →</button></p>'+
    '<small>Planner forecast</small><p>At most '+dollars(worst)+' unresolved after '+depth+' more answer'+(depth===1?'':'s')+' under the model.</p>';
  function answer(value,demo=false){historyRows.push({q,value,demo});render();}
  for(const v of [...new Set(state.map(([i])=>Dock.answers[q][i])),-1].sort((a,b)=>(a===-1?Infinity:a)-(b===-1?Infinity:b))){
    const btn=document.createElement('button');
    btn.textContent=v===-1?'Other':dollars(v);
    btn.onclick=()=>answer(v);$('choices').append(btn);
  }
  if(sample) $('demo').onclick=()=>answer(Dock.answers[q][Dock.demoId],true);
  else $('demo').remove();
}
$('undo').onclick=()=>{historyRows.pop();render();};
$('reset').onclick=()=>{historyRows=[];render();};
function invalidate(){
  evidence=null;
  for(const id of ['save','undo','reset']) $(id).disabled=true;
  for(const id of ['status','summary','rules','log','error']) $(id).textContent='';
  $('ask').textContent='Analyze both CSVs to start review.';
  $('report').textContent='Fee estimates withheld.';
}
let pending=0;
for(const [id,target] of [['pastFile','past'],['batchFile','csv']]){
  $(target).oninput=invalidate;
  $(id).onchange=async()=>{
    const file=$(id).files[0];
    if(!file)return;
    invalidate();
    pending++;
    $('apply').disabled=$(id).disabled=$(target).disabled=true;
    try{
      if(file.size>5000000) throw Error('CSV exceeds 5 MB.');
      $(target).value=await file.text();
      $('error').textContent='';
    }catch(e){$('error').textContent=e.message;$(target).value='';}
    finally{
      $(id).disabled=$(target).disabled=false;
      $('apply').disabled=--pending>0;
    }
  };
}
$('apply').onclick=()=>{
  try{
    const rows=Dock.invoices($('past').value);
    const targets=Dock.parse($('csv').value);
    accepted=rows;batch=targets;sample=false;
  }catch(e){invalidate();$('error').textContent=e.message;return;}
  $('error').textContent='';m=Dock.model(batch,accepted);historyRows=[];$('edit').open=false;render();
};
$('save').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(evidence,null,2)],{type:'application/json'}));
  a.download='evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
render();
