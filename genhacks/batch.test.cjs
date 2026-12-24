'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {review,example,csv,inspect}=require('./batch')
const files=(actual=605,used=0,kept=15,source='shop')=>({
 schema:'offcut-rescue/job-1',
 plan:{stock:[1000,1000],parts:[620,590,374,374],fresh:1000,kerf:3,actual,rest:null,policy:'keep',locked:false},
 checked:[0,1,2,3],observed:{used,kept,source},reserved:null
})
const codes=r=>r.rows.map(x=>x.reason)
test('Simulated rack batch is labelled through export, with two different replacement lengths',()=>{
 const r=example()
 assert.deepEqual(codes(r),['counted','counted','counted','copy','practice','impossible'])
 assert.deepEqual([r.planned,r.opened,r.retained,r.count,r.measured,r.matched],[1000,2200,15,3,2,2])
 assert.equal(csv(r).match(/simulated,/g).length,6)
 assert.equal(csv(r).split('\r\n')[3],'simulated,3,counted,,0,1200,')
})
test('Unknown lengths stay blank even when observed use is zero',()=>{
 const a=review([files(605,0,null)]), b=review([files(605,0,0)])
 assert.equal(a.measured,0);assert.equal(a.retained,null);assert.equal(a.opened,0)
 assert.equal(b.measured,1);assert.equal(b.retained,0)
 assert.ok(csv(a).endsWith(',0,0,\r\n'));assert.ok(csv(b).endsWith(',0,0,0\r\n'))
})
test('One physical plan in a different input order counts once',()=>{
 const second=files();second.plan.parts=[620,374,374,590];second.checked.reverse()
 const r=review([files(),second,files()])
 assert.deepEqual(codes(r),['counted','copy','copy'])
 assert.equal(r.retained,15)
 assert.deepEqual(r.rows[2].related,[1])
})
test('A conflict with a later or earlier version invalidates every duplicate, independent of order',()=>{
 const a=files(),b=files(605,1,30),c=files()
 for(const list of [[a,b,c],[b,a,c],[c,a,b]]){
  const r=review(list)
  assert.deepEqual(codes(r),['conflict','conflict','conflict'])
  assert.equal(r.planned,null);assert.equal(r.opened,null)
  assert.deepEqual(r.rows[0].related,[2,3])
  assert.ok(csv(r).includes('local,1,conflict,2|3,,,'))
 }
})
test('Alternative policy and changing stock price units do not double the job',()=>{
 const b=files(605,1,20);b.plan.policy='discard'
 assert.deepEqual(codes(review([files(),b])),['conflict','conflict'])
 const f=files();f.plan.fresh=1200
 assert.deepEqual(codes(review([files(),f])),['conflict','conflict'])
})
test('Plans are recomputed even if an import includes invented calculated totals',()=>{
 const a=files(591,1,0)
 a.planned=-1;a.plan.buy=0;a.kept=888888;a.name='=2*3'
 const r=review([a])
 assert.equal(r.planned,1000);assert.equal(r.opened,1000)
 assert.ok(!csv(r).includes('=2*3'));assert.equal(a.plan.buy,0)
})
test('Exclude a disagreement on board A, include consistent independently measured halves',()=>{
 const a=files();a.plan.rest=391
 assert.deepEqual(codes(review([a])),['length'])
 a.plan.rest=392
 assert.equal(review([a]).count,1)
})
test('A tested stable layout can have a different cost from the optimum at the exact measurement',()=>{
 const a=files(590,1,0)
 a.plan.locked=true
 const {sheet}=inspect(a)
 assert.equal(sheet.minimum,0);assert.equal(sheet.map.buy,1)
 assert.equal(review([a]).planned,1000)
 const b=files();b.plan.locked=true
 assert.deepEqual(codes(review([b])),['invalid'])
})
test('Empty, legacy, practice, reopened and two-job files cannot be treated as field observations',()=>{
 const empty=files(),legacy=files(),practice=files(),reopen=files(),reserve=files(610)
 empty.observed=null;delete legacy.observed.source;practice.observed.source='trial'
 reopen.checked.pop();reserve.reserved={parts:[350,400],fixed:false}
 const r=review([empty,legacy,practice,reopen,reserve])
 assert.deepEqual(codes(r),['no_log','unknown','practice','incomplete','two_jobs'])
 assert.equal(r.count,0);assert.equal(r.opened,null)
})
test('Impossible retained length fails even when all 4 parts have been marked',()=>{
 const a=files(605,0,28), b=files(605,0,27)
 assert.deepEqual(codes(review([a])),['impossible'])
 assert.equal(review([b]).retained,27)
 assert.deepEqual(codes(review([a,b])),['conflict','conflict'])
})
test('Malformed imports do not erase a good record or inject text into CSV',()=>{
 const a=files();a.checked=[0,0,0,0]
 const b=files();b.observed.source='=not-a-source'
 const r=review([{},null,a,b,files()])
 assert.equal(r.count,1);assert.ok(!csv(r).includes('not-a-source'))
 assert.equal(r.rows[4].number,5)
 assert.throws(()=>review([]));assert.throws(()=>review(Array(25).fill(files())))
})
test('Practice cannot overwrite or conflict with a shop entry',()=>{
 const r=review([files(),files(605,1,null,'trial')])
 assert.deepEqual(codes(r),['counted','practice'])
 assert.equal(r.retained,15)
})

