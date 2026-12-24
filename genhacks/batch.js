/* Rebuild a saved first job with the same solver used by Open. A revision
   can supersede a valid report, so check for conflicts before summing. */
const ShopReview=((Offcut,BenchRecord)=>{
 'use strict'
 const sum=values=>values.reduce((a,b)=>a+b,0)
 const maxFiles=24
 const maxBytes=16384
 function inspect(obj,forBatch=false){
  if(!obj||obj.schema!=='offcut-rescue/job-1'||!obj.plan)throw Error('Choose an Offcut Rescue job file.')
  const {stock,parts,fresh,kerf,actual,rest,policy,locked}=obj.plan
  const input={stock,parts,fresh,kerf}
  if(!['keep','discard'].includes(policy)||typeof locked!=='boolean')throw Error('Unknown layout.')
  const eng=Offcut.prepare(input)
  if(parts[0]>eng.max)throw Error('The first target does not fit board A.')
  const pair=rest!==null
  const choices=pair?eng.measured(actual,rest,policy):eng.compare(actual,policy)
  if(locked&&!choices.readings.some(row=>row.failed.length))throw Error('Could not reproduce the selected layout.')
  const checked=obj.checked
  if(!Array.isArray(checked)||checked.length>parts.length||new Set(checked).size!==checked.length||
    !checked.every(id=>Number.isInteger(id)&&id>=0&&id<parts.length))throw Error('Invalid part checklist.')
  let reserved=null
  if(obj.reserved!==null){
   const second=obj.reserved
   if(locked||typeof second.fixed!=='boolean')throw Error('Invalid second job.')
   const check=Offcut.checkReservation(input,actual,choices.exact.rest,policy,second.parts,pair)
   if(second.fixed&&!check.stable)throw Error('Fixed layout missing for the second job.')
   reserved={parts:second.parts,fixed:second.fixed}
  }
  const record=BenchRecord.parse(obj.observed)
  // A readable correction with impossible amounts must still stop an
  // earlier version being counted. The editor keeps its stricter import.
  if(record&&!forBatch){
   const available=(policy==='keep'?actual:0)+choices.exact.rest+sum(stock.slice(1))+record.used*fresh
   if(available<sum(parts))throw Error('The boards used cannot cover the part lengths. Check the number opened.')
   if(record.kept!==null&&record.kept>available-sum(parts))throw Error('Leftovers exceed the material left after the parts.')
  }
  const selected=locked ? (pair ? choices.fixed : eng.fixed(actual)) : choices.exact
  const sheet={input,actual,rest:choices.exact.rest,paired:pair,reuse:policy==='keep',locked,
   map:selected[policy],keep:selected.keep,discard:selected.discard,
   minimum:choices.exact[policy].buy,minimumCuts:choices.exact[policy].cuts}
  return {job:{stock,parts,fresh,kerf,actual,rest,policy,locked,checked,record,reserved},sheet}
 }

 const sorted=a=>[...a].sort((a,b)=>a-b)
 function read(value,number) {
  const {job:j,sheet:s}=inspect(value,true)
  const r=BenchRecord.describe(s,j.record,j.checked.length,!!j.reserved)
  const mismatch=r.gap!==0
  // No shop identifiers are collected. Compare matching first-job dimensions
  // conservatively, even if someone sorted the parts or changed the policy.
  const group=JSON.stringify([j.stock[0],sorted(j.stock.slice(1)),sorted(j.parts),j.kerf,j.actual])
  const signature=JSON.stringify([s.rest,j.fresh,j.policy,j.locked,j.record,
    j.checked.length,s.map.buy,s.map.cuts,!!j.reserved,mismatch])
  const reason=r.source==='trial'?'practice':r.source==='legacy'?'unknown':
    !j.record?'no_log':r.status==='two_jobs'?'two_jobs':r.status==='remeasure'?'length':
    !r.complete?'incomplete':!r.comparison?'impossible':'counted'
  return {number,group,signature,reason,assessment:reason,policy:j.policy,locked:j.locked,source:r.source,actual:j.actual,
   fresh:j.fresh,parts:j.parts.length,planned:r.planned,used:r.used,kept:r.kept,
   checked:j.checked.length,limit:r.limit,gap:r.gap,minimum:r.minimum,rest:s.rest,kerf:j.kerf}
 }
 function review(values,example=false){
  if(!Array.isArray(values)||!values.length||values.length>maxFiles)throw Error('Select 1 to 24 saved jobs.')
  if(typeof example!=='boolean')throw Error('Unknown batch origin.')
  const rows=Array.from(values,(v,index)=>{
   try{return read(v,index+1)}
   catch{return {number:index+1,reason:'invalid'}}
  })
  const groups=new Map()
  for(const row of rows){
   if(row.source!=='shop')continue
   if(!groups.has(row.group))groups.set(row.group,[])
   groups.get(row.group).push(row)
  }
  for(const candidates of groups.values()){
   if(candidates.length<2)continue
   const first=candidates[0]
   if(candidates.some(r=>r.signature!==first.signature)){
    for(const r of candidates){r.related=candidates.map(x=>x.number).filter(n=>n!==r.number);r.reason='conflict'}
   }else if(first.reason==='counted'){
    for(const r of candidates.slice(1)){r.reason='copy';r.related=[first.number]}
   }
  }
  return totals(rows,example)
 }
 // Rebuild both sides. Equal net stock can mask two opposite departures.
 function totals(rows,example){
  const include=rows.filter(r=>r.reason==='counted')
  const differences=include.map(r=>(r.used-r.planned)*r.fresh)
  const over=sum(differences.filter(n=>n>0))
  const under=-sum(differences.filter(n=>n<0))||0
  const measured=include.filter(r=>r.kept!==null)
  const planned=include.length?sum(include.map(r=>r.planned*r.fresh)):null
  const opened=include.length?sum(include.map(r=>r.used*r.fresh)):null
  const retained=measured.length?sum(measured.map(r=>r.kept)):null
  return {example,rows,count:include.length,planned,opened,retained,over,under,measured:measured.length,
   matched:include.filter(r=>r.used===r.planned).length}
 }
 // A reviewer may select one eligible revision after checking the original
 // job sheet. No file order or timestamp is evidence of priority.
 function chooseVersion(report,number){
  if(!Number.isInteger(number))throw Error('Choose a file number.')
  const row=report.rows[number-1]
  if(!row || row.assessment!=='counted' || (row.reason!=='conflict'&&!row.selected))
    throw Error('Only a complete, consistent workshop report can be selected.')
  const group=report.rows.filter(r=>r.source==='shop'&&r.group===row.group)
  const undo=!!row.selected
  const rows=report.rows.map(r=>{
   if(!group.includes(r))return r
   const peers=group.filter(peer=>peer.number!==r.number).map(peer=>peer.number)
   const selected=!undo&&r.number===number
   return {...r,selected,related:undo||selected?peers:[number],
    reason:undo?'conflict':selected?'counted':'superseded'}
  })
  return totals(rows,report.example)
 }
 function example(offset=false){
  function job(actual,used,kept,source='shop',fresh=1000){
   return {schema:'offcut-rescue/job-1',plan:{stock:[1000,1000],parts:[620,590,374,374],
    fresh,kerf:3,actual,rest:null,policy:'keep',locked:false},checked:[0,1,2,3],
    observed:{source,used,kept},reserved:null}
  }
  if(offset){
   const fixed=job(590,0,0)
   fixed.plan.locked=true
   return review([fixed,job(605,1,20),job(607,0,12),job(607,0,28)],true)
  }
  return review([job(605,0,15),job(591,1,0),job(593,1,null,'shop',1200),
   job(605,0,15),job(620,0,22,'trial'),job(594,0,28)],true)
 }
 // No names, input strings, raw file content, or paths in the export.
 function csv(result){
  const header='batch,file_number,decision,related_files,planned_new_mm,opened_new_mm,kept_mm'
  return [header,...result.rows.map(r=>{
   const yes=r.reason==='counted'
   return [result.example?'simulated':'local',r.number,r.selected?'selected':r.reason,r.related?.join('|')||'',
    yes?r.planned*r.fresh:null,yes?r.used*r.fresh:null,yes?r.kept:null].join(',')
  })].join('\r\n')+'\r\n'
 }
 return Object.freeze({inspect,review,csv,example,chooseVersion,maxFiles,maxBytes})
})(typeof module==='undefined'?Offcut:require('./solver.js'),typeof module==='undefined'?BenchRecord:require('./outcome.js'))
if(typeof module!=='undefined')module.exports=ShopReview
