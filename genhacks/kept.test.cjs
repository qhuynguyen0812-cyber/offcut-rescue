'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const bench=require('./outcome')
const solver=require('./solver')
const rack={stock:[1000,1000],parts:[620,590,374,374],kerf:3,fresh:1000}
const plan=(input,a,policy='keep',b=null)=>{
 const eng=solver.prepare(input)
 const row=(b==null?eng.compare(a,policy):eng.measured(a,b,policy)).exact
 const map=row[policy]
 return {...row,minimum:map.buy,minimumCuts:map.cuts,input,reuse:policy==='keep',map,
         locked:false,leftover:map.rows.reduce((n,r)=>n+r.tail,0)}
}
// Place one part at a time onto actual remnants. No subset enumeration or call
// to the planning solver. A last part may fit the end without a separating cut.
function reference(s,opened){
 const {parts,kerf,fresh,stock}=s.input
 const sizes=[s.reuse?s.actual:0,s.rest,...stock.slice(1),...Array(opened).fill(fresh)]
 let max=null
 function assign(i){
  if(i===parts.length){
   max=Math.max(max??0,sizes.reduce((x,y)=>x+y,0))
   return
  }
  const seen=new Set()
  for(let j=0;j<sizes.length;j++){
   const size=sizes[j]
   if(seen.has(size))continue
   seen.add(size)
   const cut=size===parts[i]?0:kerf
   if(size<parts[i]+cut)continue
   sizes[j]-=parts[i]+cut
   assign(i+1)
   sizes[j]=size
  }
 }
 assign(0)
 return max
}
test('starter material limit counts the first kerf once and four more cuts',()=>{
 const s=plan(rack,605)
 assert.equal(bench.capacity(s,0),27)
 assert.equal(bench.capacity(s,1),1027)
 assert.equal(bench.capacity(s,999),999027)
 for(const source of ['trial','legacy','shop']){
   for(const kept of [27,28,39,null]){
    const x=bench.describe(s,{used:0,kept,source},4)
    assert.equal(x.comparison,source==='shop'&&(kept===null||kept<=27))
    if(kept>27)assert.equal(x.status,'verify_inputs')
   }
 }
 assert.equal(bench.capacity(plan(rack,591),0),null)
 assert.equal(bench.capacity(plan(rack,605,'discard'),0),null)
})
test('a full-length exact replacement may save a cut; use its true bound',()=>{
 const s=plan({stock:[22],kerf:2,parts:[9],fresh:9},14)
 assert.equal(bench.capacity(s,0),9)
 assert.equal(bench.capacity(s,1),20)
 assert.throws(()=>bench.capacity(s,1000))
})
test('independent placement agrees on both policies, measured pairs and zero kerf',()=>{
 let count=0
 for(const kerf of [0,1,2,3]) for(const fresh of [6,9]) for(const p of [[1],[2,3],[3,1,1],[2,2,2,3],[3,2,1,2]]){
  for(const suffix of [[],[1],[4,5]]) for(const a of [1,3,6,9]) for(const b of [0,1,7,null])for(const policy of ['keep','discard']){
   const s=plan({stock:[13,...suffix],parts:p,kerf,fresh},a,policy,b)
   for(let opened=0;opened<4;opened++){
    assert.equal(bench.capacity(s,opened),reference(s,opened))
    count++
   }
  }
 }
 assert.equal(count,15360)
})
test('largest input and excess replacement supply stay bounded',()=>{
 const n=99999, input={stock:Array(8).fill(n),kerf:0,parts:Array(9).fill(n),fresh:n}
 const s=plan(input,n)
 assert.equal(bench.capacity(s,0),null)
 assert.equal(bench.capacity(s,1),0)
 assert.equal(bench.capacity(s,999),998*n)
})

