'use strict'
function initShopReview(download){
 const $=id=>document.getElementById(id)
 const dialog=$('workshop'),pick=$('jobFiles')
 const num=n=>n.toLocaleString('en-US')
 const mm=n=>n===null?'—':num(n)+' mm'
 let active=null,serial=0
 function node(tag,cls,text){
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!==undefined)e.textContent=text
  return e
 }
 function explanation(r){
  switch(r.reason){
   case 'counted':return 'Counted'
   case 'practice':return 'Practice only'
   case 'incomplete':return 'Finish the checklist'
   case 'unknown':return 'Log source unknown'
   case 'no_log':return 'No outcome logged'
   case 'length':return 'Remeasure board A'
   case 'two_jobs':return 'Two jobs share this stock'
   case 'impossible':return 'Recheck stock or leftover length'
   case 'copy':return 'Same report as '+r.related[0]
   case 'conflict':return 'Conflicts with file '+r.related.join(', ')
   default:return 'Check job format and lengths'
  }
 }
 function explainRow(r){
  switch(r.reason){
   case 'counted':return 'Planned '+r.planned+' × '+mm(r.fresh)+'. Opened '+r.used+' × '+mm(r.fresh)+'. '+
    (r.kept===null?'Kept length unknown.':mm(r.kept)+' kept.')+' Limit after saw cuts '+mm(r.limit)+'.'
   case 'practice':return 'Practice is for learning. Only measured workshop jobs enter the comparison.'
   case 'incomplete':return r.checked+' of '+r.parts+' parts checked. Finish the job, then save a new file.'
   case 'unknown':return 'This earlier log has no source label. Confirm the measurements before saving another copy.'
   case 'no_log':return 'Check every part and choose Log outcome. Save the job again after recording what you opened.'
   case 'length':return 'A1 '+mm(r.actual)+' + kerf '+mm(r.kerf)+' + A2 '+mm(r.rest)+' differs from board A by '+mm(Math.abs(r.gap))+'. Check the original length.'
   case 'two_jobs':return 'Separate the material used for each order before comparing individual jobs.'
   case 'impossible':return r.limit===null?'The parts need at least '+r.minimum+' new '+(r.minimum===1?'board':'boards')+'. This log says '+r.used+'.':
    'The log says '+mm(r.kept)+' kept. At most '+mm(r.limit)+' can remain after saw cuts. Check the measurements.'
   case 'copy':return 'These dimensions and reported quantities match file '+r.related[0]+'. For separate identical jobs, review each alone.'
   case 'conflict':return 'The same job dimensions have different reports. Select just the final file for this job.'
   default:return 'Choose a saved Offcut Rescue JSON job up to 16 KiB. CSV files and incomplete job formats cannot be opened here.'
  }
 }
 function render(report,names=[]){
  active=report
  $('batchError').hidden=true
  $('batchPanel').hidden=false
  $('batchCSV').disabled=false
  const {example,count,rows,planned,opened,retained,measured,matched}=report
  $('seeExample').hidden=example
  const difference=opened-planned
  $('batchSource').textContent=example?'Simulated · new stock':'Self-reported · new stock'
  $('filesUsed').textContent=count+' of '+rows.length+' counted'
  $('batchHeadline').textContent=!count?'No comparable jobs':difference===0?'New stock matched in total':
   mm(Math.abs(difference))+(difference>0?' more':' less')+' than planned'
  const bars=$('lengthBars')
  bars.replaceChildren()
  if(count){
   const max=Math.max(opened,planned,1)
   for(const [label,value,cls] of [['Planned',planned,'plan'],['Opened',opened,'opened']]){
    const row=node('div','stockLine '+cls),track=node('div','stockTrack'),fill=node('span')
    track.setAttribute('aria-hidden','true')
    fill.style.width=100*value/max+'%'
    track.append(fill)
    row.append(node('span','',label),track,node('b','',mm(value)))
    bars.append(row)
   }
  }
  $('batchMeasured').textContent=count?matched+' of '+count+' jobs matched · '+
   (measured?mm(retained)+' kept across '+measured+(measured===1?' log':' logs'):'Kept length unknown')+
   (measured&&measured<count?' · '+(count-measured)+' unknown':''):'See the checks below and select corrected files.'
  const list=$('batchList')
  list.replaceChildren()
  $('heldCount').textContent=(rows.length-count)+' excluded'
  for(const r of rows){
   const ok=r.reason==='counted'
   const li=node('li',ok?'counted':'held'),group=node('div','jobName')
   const name=example?'Rack · A1 '+mm(r.actual):names[r.number-1]
   group.append(node('bdi','',name.replace(/[\u202a-\u202e\u2066-\u2069]/g,'')))
   if(ok)group.append(node('span','',mm(r.fresh*r.planned)+' planned · '+mm(r.fresh*r.used)+' opened'))
   const change=ok?(r.used-r.planned)*r.fresh:0
   if(change)li.className+=' differed'
   const label=change?mm(Math.abs(change))+(change>0?' over plan':' under plan'):explanation(r)
   const verdict=node('span','verdict',label)
   if(change)verdict.prepend(node('span','batch-live','Counted, '))
   const details=node('details','jobInfo'),summary=node('summary','jobLine')
   summary.append(node('span','number',String(r.number).padStart(2,'0')),group,verdict)
   details.append(summary,node('p','jobWhy',explainRow(r)))
   li.append(details)
   list.append(li)
  }
  $('batchStatus').textContent=$('batchSource').textContent+'. '+$('filesUsed').textContent+'. '+$('batchHeadline').textContent
  dialog.scrollTop=0
 }
 function show(example){
  if(!dialog.open)dialog.showModal()
  if(example){serial++;render(ShopReview.example())}
  $('batchTitle').focus({preventScroll:true})
 }
 $('sampleBatch').onclick=() => show(true)
 $('seeExample').onclick=() => show(true)
 $('openBatch').onclick=() => show(false)
 $('pickJobs').onclick=() => pick.click()
 $('batchCSV').onclick=()=>{
  if(active)download(active.example?'offcut-simulated.csv':'offcut-workshop.csv',ShopReview.csv(active),'text/csv;charset=utf-8')
 }
 pick.onchange=async()=>{
  const files=Array.from(pick.files)
  pick.value=''
  if(!files.length)return
  const job=++serial
  const error=$('batchError')
  error.hidden=true
  if(files.length>ShopReview.maxFiles){
   $('batchCSV').disabled=!active
   $('batchStatus').textContent=''
   error.hidden=false;error.textContent='Select up to 24 files. This review is unchanged.'
   return
  }
  $('batchStatus').textContent='Checking job files…'
  $('batchCSV').disabled=true
  const records=[]
  for(const file of files){
   if(job!==serial)return
   try{records.push(file.size<=ShopReview.maxBytes?JSON.parse(await file.text()):null)}
   catch{records.push(null)}
  }
  if(job!==serial)return
  render(ShopReview.review(records),files.map(file=>file.name))
 }
 dialog.addEventListener('close',()=>{
  if(dialog.open)return
  serial++
  active=null
  pick.value=''
  $('batchCSV').disabled=true
  $('batchList').replaceChildren()
  for(const id of ['batchSource','filesUsed','batchHeadline','lengthBars','batchMeasured','heldCount'])$(id).replaceChildren()
  $('seeExample').hidden=false
  $('batchPanel').hidden=true
  $('batchMethod').open=false
  $('batchError').hidden=true
  $('batchStatus').textContent=''
 })
 if(location.hash==='#workshop')show(true)
}
