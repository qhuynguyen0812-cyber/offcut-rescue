'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const results=require('./outcome')
const solve=require('./solver').prepare
const input={stock:[1000,1000],parts:[620,590,374,374],kerf:3,fresh:1000}
const e=solve(input)
const plan=(a,policy='keep')=>{
 const row=e.compare(a,policy).exact
 const map=row[policy]
 return {...row,minimum:map.buy,input,paired:false,reuse:policy==='keep',map,locked:false,leftover:map.rows.reduce((t,r)=>t+r.tail,0)}
}
const observation={source:'shop',used:0,kept:0}
function fields(sheet,raw,checked){
 const [keys,values]=results.csv(sheet,raw,checked).split('\r\n').map(x=>x.split(','))
 assert.equal(keys.length,values.length)
 return Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
}
test('blank and explicit zero are different',()=>{
 const s=plan(605)
 const missing=fields(s,null,0),zero=fields(s,observation,4), unknown=fields(s,{...observation,kept:null},4)
 assert.equal(missing.logged_opened,'')
 assert.equal(missing.shop_minus_plan_boards,'')
 assert.equal(zero.logged_opened,'0')
 assert.equal(zero.logged_kept_mm,'0')
 assert.equal(zero.shop_minus_plan_boards,'0')
 assert.equal(zero.model_discard_new,'1')
 assert.equal(unknown.logged_kept_mm,'')
})
test('never credit a trial, unverified older file or reopened record',()=>{
 const s=plan(605)
 for(const source of ['trial','legacy','shop'])for(let i=0;i<=4;i++){
  const r=fields(s,{...observation,source},i)
  assert.equal(r.usable_shop_report,source==='shop'&&i===4?'yes':'no')
  if(i!==4)assert.equal(r.log_status,'reopened')
 }
 assert.equal(results.parse({used:0,kept:12}).source,'legacy')
})
test('malformed source and non-numeric values cannot appear in a CSV',()=>{
 for(const source of ['=1+1','__proto__','constructor',{},1,null,'',false,['shop']]){
  assert.throws(()=>results.parse({...observation,source}))
 }
 for(const used of [-1,1.1,1000,undefined,'1',null,NaN,Infinity])assert.throws(()=>results.parse({...observation,used}))
 for(const kept of [-1,2.1,1e10,'=A1',Infinity])assert.throws(()=>results.parse({...observation,kept}))
})
test('alternative model gap is never attributed to real-world use',()=>{
 const s=plan(605)
 assert.equal(results.describe(s,observation,4).modelGap,1)
 assert.equal(results.describe(s,observation,4).delta,0)
 assert.equal(fields(s,{...observation,used:1},4).shop_minus_plan_boards,'1')
 assert.equal(fields(plan(591),observation,4).log_status,'verify_inputs')
 assert.equal(fields(plan(591),observation,4).shop_minus_plan_boards,'')
})
test('exact stock minimum applies to fixed layouts too',()=>{
 const x=plan(590)
 const locked={...x,locked:true,map:{...x.map,buy:1}}
 const row=fields(locked,observation,4)
 assert.equal(row.usable_shop_report,'yes')
 assert.equal(row.shop_minus_plan_boards,'-1')
})
test('one row per report across 997 first cuts in either policy',()=>{
 for(let a=1;a<=997;a++)for(const policy of ['keep','discard']){
  const s=plan(a,policy),t=fields(s,{...observation,used:s.map.buy},4)
  assert.equal(t.model_selected_new,String(s.map.buy))
  assert.equal(t.shop_minus_plan_boards,'0')
  assert.equal(t.usable_shop_report,'yes')
  assert.equal(t.a1_mm,String(a))
  assert.equal(t.a2_mm,String(997-a))
  assert.equal(fields(s,{...observation,source:'trial'},4).usable_shop_report,'no')
 }
})