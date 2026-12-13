const assert=require('node:assert/strict')
const {prepare,fit}=require('./solver')
const rack={stock:[1000,1000],parts:[620,590,374,374],fresh:1000,kerf:3}
const solve=prepare(rack).measure
for (const actual of [590,591,592,593,605,620,621,622,623,624]) {
  const r=solve(actual)
  console.log(actual,r.keep.buy,r.discard.buy,r.keep.rows.map(row=>[row.id,row.ids.join('+'),row.tail].join('/')).join(' '))
}
assert.deepEqual([590,591,592,593,605,620,621,622,623,624].map(i=>solve(i).keep.buy),[0,1,1,0,0,0,1,1,0,1])
assert.equal(prepare({stock:[900,900],parts:[500,500,350,350],kerf:2,fresh:900}).measure(500).keep.rows[0].ids[0],0)
assert.equal(solve(605).saved,1)
assert.equal(solve(605).keep.rows[0].ids[0],1)
assert.deepEqual(fit(100,97,2,3),{cuts:1,tail:0})
assert.equal(fit(100,98,1,3),null)
assert.deepEqual(fit(100,97,1,3),{cuts:1,tail:0})
assert.throws(()=>solve(998))
assert.throws(()=>solve(0))
for(const patch of [{parts:[]},{stock:[2]},{parts:[998]},{parts:[1.5]},{kerf:-2},{fresh:NaN},{stock:[0]},{parts:Array(10).fill(1)}]) assert.throws(()=>prepare({...rack,...patch}))
// Independent oracle. Place one piece at a time, explicitly cutting
// from each physical remainder. There are no subset masks or DP here.
function brute(boards,parts,k,fresh,cut=0,buy=0,best=[Infinity,Infinity,Infinity]) {
  if(buy>best[0]||buy===best[0]&&cut>best[1]) return best
  if(!parts.length) {
    const neg=-Math.max(0,...boards)
    return buy<best[0]||cut<best[1]||neg<best[2]?[buy,cut,neg]:best
  }
  const [item,...rest]=parts
  for(let j=0;j<=boards.length;j++) {
    const newBoard=j===boards.length
    const len=newBoard?fresh:boards[j], pass=Number(len!==item)
    const left=len-item-pass*k
    if(left<0)continue
    const next=boards.slice()
    next[j]=left
    best=brute(next,rest,k,fresh,cut+pass,buy+Number(newBoard),best)
  }
  return best
}
let seed=817, count=0
const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n
for(let i=0;i<700;i++) {
  const kerf=rand(5),fresh=24+rand(10),stock=Array.from({length:1+rand(3)},()=>8+rand(26))
  const parts=Array.from({length:1+rand(5)},()=>1+rand(fresh-kerf))
  const sample={parts,stock,kerf,fresh}
  const actual=1+rand(stock[0]-kerf)
  const r=prepare(sample).measure(actual)
  for(const [kind,boards] of [['keep',[actual,r.rest,...stock.slice(1)]],['discard',[r.rest,...stock.slice(1)]]]) {
    const p=r[kind]
    const expected=brute(boards,parts,kerf,fresh)
    assert.deepEqual([p.buy,p.cuts,-p.longest],expected,JSON.stringify({sample,actual,kind}))
    assert.deepEqual(p.rows.flatMap(r=>r.ids).sort(),parts.map((_,j)=>j))
    for(const row of p.rows) {
      assert.equal(row.mm,row.ids.reduce((sum,j)=>sum+parts[j],0)+row.passes*kerf+row.tail)
      assert.ok(row.tail>=0)
    }
    assert.equal(p.rows.filter(b=>b.id.startsWith('New')).length,p.buy)
    assert.ok(r.saved>=0)
    count++
  }
}
console.log(count,'plans matched exhaustive physical simulation.')
