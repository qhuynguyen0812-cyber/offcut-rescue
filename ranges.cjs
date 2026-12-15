'use strict'
const assert = require('node:assert/strict')
const {prepare, purchaseFree} = require('./solver')
function probe(input, name) {
  const engine=prepare(input)
  const reuse=purchaseFree(input)
  const discard=purchaseFree(input,'discard')
  let keeps=0, saves=0
  const inside=(ranges,mm)=>ranges.some(([lo,hi])=>lo<=mm&&mm<=hi)
  for(const spans of [reuse,discard]) {
    let prev=-1
    for(const [lo,hi] of spans) {
      assert(lo>=1 && hi<=engine.max && lo<=hi && lo>prev+1)
      prev=hi
    }
  }
  for(let mm=1;mm<=engine.max;mm++){
    const plan=engine.measure(mm)
    assert.equal(inside(reuse,mm),plan.keep.buy===0)
    assert.equal(inside(discard,mm),plan.discard.buy===0)
    keeps+=Number(plan.keep.buy===0)
    saves+=Number(plan.saved>0)
  }
  if(name) console.log(name, JSON.stringify({keeps,saves,reuse,discard}))
  return engine.max
}
let total=0
for (const short of [440,540,640]) {
  const long=short+65
  const test={stock:Array(short===440?4:8).fill(1000), parts:[long,long,...Array(6).fill(short)],kerf:3,fresh:1000}
  total+=probe(test,short)
}
console.log('Three enclosure length sets:',total,'readings')

assert.throws(()=>purchaseFree({stock:[7],parts:[1],kerf:1,fresh:4},'ignore'))
assert.deepEqual(purchaseFree({stock:[99999],parts:[99999],kerf:0,fresh:99999}),[[99999,99999]])
assert.deepEqual(purchaseFree({stock:[99999],parts:[99974],kerf:25,fresh:99974}),[[99974,99974]])
assert.deepEqual(purchaseFree({stock:[7,3],parts:[3],kerf:2,fresh:3},'discard'),[[1,5]])
assert.deepEqual(purchaseFree({stock:[7],parts:[8],kerf:2,fresh:8}),[])
let seed=90125
const draw = max => ((seed=(Math.imul(1664525,seed)+1013904223)>>>0) % max)
let readings=0
for(let i=0;i<360;i++){
  const kerf=draw(6), stock=[kerf+1+draw(32),...Array.from({length:draw(4)},()=>1+draw(24))]
  const parts=Array.from({length:1+draw(6)},()=>1+draw(16))
  readings+=probe({stock,parts,kerf,fresh:22})
}
console.log('360 additional jobs:', readings, 'readings')
