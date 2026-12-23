'use strict'
const assert=require('node:assert/strict')
const {checkReservation}=require('./solver.js')

// Independent enumeration. Each board holds one remaining length per reading.
// Assign each part once. A separation must have the same cut count everywhere.
function place(length,part,k) {
  if(length===part) return {rest:0,cut:0}
  if(length<part+k) return null
  return {rest:length-part-k,cut:1}
}
function enumerate(input,later,policy,points,centre) {
  const {stock,parts,kerf,fresh}=input
  const all=parts.concat(later)
  let best
  const constant=n=>points.map(()=>n)
  const init=stock.slice(1).map(constant)
  if(points[centre].b) init.push(points.map(p=>p.b))
  if(policy==='keep') init.push(points.map(p=>p.a))
  function search(idx,boards,now,buy,cuts) {
    if(idx===all.length){
      const score=[now,buy,cuts,-Math.max(0,...boards.map(b=>b[centre]))]
      const j=best ? score.findIndex((n,i)=>best[i]!==n) : -1
      if(!best || (j>=0 && score[j]<best[j])) best=score
      return
    }
    const seen=new Set()
    for(let i=0;i<=boards.length;i++){
      const add=i===boards.length, board=add?constant(fresh):boards[i]
      const key=board.join(',')
      if(seen.has(key))continue
      seen.add(key)
      const allCuts=board.map(length=>place(length,all[idx],kerf))
      if(allCuts.some(x=>!x || x.cut!==allCuts[0].cut))continue
      const next=boards.slice()
      next[i]=allCuts.map(x=>x.rest)
      search(idx+1,next,now+Number(add && idx<parts.length),buy+Number(add),cuts+allCuts[0].cut)
    }
  }
  search(0,init,0,0,0)
  return best
}
function replay(input,later,rows,point) {
  const problems=[]
  for (const row of rows){
    let length=row.id==='A1'?point.a:row.id==='A2'?point.b:row.mm
    for (const job of [1,2]){
      const ids=job===1?row.early:row.late
      const values=job===1?input.parts:later
      const want=job===1?row.one.cuts:row.two.cuts
      const start=length
      let cuts=0,ok=true
      for (const id of ids) {
        const cut=place(length,values[id],input.kerf)
        if (!cut){ok=false;break}
        length=cut.rest
        cuts+=cut.cut
      }
      if(!ok||cuts!==want){problems.push({board:row.id,job,length:start});break}
    }
  }
  return problems
}
let cases=0,checks=0,broken=0
function compare(k,a,b,parts,later,policy,separate,extra) {
  const input={stock:[a+b+k,...extra],parts,kerf:k,fresh:5+k}
  const {readings,stable,exact}=checkReservation(input,a,b,policy,later,separate)
  const points=[]
  for(let x=Math.max(1,a-1);x<=a+1;x++) for(let y=Math.max(0,b-1);y<=b+1;y++)
    if(x+y+k<=99999&&(separate || x+y===a+b))points.push({a:x,b:y})
  assert.deepEqual(readings.map(({a,b})=>({a,b})),points)
  const centre=points.findIndex(p=>p.a===a&&p.b===b)
  for(const pt of readings) {
    assert.deepEqual(replay(input,later,exact.rows,pt),pt.failed)
    assert.deepEqual(replay(input,later,(stable||exact).rows,pt),[])
    checks++
  }
  assert.equal(!!stable,readings.some(t=>t.failed.length))
  const j=(stable||exact).joint
  assert.deepEqual([j.now,j.buy,j.cuts,-j.longest],enumerate(input,later,policy,points,centre))
  cases++
  if(stable)broken++
}
for (const k of [0,1,3,25]) for (const a of [1,3,5,7]) for(const b of [0,1,4,7])
  for(const policy of ['keep','discard']) for (const sep of [true,false])
    for(const extra of [[],[4]]) for (const p of [[1],[4,2],[3,3]])
      for(const q of [[1],[3,3],[1,4]]) compare(k,a,b,p,q,policy,sep,extra)
compare(3,99996,0,[4],[1,2],'keep',true,[4])
compare(0,1,99998,[1,1],[2],'discard',true,[])
const rack={stock:[1000,1000],parts:[620,590,374,374],kerf:3,fresh:1000}
for(const [a,extra] of [[727,1],[753,0]]) {
  for (const sep of [true,false]) {
    const {exact,stable,readings}=checkReservation(rack,a,997-a,'keep',[350,400],sep)
    assert.equal(exact.joint.buy,1)
    assert.equal(stable.joint.buy-exact.joint.buy,extra)
    assert.equal(stable.joint.cuts-exact.joint.cuts,1)
    assert.deepEqual(readings.filter(r=>r.failed.length).map(r=>r.failed[0].job),Array(sep?6:2).fill(2))
    assert.deepEqual(readings.map(p=>replay(rack,[350,400],stable.rows,p)),readings.map(()=>[]))
  }
}
assert.throws(()=>checkReservation(rack,727,269,'keep',[350],false))
assert.equal(checkReservation(rack,745,252,'keep',[350,400],false).stable,null)
console.log({cases,checks,broken})
