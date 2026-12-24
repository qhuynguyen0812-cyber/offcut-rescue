'use strict'
function initShopReview(download){
 const $=id=>document.getElementById(id)
 const dialog=$('workshop'),pick=$('jobFiles')
 const num=n=>n.toLocaleString('en-US')
 const mm=n=>n===null?'—':num(n)+' mm'
 let active=null,serial=0,offset=false
 function node(tag,cls,text){
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!==undefined)e.textContent=text
  return e
 }
 function explanation(r){
  switch(r.reason){
   case 'counted':return r.selected?'Final report':'Counted'
   case 'superseded':return 'Replaced by '+r.related[0]
   case 'practice':return 'Practice only'
   case 'incomplete':return 'Finish the checklist'
   case 'unknown':return 'Log source unknown'
   case 'no_log':return 'No outcome logged'
   case 'length':return 'Remeasure board A'
   case 'two_jobs':return 'Two jobs share this stock'
   case 'impossible':return 'Recheck stock or leftover length'
   case 'copy':return 'Same report as '+r.related[0]
   case 'conflict':return r.related.length===1?'Conflicts with file '+r.related[0]:'Review '+(r.related.length+1)+' versions'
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
   case 'conflict':return 'Check the original job sheet before choosing. All versions stay out until you decide.'
   case 'superseded':return 'File '+r.related[0]+' was selected for this job. Undo that choice there to review all versions again.'
   default:return 'Choose a saved Offcut Rescue JSON job up to 16 KiB. CSV files and incomplete job formats cannot be opened here.'
  }
 }
 function revisionPanel(report,r,names){
  const block=node('div','revision')
  const versions=r.selected?[r]:report.rows.filter(t=>t.group===r.group && t.source==='shop')
  if(!r.selected){
   if(report.example&&offset){
    const slip=node('div','exampleSlip')
    slip.append(node('strong','','Practice sheet · rack 607'),
     node('span','','No new boards opened. The maker measured 12 mm of usable offcut.'))
    block.append(slip)
   }
   block.append(node('h4','',versions.length+' reports for the same dimensions'))
   for(const v of versions){
    const item=node('div','revisionRow')
    const label='File '+String(v.number).padStart(2,'0')
    item.append(node('strong','',label+(v===r?' · open':'')),
     node('span','',(v.policy==='keep'?'Reuse':'Discard')+' · '+(v.locked?'fixed':'exact')+
      ' · A2 '+mm(v.rest)+' · '+v.used+' × '+mm(v.fresh)+' opened · '+
      (v.kept===null?'kept length unknown':mm(v.kept)+' kept')))
    if(v.assessment!=='counted')item.append(node('span','reasonHold',explainRow({...v,reason:v.assessment})))
    block.append(item)
   }
  }
  if(r.assessment==='counted'){
   const label='file '+String(r.number).padStart(2,'0')
   const pickVersion=node('button',r.selected?'line':'dark',r.selected?'Undo choice of '+label:'Use '+label+' as final')
   pickVersion.type='button'
   pickVersion.onclick=()=>{
    if(active!==report || $('batchCSV').disabled)return
    render(ShopReview.chooseVersion(report,r.number),names,r.number)
   }
   if(r.selected){
    block.append(node('strong','decisionResult',
     report.count+' of '+report.rows.length+' counted · '+report.matched+' matched the plan'+
     (report.measured?' · '+mm(report.retained)+' kept across '+report.measured+(report.measured===1?' log':' logs'):'')))
   }
   block.append(pickVersion)
   block.append(node('p','',r.selected?'Your selection affects this review and its CSV only.':
    'Only this version will count. You can undo the choice.'))
  }else{
   block.append(node('p','','This version cannot count. Check the reason above.'))
   const valid=versions.filter(v=>v.assessment==='counted')
   if(valid.length===1){
    const peer=valid[0].number
    const link=node('a','peerLink','Review file '+String(peer).padStart(2,'0'))
    link.href='#workshop-file-'+peer
    link.onclick=event=>{
     event.preventDefault()
     if(active!==report)return
     const row=$('batchList').children[peer-1].firstElementChild
     row.open=true
     row.querySelector('summary').focus({preventScroll:true})
     row.scrollIntoView({block:'start'})
    }
    block.append(link)
   }
  }
  return block
 }
 function render(report,names=[],focusRow=0){
  active=report
  $('batchError').hidden=true
  $('batchPanel').hidden=false
  $('batchCSV').disabled=false
  const {example,count,rows,planned,opened,retained,measured,matched}=report
  $('seeExample').hidden=example&&!offset
  $('offsetExample').hidden=example&&offset
  const difference=opened-planned
  $('batchSource').textContent=example?'Simulated · new stock':'Self-reported · new stock'
  $('filesUsed').textContent=count+' of '+rows.length+' counted'
  $('batchHeadline').textContent=!count?'No comparable jobs':difference===0?(report.over?'Equal totals, different jobs':'New stock matched in total'):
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
  const split=$('batchSplit')
  split.replaceChildren()
  split.hidden=!(report.over && report.under)
  if(!split.hidden){
   for(const [title,value] of [['Over plan',report.over],['Under plan',report.under]]){
    const half=node('div','')
    half.append(node('span','',title),node('strong','',mm(value)))
    split.append(half)
   }
  }
  $('batchMeasured').textContent=count?matched+' of '+count+(count===1?' job':' jobs')+' matched · '+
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
   if(change)li.className+=change<0?' differed under':' differed'
   const label=change?mm(Math.abs(change))+(change>0?' over plan':' under plan'):explanation(r)
   const verdict=node('span','verdict',(r.selected&&change?'Final report · ':'')+label)
   if(change)verdict.prepend(node('span','batch-live','Counted, '))
   const details=node('details','jobInfo'),summary=node('summary','jobLine')
   details.id='workshop-file-'+r.number
   summary.append(node('span','number',String(r.number).padStart(2,'0')),group,verdict)
   details.append(summary,node('p','jobWhy',explainRow(r)))
   if(example&&offset&&ok&&r.number<=2){
    details.append(node('p','jobWhy',r.number===1?
     'The fixed plan allowed for a 1 mm measuring error. At exactly 590 mm, A1 fits P2 without a trim, so the job can use one board less.':
     'The exact layout needs no new board. The log says one was opened. Ask the maker why. The report cannot establish the cause.'))
   }
   if(r.reason==='conflict'||r.selected)details.append(revisionPanel(report,r,names))
   li.append(details)
   list.append(li)
  }
  $('batchStatus').textContent=$('batchSource').textContent+'. '+$('filesUsed').textContent+'. '+$('batchHeadline').textContent
  if(focusRow){
   const details=list.children[focusRow-1].firstElementChild
   details.open=true
   const row=report.rows[focusRow-1]
   $('batchStatus').textContent=(row.selected?'Selected file '+focusRow+'. ':'Selection undone. ')+$('batchStatus').textContent
   details.querySelector('summary').focus({preventScroll:true})
   details.scrollIntoView({block:'start'})
  }else dialog.scrollTop=0
 }
 function show(example,equal=false){
  if(!dialog.open){
   // A close event can arrive after a rapid reopen.
   clearReview()
   dialog.showModal()
  }
  offset=equal
  if(example){serial++;render(ShopReview.example(equal))}
  $('batchTitle').focus({preventScroll:true})
 }
 $('sampleBatch').onclick=() => show(true)
 $('seeExample').onclick=() => show(true)
 $('offsetExample').onclick=()=>show(true,true)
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
  offset=false
  render(ShopReview.review(records),files.map(file=>file.name))
 }
 function clearReview(){
  serial++
  active=null
  pick.value=''
  $('batchCSV').disabled=true
  $('batchList').replaceChildren()
  for(const id of ['batchSource','filesUsed','batchHeadline','lengthBars','batchSplit','batchMeasured','heldCount'])$(id).replaceChildren()
  $('seeExample').hidden=false
  $('offsetExample').hidden=false
  $('batchPanel').hidden=true
  $('batchMethod').open=false
  $('batchError').hidden=true
  $('batchStatus').textContent=''
 }
 dialog.addEventListener('close',()=>{if(!dialog.open)clearReview()})
 if(location.hash==='#workshop'||location.hash==='#equal-totals')show(true,location.hash==='#equal-totals')
}
