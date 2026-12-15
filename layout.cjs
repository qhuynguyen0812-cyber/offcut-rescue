'use strict'
const assert = require('node:assert/strict')
const {prepare} = require('./solver')

// Carry three physical remainders per board. Each new part must consume
// the same number of passes on all three, even when kerf is zero.
function reference(job, actual, policy) {
  const {stock, parts, kerf, fresh} = job
  const max = stock[0]-kerf
  const lengths = [Math.max(1, actual-1), actual, Math.min(max, actual+1)]
  const constant = n => [n,n,n]
  const start = stock.slice(1).map(constant)
  if (policy==='keep') start.push(lengths)
  start.push(lengths.map(mm => max-mm))
  let best
  function place(i, boards, buy, cuts) {
    if (best && (buy>best[0] || buy===best[0] && cuts>best[1])) return
    if (i===parts.length) {
      const largest = Math.max(0,...boards.map(b=>b[1]))
      if (!best || buy<best[0] || cuts<best[1] || largest>best[2])
        best = [buy,cuts,largest]
      return
    }
    for (let j=0;j<=boards.length;j++) {
      const add = j===boards.length
      const current = add ? constant(fresh) : boards[j]
      const passes = current.map(mm=>Number(mm!==parts[i]))
      if (!passes.every(p=>p===passes[0])) continue
      const tails = current.map(mm=>mm-parts[i]-kerf*passes[0])
      if (tails.some(mm=>mm<0)) continue
      const next = boards.slice()
      next[j] = tails
      place(i+1,next,buy+Number(add),cuts+passes[0])
    }
  }
  place(0,start,0,0)
  return best
}

function replay(job, actual, policy, map, engine) {
  const {stock,parts,kerf,fresh} = job
  const max = stock[0]-kerf
  const readings = [actual-1,actual,actual+1].filter(mm=>mm>=1 && mm<=max)
  const failed = readings.map(mm=>{
    const broken = []
    const names = new Map(stock.slice(1).map((n,i)=>[String.fromCharCode(66+i),n]))
    if (policy==='keep') names.set('A1',mm)
    if (actual!==max) names.set('A2',max-mm)
    for(let j=1;j<=map.buy;j++) names.set('New '+j,fresh)
    const used = []
    let total = 0, longest = 0
    for(const row of map.rows) {
      let tail = names.get(row.id), passes = 0
      assert.ok(names.delete(row.id))
      if(mm===actual) assert.equal(row.mm,tail)
      for(const id of row.ids) {
        if(tail!==parts[id]) {
          tail-=kerf
          passes++
        }
        tail-=parts[id]
        used.push(id)
      }
      if (tail<0 || passes!==row.passes) broken.push(row.id)
      if (mm===actual) assert.equal(tail,row.tail)
      longest=Math.max(longest,tail)
      total+=passes
    }
    if(mm===actual) {
      assert.equal(names.size,0)
      assert.deepEqual(used.sort(),[...parts.keys()])
      assert.equal(total,map.cuts)
      assert.equal(longest,map.longest)
      assert.equal(broken.length,0)
    }
    return {mm,failed:broken}
  })
  assert.deepEqual(engine.audit(actual,map),failed)
  return failed.some(row=>row.failed.length>0)
}

let plans = 0
function check(job, actual, engine=prepare(job)) {
  const exact=engine.measure(actual), fixed=engine.fixed(actual)
  for(const policy of ['keep','discard']) {
    const map=fixed[policy]
    const expected=reference(job,actual,policy)
    assert.deepEqual([map.buy,map.cuts,map.longest],expected)
    assert.equal(replay(job,actual,policy,map,engine),false)
    const fragile=replay(job,actual,policy,exact[policy],engine)
    assert.ok(map.buy>=exact[policy].buy)
    if (!fragile) assert.deepEqual(expected,[exact[policy].buy,exact[policy].cuts,exact[policy].longest])
    plans++
  }
}

const rack={stock:[1000,1000],parts:[620,590,374,374],fresh:1000,kerf:3}
const engine=prepare(rack)
const broken=[], same=[]
for(let mm=1;mm<=997;mm++) {
  check(rack,mm,engine)
  const current=engine.measure(mm).keep
  const rows=engine.audit(mm,current)
  if(rows.some(row=>row.failed.length)) {
    broken.push(mm)
    if(rows.every(row=>engine.measure(row.mm).keep.buy===current.buy)) same.push(mm)
  }
}
assert.equal(broken.length,15)
assert.deepEqual(same,[246,751,997])
assert.deepEqual([engine.measure(751).keep.cuts,engine.fixed(751).keep.cuts],[3,4])
assert.equal(engine.fixed(590).keep.buy,1)
assert.throws(()=>engine.fixed(998))
console.log('Rack layout changes:',broken,'same purchase count:',same)

for (const kerf of [0,1,2,3,25]) {
  for (let size=kerf+1;size<=kerf+8;size++) {
    for(const b of [0,5]) {
      for(const x of [1,2,3,4,5]) {
        for(const y of [1,2,3,4,5]) {
          for(const z of [0,1,3,5]) {
            const parts=[x,y,z].filter(Boolean)
            const stock=b?[size,b]:[size]
            const job={stock,parts,fresh:kerf+5,kerf}
            const solver=prepare(job)
            for(let mm=1;mm<=size-kerf;mm++) check(job,mm,solver)
          }
        }
      }
    }
  }
}
assert.equal(plans,73994)
console.log(plans,'fixed layouts matched exhaustive simulation. Exact layouts checked at neighbouring readings too.')
