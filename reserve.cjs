'use strict'
const assert=require('node:assert/strict')
const {reserve,prepare}=require('./solver.js')

// Independent enumeration, one physical separation at a time.
// The first job is always completed before any second-job part.
function best(stock,today,later,fresh,k) {
  const parts=today.concat(later)
  let winner=null
  function before(a,b) {
    for (let i=0;i<a.length;i++) if(a[i]!==b[i]) return a[i]<b[i]
    return false
  }
  function step(i,boards,now,buy,cuts) {
    if(i===parts.length){
      const score=[now,buy,cuts,-Math.max(0,...boards)]
      if(!winner||before(score,winner))winner=score
      return
    }
    const seen=new Set()
    for(let j=0;j<=boards.length;j++){
      const add=j===boards.length
      const length=add?fresh:boards[j]
      if(!add&&seen.has(length))continue
      seen.add(length)
      const cut=Number(length!==parts[i])
      const tail=length-parts[i]-cut*k
      if(tail<0)continue
      const copy=boards.slice()
      copy[j]=tail
      step(i+1,copy,now+Number(add&&i<today.length),buy+Number(add),cuts+cut)
    }
  }
  step(0,stock,0,0,0)
  return winner
}
function replay(mm,values,ids,result,k) {
  let cuts=0
  for (const id of ids) {
    assert.ok(Number.isInteger(id)&&id>=0&&id<values.length)
    if (mm===values[id]) mm=0
    else {mm-=values[id]+k;cuts++}
    assert.ok(mm>=0)
  }
  assert.deepEqual(result,{tail:mm,cuts})
}
let cases=0,better=0
function check(job,a,b,policy,later,brute=true){
  const r=reserve(job,a,b,policy,later)
  const {stock,parts,kerf:k,fresh}=job
  const available=[...(policy==='keep'?[a]:[]),...(b?[b]:[]),...stock.slice(1)]
  const old=prepare(job).measured(a,b,policy).exact[policy]
  assert.deepEqual(r.first,old)
  if(brute){
    const score=best(available,parts,later,fresh,k)
    assert.deepEqual([r.joint.now,r.joint.buy,r.joint.cuts,-r.joint.longest],score)
    const leftovers=r.first.rows.map(v=>v.tail).filter(Boolean)
    const follow=best(leftovers,[],later,fresh,k)
    assert.deepEqual([0,r.second.buy,r.second.cuts,-r.second.longest],follow)
  }
  assert.deepEqual(r.rows.map(b=>b.mm).sort(),available.concat(Array(r.joint.buy).fill(fresh)).sort())
  assert.equal(new Set(r.rows.map(b=>b.id)).size,r.rows.length)
  for(const b of r.rows) {
    replay(b.mm,parts,b.early,b.one,k)
    replay(b.one.tail,later,b.late,b.two,k)
    if(b.future)assert.ok(!b.early.length&&b.late.length)
  }
  for(const [key,values]of [['early',parts],['late',later]]){
    assert.deepEqual(r.rows.flatMap(b=>b[key]).sort(),[...values.keys()])
  }
  assert.equal(r.joint.now,r.first.buy)
  assert.equal(r.rows.filter(b=>b.future).length,r.joint.buy-r.first.buy)
  assert.ok(r.saved>=0)
  cases++
  if(r.saved>0)better++
  return r
}
const rack={stock:[1000,1000],parts:[620,590,374,374],kerf:3,fresh:1000}
const demo=check(rack,745,252,'keep',[350,400])
assert.deepEqual([demo.first.buy,demo.second.buy,demo.joint.buy,demo.saved],[1,1,1,1])
assert.deepEqual(demo.rows.filter(b=>b.late.length).map(b=>b.one.tail),[368,407])
assert.deepEqual([demo.first.cuts+demo.second.cuts,demo.joint.cuts],[6,6])
assert.equal(reserve(rack,745,252,'keep',[350,392]).saved,0)
for(const bad of [[],[0],[0.4],[1001],[999],[1,2,3,4,5,6]])
  assert.throws(()=>reserve(rack,745,252,'keep',bad))
assert.throws(()=>reserve(rack,745,252,'other',[350]))
for(const k of [0,1,2,3,25]) for(const a of [1,2,4,5,7]) for(const b of [0,1,3,5,7])
  for(const extras of [[],[4],[5,3]]) for(const policy of ['keep','discard'])
    for(const parts of [[1],[3,3],[4,2],[2,1,1]]) for(const later of [[1],[5],[3,3],[4,2],[1,4]]){
      check({stock:[a+b+k,...extras],parts,kerf:k,fresh:5+k},a,b,policy,later)
    }
check({stock:[99999,8,8,5,4,3,2,1],parts:[100,100,50,10],kerf:3,fresh:1000},
  99996,0,'keep',[10,5,1,100,2],false)
console.log({cases,better,exhaustive:cases-1})
