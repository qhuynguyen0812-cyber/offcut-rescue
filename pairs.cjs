'use strict'
const assert = require('node:assert/strict')
const {prepare} = require('./solver.js')

// Independent search. Allocate each part to physical remainders in all
// scenarios at once. Require identical passes, even for zero-width kerfs.
function oracle(job, policy, pairs) {
  const {parts, kerf, stock, fresh} = job
  const constant = length => pairs.map(()=>length)
  const pool = stock.slice(1).map(constant)
  if (policy==='keep') pool.push(pairs.map(pair=>pair[0]))
  pool.push(pairs.map(pair=>pair[1]))
  let best
  function visit(left, i, buy, cuts) {
    if (best && (buy>best[0] || (buy===best[0] && cuts>best[1]))) return
    if (i===parts.length) {
      const longest = Math.max(0,...left.map(b=>b[0]))
      if (!best || buy<best[0] || cuts<best[1] || longest>best[2]) best=[buy,cuts,longest]
      return
    }
    for (let j=0; j<=left.length; j++) {
      const add = j===left.length
      const board = add ? constant(fresh) : left[j]
      const pass = Number(board[0]!==parts[i])
      if (board.some(n=>Number(n!==parts[i])!==pass)) continue
      const tail = board.map(n=>n-parts[i]-kerf*pass)
      if (tail.some(n=>n<0)) continue
      const next = left.slice()
      next[j] = tail
      visit(next,i+1,buy+Number(add),cuts+pass)
    }
  }
  visit(pool,0,0,0)
  return best
}
function replay(job,policy,map,a,b,centre) {
  const {parts,kerf,stock,fresh} = job
  const inventory = new Map(stock.slice(1).map((n,i)=>[String.fromCharCode(66+i),n]))
  if (policy==='keep') inventory.set('A1',a)
  inventory.set('A2',b)
  for (let i=1;i<=map.buy;i++) inventory.set('New '+i,fresh)
  const ids=[], failed=[]
  let longest=0, cuts=0
  for (const board of map.rows) {
    let length = inventory.get(board.id), count=0
    assert.ok(inventory.delete(board.id))
    if (centre) assert.equal(length,board.mm)
    for (const id of board.ids) {
      ids.push(id)
      if (length!==parts[id]) {length-=kerf;count++}
      length-=parts[id]
    }
    if (length<0 || count!==board.passes) failed.push(board.id)
    if (centre) assert.equal(length,board.tail)
    longest=Math.max(longest,length)
    cuts+=count
  }
  assert.deepEqual(ids.sort(),[...parts.keys()])
  if (centre) {
    if (!b) inventory.delete('A2')
    assert.equal(inventory.size,0)
    assert.deepEqual([longest,cuts,failed],[map.longest,map.cuts,[]])
    const material = a+b+kerf+stock.slice(1).reduce((x,y)=>x+y,0)+fresh*map.buy
    const used = parts.reduce((x,y)=>x+y,0)+(cuts+1)*kerf+map.rows.reduce((x,y)=>x+y.tail,0)
    assert.equal(material,used+(policy==='keep'?0:a))
  }
  return failed
}
let fixedPlans=0, singles=0
const score = plan => [plan.buy,plan.cuts,plan.longest]
function check(job,a,b) {
  const engine=prepare(job)
  const pairs=[[a,b]]
  for(const x of [a,a-1,a+1]) for(const y of [b,b-1,b+1])
    if (x>=1 && y>=0 && x+y+job.kerf<100000 && (x!==a || y!==b)) pairs.push([x,y])
  for (const policy of ['keep','discard']) {
    const {exact,fixed,readings,savings,implied,expected}=engine.measured(a,b,policy)
    assert.equal(implied,a+job.kerf+b)
    assert.deepEqual(expected,a<=engine.max?engine.measure(a)[policy]:null)
    assert.equal(readings.length,pairs.length)
    assert.deepEqual(score(fixed[policy]),oracle(job,policy,pairs))
    fixedPlans++
    let cheaper=0
    for (const [x,y] of pairs) {
      const row=readings.find(t=>t.mm===x && t.rest===y)
      const centre=x===a && y===b
      if (centre) assert.deepEqual(row.best,exact[policy])
      assert.deepEqual(score(row.best),oracle(job,policy,[[x,y]]))
      assert.deepEqual(replay(job,policy,row.best,x,y,true),[])
      assert.deepEqual(row.failed,replay(job,policy,exact[policy],x,y,centre))
      assert.deepEqual(replay(job,policy,fixed[policy],x,y,centre),[])
      if (row.best.buy<exact[policy].buy) {assert.ok(savings.includes(row));cheaper++}
      singles++
    }
    assert.equal(savings.length,cheaper)
  }
}
const rack={stock:[1000,1000],parts:[620,590,374,374],kerf:3,fresh:1000}
const engine=prepare(rack)
for(const [x,y] of [[620,376],[620,377],[605,392],[621,377],[998,0],[99996,0],[1,99995]]) check(rack,x,y)
for(const [a,b] of [[0,4],[3,-1],[1,0.1],[2,NaN],[99996,1],[1,Infinity],[3,null]])
  assert.throws(()=>engine.measured(a,b,'keep'))
assert.throws(()=>engine.measured(620,376,'junk'))
const sample=engine.measured(620,376,'keep')
assert.deepEqual([sample.expected.buy,sample.exact.keep.buy,sample.savings.length],[0,1,3])
assert.equal(sample.readings.filter(x=>x.failed.length===0).length,3)
for (const kerf of [0,1,2,3,25]) for (const stock of [[8+kerf],[8+kerf,6]]) {
  for (const parts of [[1],[2,2],[1,3,1],[4,3,2],[5,5,4],[1,1,1]]) {
    for (let a=1;a<=8;a++) for (let b=0;b<=8;b++)
      check({stock,parts,kerf,fresh:5+kerf},a,b)
  }
}
console.log({fixedPlans,singles})