test('An impossible but readable revision blocks the earlier record, even above the raw length limit',()=>{
 const a=files(),b=files(605,0,700)
 assert.throws(()=>inspect(b))
 for(const pair of [[a,b],[b,a]]){
  const r=review(pair)
  assert.deepEqual(codes(r),['conflict','conflict'])
  assert.equal(r.count,0)
 }
 assert.deepEqual(codes(review([b])),['impossible'])
})
test('Summary and batch hold back a mismatched pair or a shared second job, without losing the log',()=>{
 const bench=require('./outcome')
 const bad=files();bad.plan.rest=391
 const second=files(610);second.reserved={parts:[350,400],fixed:false}
 const ok=files();ok.plan.rest=392
 for(const [file,status,reason] of [[bad,'remeasure','length'],[second,'two_jobs','two_jobs'],[ok,'self_reported','counted']]){
  const {sheet,job}=inspect(file)
  const saved=bench.csv(sheet,job.record,4,!!job.reserved)
  const [k,v]=saved.trimEnd().split('\r\n').map(line=>line.split(','))
  const cols=Object.fromEntries(k.map((key,i)=>[key,v[i]]))
  assert.equal(cols.log_status,status)
  assert.equal(cols.logged_kept_mm,'15')
  assert.equal(cols.board_a_difference_mm,file===bad?'-1':'0')
  assert.equal(cols.shop_minus_plan_boards,file===ok?'0':'')
  assert.equal(cols.usable_shop_report,file===ok?'yes':'no')
  assert.deepEqual(codes(review([file])),[reason])
 }
})
test('A duplicate from a mixed batch cannot change totals when file order changes',()=>{
 const job=files(),over=files(593,1,null)
 over.plan.fresh=1200
 const trial=files(593,0,0,'trial')
 for(const values of [[over,job,trial,job],[job,trial,over,job],[trial,job,job,over]]){
  const r=review(values)
  assert.deepEqual([r.count,r.planned,r.opened,r.retained,r.measured],[2,0,1200,15,1])
  assert.equal(csv(r).trim().split('\r\n').length,5)
 }
})

