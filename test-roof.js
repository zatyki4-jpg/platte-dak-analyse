'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {assess,schema}=require('./roof-assessment');
const normal={Analyzable:true,Confidence:0.87,view:'DETAIL',clarity:'CLEAR',surface:'BITUMEN',continuous:true,details:['SHEETS','LAP','TURNUP'],findings:[]};
const finding=(sign,evidence='DIRECT',zone='MC')=>({sign,zone,evidence});
const check=(sign,evidence,zone)=>assess({...normal,findings:[finding(sign,evidence,zone)]});
test('a normal detail stays local and preserves the 27-column CSV contract',()=>{
  const result=assess(normal);
  assert.equal(result.Risk_Level,'LOW');
  assert.match(result.Detail_PL,/zakład papy/);
  assert.match(result.Detail_PL,/wywinięcie hydroizolacji/);
  assert.equal(result.Status,'NEW');
  const expected=['Systeem','Onder','Materiaal','Detail','Normen','Conformiteit','Risico','Beschrijving'].flatMap(k=>['NL','PL','EN'].map(l=>k+'_'+l));
  assert.deepEqual(Object.keys(result),[...expected,'Confidence','Risk_Level','Status']);
  assert.ok(expected.every(k=>result[k].length>0 && !/\b(LOW|ELEVATED|HIGH|UNDETERMINED)\b|szw|podwyższeni/.test(result[k])));
  for(const detail of ['TURNUP','LAP','WALL','TRIM','PATCH','DRAIN','SCUPPER','CAP','PIPE','CORNER']){
    assert.equal(assess({...normal,details:[detail]}).Risk_Level,'LOW');
  }
});
test('overview with regular laps and uncertain shading does not claim slope or ponding',()=>{
  const report=assess({...normal,view:'OVERVIEW',details:['SHEETS','LAP','TRIM','WALL'],findings:[finding('MARK'),finding('UNEVEN','POSSIBLE')]});
  assert.equal(report.Risk_Level,'UNDETERMINED');
  assert.match(report.Risico_PL,/nie potwierdzają zastoju/);
  assert.match(report.Beschrijving_PL,/Kierunek i wielkość spadku/);
  assert.match(report.Beschrijving_PL,/z bliska/);
  assert.match(report.Materiaal_PL,/przypomina/);
  assert.doesNotMatch(report.Detail_PL,/spad|szw/);
  assert.equal(assess({...normal,view:'OVERVIEW'}).Risk_Level,'UNDETERMINED');
  assert.equal(assess({...normal,clarity:'LIMITED'}).Risk_Level,'UNDETERMINED');
  assert.equal(assess({...normal,surface:'GRAVEL'}).Risk_Level,'UNDETERMINED');
  assert.equal(assess({...normal,continuous:false}).Risk_Level,'UNDETERMINED');
  assert.equal(assess({...normal,details:['FIELD']}).Risk_Level,'UNDETERMINED');
});
test('no risk escalation without a direct, located observation, even at high confidence',()=>{
  for(const sign of schema.properties.findings.items.properties.sign.enum){
    assert.equal(check(sign,'POSSIBLE').Risk_Level,'UNDETERMINED');
    assert.equal(check(sign,'DIRECT','UNKNOWN').Risk_Level,'UNDETERMINED');
    for(const text of Object.values(check(sign)))assert.doesNotMatch(String(text),/undefined|\[object Object\]/);
  }
  assert.equal(check('WATER').Risk_Level,'UNDETERMINED');
  assert.match(check('WATER').Beschrijving_PL,/jak długo/);
  assert.equal(check('DRAIN_BLOCKED').Risk_Level,'ELEVATED');
  assert.match(check('DRAIN_BLOCKED').Beschrijving_PL,/drożności wpustu/);
});
test('open lap is a specific warning in each language, no positive claim for a damaged detail',()=>{
  const r=check('OPEN_LAP','DIRECT','BL');
  assert.equal(r.Risk_Level,'ELEVATED');
  assert.match(r.Risico_PL,/Na dole po lewej.*szczelina/);
  assert.match(r.Risico_NL,/Linksonder.*opening/);
  assert.match(r.Risico_EN,/Lower left.*gap/);
  assert.match(r.Beschrijving_PL,/zakładu/);
  assert.doesNotMatch(r.Conformiteit_PL,/wygląda na ciągłe/);
  assert.doesNotMatch(assess({...normal,surface:'EPDM'}).Detail_PL,/papy/);
});
test('prioritise a clearly visible breach over weaker signs and remove duplicates',()=>{
  const r=assess({...normal,findings:[finding('WATER'),finding('TEAR','POSSIBLE'),finding('TEAR'),finding('TEAR')]});
  assert.equal(r.Risk_Level,'HIGH');
  assert.match(r.Risico_PL,/rozerwane/);
  assert.equal(r.Risico_PL.match(/rozerwane/g).length,1);
  assert.match(r.Beschrijving_PL,/pilne/);
  assert.match(r.Beschrijving_PL,/odpływu/);
});
test('reject malformed results, risk overrides, invented dimensions and untrusted copy',()=>{
  for(const entry of [{Risk_Level:'HIGH'},{findings:[finding('SLOPE_2_PERCENT')]},{details:['LAP','<script>']},{surface:'SBS'},{details:{}},{continuous:1},{findings:[null]},{findings:[finding('SPLIT','DIRECT','')]}]){
    assert.throws(()=>assess({...normal,...entry}),{code:'INVALID_AI_RESULT'});
  }
  assert.throws(()=>assess({...normal,surface:'UNKNOWN',findings:[],details:[]}),{code:'ROOF_PHOTO_REQUIRED'});
});