const {chooseVersion}=require('./batch')
test('Equal totals can hide two opposite changes in actual opening lengths',()=>{
 const r=example(true)
 assert.deepEqual([r.count,r.planned,r.opened,r.matched,r.over,r.under],[2,1000,1000,0,1000,1000])
 assert.deepEqual(codes(r),['counted','counted','conflict','conflict'])
 assert.deepEqual(r.rows.slice(2).map(x=>x.assessment),['counted','impossible'])
 assert.equal(r.rows[3].limit,27)
 assert.equal(r.measured,2)
})
test('Exclude both versions by default. A valid choice is reversible and auditable',()=>{
 const input=example(true)
 const before=csv(input)
 const next=chooseVersion(input,3)
 assert.equal(csv(input),before)
 assert.deepEqual([next.retained,next.measured,next.count,next.matched],[32,3,3,1])
 assert.equal(csv(next).split('\r\n')[3],'simulated,3,selected,4,0,0,12')
 assert.equal(csv(next).split('\r\n')[4],'simulated,4,superseded,3,,,')
 assert.equal(csv(chooseVersion(next,3)),before)
 assert.throws(()=>chooseVersion(input,4))
 for(const n of [-1,1,2,0,5,1.5,'3',null,Infinity])assert.throws(()=>chooseVersion(input,n))
})
test('Groups stay independent. Undo does not revive superseded siblings in another group',()=>{
 const r=review([files(),files(605,0,9),files(606,0,4),files(606,1,8),files()])
 const x=chooseVersion(chooseVersion(r,2),4)
 assert.deepEqual(codes(x),['superseded','counted','superseded','counted','superseded'])
 assert.deepEqual([x.retained,x.opened,x.over,x.under],[17,1000,1000,0])
 assert.throws(()=>chooseVersion(x,1))
 const y=chooseVersion(x,2)
 assert.deepEqual(codes(y),['conflict','conflict','superseded','counted','conflict'])
 assert.deepEqual([y.count,y.retained,y.over],[1,8,1000])
 assert.equal(csv(chooseVersion(y,4)),csv(r))
})
test('Practice, invalid, held, duplicate and impossible reports are never selectable',()=>{
 const reopened=files(),gap=files(),two=files(),unknown=files()
 reopened.checked.pop();gap.plan.rest=391;two.reserved={parts:[350,400],fixed:false};delete unknown.observed.source
 const r=review([files(),reopened,gap,two,unknown,files(605,0,9,'trial'),files(605,0,28),{},files(603),files(603)])
 assert.deepEqual(codes(r),['conflict','conflict','conflict','conflict','unknown','practice','conflict','invalid','counted','copy'])
 for(let i=2;i<=10;i++)assert.throws(()=>chooseVersion(r,i))
 const c=chooseVersion(r,1)
 assert.deepEqual([c.count,c.measured,c.retained],[2,2,30])
 assert.deepEqual(codes(c).slice(4,6),['unknown','practice'])
})
test('Differences use individual board lengths, include zero and omit unopened or held records',()=>{
 const over=files(605,1,null),under=files(590,0,0),reopen=files(606,1)
 over.plan.fresh=1200;under.plan.locked=true;reopen.checked=[]
 const r=review([over,under,over,reopen])
 assert.deepEqual([r.over,r.under,r.opened-r.planned,r.matched,r.retained,r.measured],[1200,1000,200,0,0,1])
 assert.deepEqual([review([null]).over,review([null]).under],[0,0])
})
test('All 24 versions can be resolved in any position and return to the same bytes',()=>{
 const rows=Array.from({length:24},(_,i)=>files(605,0,i))
 const r=review(rows)
 assert.equal(r.count,0)
 for(let n=1;n<=24;n++){
  const c=chooseVersion(r,n)
  assert.deepEqual([c.count,c.retained,c.rows[n-1].related.length],[1,n-1,23])
  assert.ok(c.rows.filter(x=>x.reason==='superseded').every(x=>x.related[0]===n))
  assert.equal(csv(chooseVersion(c,n)),csv(r))
 }
})

test('A selected version that exceeds the plan contributes only its own opened stock',()=>{
 const costly=files(605,2,null)
 costly.plan.fresh=1200
 const input=review([files(),costly,files(607,0,0)])
 const selected=chooseVersion(input,2)
 assert.deepEqual([selected.count,selected.matched,selected.retained,selected.measured],[2,1,0,1])
 assert.deepEqual([selected.over,selected.under,selected.opened,selected.planned],[2400,0,2400,0])
 assert.ok(csv(selected).includes('local,2,selected,1,0,2400,\r\n'))
 assert.equal(csv(chooseVersion(selected,2)),csv(input))
})
test('Batch arithmetic stays exact with a total above the signed 32-bit limit',()=>{
 const data=Array.from({length:24},(_,i)=>{
  const file=files(600+i,999,0)
  file.plan.fresh=99999
  return file
 })
 const result=review(data)
 assert.equal(result.count,24)
 assert.equal(result.opened,24*999*99999)
 assert.equal(result.opened-result.planned,result.over-result.under)
 assert.equal(result.retained,0)
})
