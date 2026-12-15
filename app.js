'use strict'
const el=id=>document.getElementById(id)
const fields=['stock','parts','kerf','fresh','actual']
const jobs={
  kit:['1000, 1000, 1000, 1000','505, 505, 440, 440, 440, 440, 440, 440',3,1000,441],
  rack:['1000, 1000','620, 590, 374, 374',3,1000,605],
  frame:['900, 900','500, 500, 350, 350',2,900,351]
}
const boards=n=>n+' new board'+(n===1?'':'s')
const part=i=>'P'+(i+1)
let mode='keep',lastKey,engine,locked=false

let paired=false
function showMoves(actual, sheet, savings, parts, centre) {
  const detail = el('moves')
  detail.open = false
  detail.hidden = locked || !savings.length
  el('movesBody').replaceChildren()
  if (detail.hidden) return
  detail.querySelector('summary').textContent = paired ? 'Compare cheaper layouts · A1 / A2 in mm' : 'Compare part assignments'
  const origin = (map,i) => map.rows.find(board=>board.ids.includes(i)).id
  for (const {mm,rest,best} of savings) {
    const box = document.createElement('table')
    const caption = box.createCaption()
    caption.textContent = 'If A1 is '+mm+' mm and A2 is '+rest+' mm'
    const header = box.createTHead().insertRow()
    for (const value of ['Part',paired ? actual+' / '+centre : actual+' mm',paired ? mm+' / '+rest : mm+' mm']) {
      const cell = document.createElement('th')
      cell.scope = 'col'
      cell.textContent = value
      header.append(cell)
    }
    const body = box.createTBody()
    function line(label,before,after) {
      const row = body.insertRow()
      const key = document.createElement('th')
      key.scope = 'row'
      key.textContent = label
      row.append(key)
      row.insertCell().textContent = before
      row.insertCell().textContent = after
      if (before!==after) row.className = 'changed'
    }
    parts.forEach((value,i)=>line(part(i)+' · '+value+' mm',origin(sheet,i),origin(best,i)))
    line('New boards',sheet.buy,best.buy)
    line('Cuts left',sheet.cuts,best.cuts)
    el('movesBody').append(box)
  }
}

function showGrid(readings, actual, rest, fixed) {
  const axes = key => [...new Set(readings.map(row=>row[key]))]
  const columns = axes('rest')
  const table = document.createElement('table')
  table.createCaption().textContent = 'A1 down · A2 across · mm. '+(locked ? 'Fixed purchase' : 'Best purchase')+' and fit of this sheet.'
  const head = table.createTHead().insertRow()
  function label(row,value,scope) {
    const cell = document.createElement('th')
    cell.textContent=value
    cell.scope=scope
    row.append(cell)
  }
  label(head,'A1 / A2','col')
  for (const b of columns) label(head,b,'col')
  const body = table.createTBody()
  for (const a of axes('mm')) {
    const tr = body.insertRow()
    label(tr,a,'row')
    for (const b of columns) {
      const cell=tr.insertCell()
      const row=readings.find(t=>t.mm===a && t.rest===b)
      if (!row) {cell.textContent='Out of range';continue}
      const now=a===actual && b===rest
      if (now) cell.setAttribute('aria-current','true')
      const fits=locked || !row.failed.length
      cell.className=fits?'fits':'miss'
      const count=locked ? fixed.buy : row.best.buy
      const detail=document.createElement('span')
      detail.textContent=fits ? 'Fits' : 'Replan '+row.failed.join(' + ')
      cell.append((now?'Here · ':'')+count+' new',detail)
    }
  }
  el('matrix').replaceChildren(table)
}
function showCheck(readings, exact, fixed, actual, savings, parts, rest) {
  const fails = readings.some(row=>row.failed.length)
  const sameCount = readings.every(row=>row.best.buy===exact.buy)
  const review = savings.length > 0 && !locked
  const title = locked ? 'One layout for ±1 mm' : review ? 'Remeasure before buying' : '±1 mm check'
  const desc = readings.length===1 ? 'Only one valid reading.'
    : locked ? 'Same parts and cut counts at every reading. Leftovers shown at '+actual+' mm.'
    : review ? (fails ? 'The map changes. ' : 'This sheet still fits. ')+
      'A different layout needs fewer boards if A1 measures '+savings.map(row=>row.mm).join(' or ')+' mm. Check A2 too.'
    : fails ? (sameCount ? 'Same purchase count, but the map changes.' : 'A 1 mm change affects purchases. Recheck the length.')
    : 'This layout fits all shown readings.'
  showMoves(actual, exact, savings, parts, rest)
  el('matrix').hidden=!paired
  el('numbers').hidden=paired
  el('check').className = (fails || review) && !locked ? 'sensitive' : ''
  el('checkText').textContent = desc
  el('checkTitle').textContent = title
  if (paired) {
    const fits = locked ? readings.length : readings.filter(row=>!row.failed.length).length
    const cheaper = review ? ' Remeasure before buying. '+savings.length+' of these pairs need fewer boards.' : ''
    el('checkTitle').textContent = locked ? 'One layout for both pieces' : 'Two measurements · ±1 mm each'
    el('checkText').textContent = 'This sheet fits '+fits+' of '+readings.length+' pairs.'+cheaper
    showGrid(readings,actual,rest,fixed)
  } else el('numbers').innerHTML = readings.map(row=>{
    const report = locked || !row.failed.length ? 'Fits' : 'Replan '+row.failed.join(' + ')
    const count = locked ? fixed.buy : row.best.buy
    return '<div class="'+(row.mm===actual?'now':'')+'"><strong>'+row.mm+' mm</strong>'+
      '<span>'+(review ? 'Best · ' : '')+count+' new</span><small>'+report+'</small></div>'
  }).join('')
  el('switcher').hidden = !fails
  if (!fails) return
  const buy = fixed.buy - exact.buy, cuts = fixed.cuts - exact.cuts
  const cost = buy ? buy+' more board'+(buy===1?'':'s') : 'Same board count'
  const work = cuts ? Math.abs(cuts)+(cuts>0?' more':' fewer')+' cut'+(Math.abs(cuts)===1?'':'s') : 'same cut count'
  el('cost').textContent = (locked?'Compared with the exact plan':'One layout for all readings')+' · '+cost+', '+work+'.'
  el('lock').textContent = locked ? 'Back to exact plan' : 'Use one layout'
}
function parseList(id){
  const list=el(id).value.split(',').map(s=>s.trim())
  if(!list.every(s=>/^\d+$/.test(s))) throw Error('Use whole millimetres separated by commas in '+(id==='stock'?'boards.':'parts.'))
  return list.map(Number)
}
// Exact first-job measurements only. A measured A2 makes the split independent.
let rangeCache = {key:null}
function showRanges(input, actual, isKit, buy) {
  const panel = el('windows')
  panel.hidden = paired || locked
  if (panel.hidden) return
  const key = JSON.stringify([input,mode])
  if (rangeCache.key !== key) rangeCache = {key, spans:Offcut.purchaseFree(input,mode)}
  const spans=rangeCache.spans
  const max=input.stock[0]-input.kerf
  const count=spans.reduce((n,[a,b])=>n+b-a+1,0)
  const inside=spans.some(([a,b])=>a<=actual&&actual<=b)
  if (inside !== (buy===0)) throw Error('The measurement check disagrees with the layout.')
  el('rangeTitle').textContent='Which readings avoid a purchase?'
  el('rangeCount').textContent=(mode==='keep'?'Reuse A1':'Discard A1')+' · '+count+' of '+max+' whole-mm readings'
  el('rangeFit').textContent=actual+' mm · '+(inside?'Fits existing stock':'Needs extra stock')
  el('exampleSource').hidden=!isKit
  el('kitTrials').hidden=!isKit
  for (const button of el('kitTrials').querySelectorAll('button')) {
    button.setAttribute('aria-pressed',String(Number(button.dataset.kit)===actual))
  }
  const band=el('rail')
  band.replaceChildren()
  const list=el('spans')
  list.replaceChildren()
  for (const [a,b] of spans) {
    const segment=document.createElement('span')
    segment.style.left=100*(a-1)/max+'%'
    segment.style.width=100*(b-a+1)/max+'%'
    band.append(segment)
    const label=document.createElement('span')
    label.textContent=a===b?String(a):a+'–'+b
    if (a<=actual && actual<=b) label.className='contains'
    list.append(label)
  }
  if (!count) list.textContent='No reading fits this stock.'
  const mark=document.createElement('i')
  mark.style.left=100*(actual-.5)/max+'%'
  band.append(mark)
  el('rangeEnd').textContent=max+' mm'
}

function render(){
  reserveFixed=false
  try {
    const stock=parseList('stock'),parts=parseList('parts')
    const kerf=el('kerf').valueAsNumber, fresh=el('fresh').valueAsNumber
    const actual=el('actual').valueAsNumber
    const key=JSON.stringify([stock,parts,kerf,fresh])
    if(key!==lastKey){
      engine=Offcut.prepare({stock,parts,kerf,fresh})
      lastKey=key
    }
    if(parts[0] > engine.max) throw Error('Put a part first that fits board A with room for the first cut.')
    el('second').disabled=false
    el('secondRow').hidden=!paired
    el('second').setAttribute('aria-expanded',paired)
    el('second').textContent=paired ? 'Calculate A2 instead' : 'I measured A2 too'
    el('basis').hidden=true
    el('slider').hidden=el('slider').nextElementSibling.hidden=paired
    el('slider').disabled=false
    el('slider').max=engine.max
    el('end').textContent=engine.max+' mm'
    el('actual').max=paired ? 99999-kerf : engine.max
    el('goal').textContent='Aim '+parts[0]+' mm'
    if (paired && !el('a2').value) throw Error('Enter the measured length of A2 or choose Calculate A2 instead.')
    const result=paired ? engine.measured(actual,el('a2').valueAsNumber,mode) : engine.compare(actual,mode)
    const {exact, readings, savings}=result
    const firstLength=paired ? result.implied : stock[0]
    if (paired) {
      const delta=firstLength-stock[0]
      const before=result.expected
      const comparison=before && delta ? ' With A2 calculated at '+(engine.max-actual)+' mm: '+boards(before.buy)+'. Using measured A2: '+boards(exact[mode].buy)+' (exact layout).' : ''
      el('basis').className=delta?'discrepancy':''
      el('basis').textContent=actual+' + '+kerf+' kerf + '+exact.rest+' = '+firstLength+' mm.'+
        (delta ? ' Board A was listed at '+stock[0]+' mm. Recheck both pieces and kerf.' : ' Matches board A.')+comparison
      const oldA2=before?.rows.find(row=>row.id==='A2' && row.ids.length)
      if (oldA2 && delta) {
        const lengths=oldA2.ids.map(id=>parts[id])
        const used=lengths.reduce((a,b)=>a+b,0)
        const room=exact.rest-used-(lengths.length-1)*kerf
        if (room>0 && room<kerf)
          el('basis').textContent+=' The original A2 parts ('+lengths.join(' + ')+
            ' mm) leave only '+room+' mm for a '+kerf+' mm final cut.'
        if (room<0)
          el('basis').textContent+=' A2 is '+(-room)+' mm too short for its original parts.'
      }
      el('basis').hidden=false
    }
    el('slider').value=actual
    const needsPlan=readings.some(row=>row.failed.length)
    const fixed=paired ? result.fixed : needsPlan ? engine.fixed(actual) : null
    if (!needsPlan) locked=false
    if (!paired && fixed && engine.audit(actual,fixed[mode]).some(row=>row.failed.length))
      throw Error('Layout check failed. Verify the measurements before continuing.')
    const {rest,keep,discard,saved}=locked ? fixed : exact
    const map=(locked ? fixed : exact)[mode],reuse=mode==='keep'
    showCheck(readings,exact[mode],fixed?.[mode],actual,savings,parts,rest)
    el('recheck').setAttribute('aria-pressed',actual===591 && reuse)
    const isRack=key===JSON.stringify([[1000,1000],[620,590,374,374],3,1000])
    const isKit=key===JSON.stringify([[1000,1000,1000,1000],[505,505,440,440,440,440,440,440],3,1000])
    showRanges({stock,parts,kerf,fresh},actual,isKit && reuse,map.buy)
    el('boundary').hidden = paired || !isRack
    el('mismatch').hidden = !isRack || paired
    el('boundary').setAttribute('aria-pressed',actual===751 && reuse)
    const first=keep.rows[0]
    el('use').setAttribute('aria-pressed',reuse)
    el('toss').setAttribute('aria-pressed',!reuse)
    el('print').disabled=false
    el('warning').hidden=true
    for(const name of ['planner','result','trials','beam','case']) el(name).hidden=false
    el('beam').innerHTML='<div class="tags"><span>A1 · '+actual+'</span><span>A2 · '+rest+'</span></div><div class="beam"><i style="width:'+actual/firstLength*100+'%"></i><i style="width:'+rest/firstLength*100+'%"></i></div>'
    const diff=parts[0]-actual
    const offset=diff?Math.abs(diff)+' mm '+(diff>0?'short':'over'):'On target'
    const trial=parts.filter(v=>v<parts[0]).sort((a,b)=>b-a)[0]||parts[0]
    const samples=Array.from(new Set([trial,trial+1,trial+kerf,parts[0]])).filter(v=>v<=engine.max)
    const trialKey=samples.join()
    if(el('trials').dataset.set!==trialKey){
      el('trials').dataset.set=trialKey
      el('trials').innerHTML='<span>Try</span>'+samples.map(v=>'<button type="button" data-mm="'+v+'">'+v+' mm</button>').join('')
    }
    for(const b of el('trials').querySelectorAll('button')) b.setAttribute('aria-pressed',Number(b.dataset.mm)===actual)
    const near=parts.filter(v=>actual>v&&actual-v<kerf).sort((a,b)=>b-a)[0]
    let message=first.ids.length?'A1 becomes '+first.ids.map(i=>part(i)+' ('+parts[i]+' mm)').join(' + ')+'.'+(first.ids.indexOf(0)<0?' Find P1 on '+keep.rows.find(b=>b.ids.includes(0)).id+'.':''):'A1 stays intact for a future job.'
    if(near) message+=' A '+(actual-near)+' mm trim to '+near+' is narrower than the '+kerf+' mm kerf.'
    if(!reuse)message='Set aside the '+actual+' mm piece.'+(rest?' Keep the remainder of board A.':'')
    if(locked)message+=' This plan keeps the same layout across the readings below.'
    else if(savings.length)message+=' Remeasure before buying. See the comparison below.'
    const headline=!reuse?boards(discard.buy)+' if discarded':saved?'Save '+(saved===1?'one board':saved+' boards'):keep.buy===0?'No new board needed':boards(keep.buy)+' needed'
    el('result').className='result '+(!reuse||keep.buy?'caution':'')
    el('result').innerHTML='<div><div class="small">'+offset+' &nbsp; / &nbsp; '+(reuse?'REUSE':'DISCARD')+(locked?' · ±1 MM':'')+'</div><h3>'+headline+'</h3><p>'+message+'</p></div><div class="compare"><div>Discard A1 <strong>'+discard.buy+'</strong></div><div>Reuse A1 <strong>'+keep.buy+'</strong></div><small>New boards required</small></div>'
    el('key').innerHTML='<div><span class="label cutkey"></span>Part</div><div><span class="label upcycle"></span>From A1</div><div><span class="label loss"></span>Kerf</div><div><span class="label scrap"></span>Leftover</div><span>Lengths in mm · Shared scale</span>'
    el('case').hidden = el('boundary').hidden
    el('caseNote').hidden = actual!==751 || !reuse
    const scale=Math.max(...map.rows.map(b=>b.mm))
    el('rows').innerHTML=map.rows.map(b=>{
      let bars='',notes=[]
      for(const [j,id] of b.ids.entries()){
        const v=parts[id],txt=part(id)+' · '+v
        bars+='<span class="piece '+(b.id==='A1'?'reclaim':'')+'" style="width:'+v/scale*100+'%">'+(v/scale>.20?txt:'')+'</span>'
        notes.push(part(id)+' ('+v+')')
        if(j<b.passes)bars+='<span class="loss" style="width:'+kerf/scale*100+'%"></span>'
      }
      if(b.tail) bars+='<span class="scrap" style="width:'+b.tail/scale*100+'%">'+(b.tail/scale>.20?b.tail:'')+'</span>'
      const detail=notes.length?notes.join(' + ')+' · '+b.passes+' cut'+(b.passes===1?'':'s')+' · '+b.tail+' left':'Unused · '+b.tail+' left'
      return '<div class="row"><div class="code">'+b.id+' <small>'+b.mm+'</small></div><div><div class="track" aria-hidden="true">'+bars+'</div><div class="note">'+detail+'</div></div></div>'
    }).join('')
    const sum=a=>a.reduce((m,n)=>m+n,0)
    const total=firstLength+sum(stock.slice(1))+map.buy*fresh, leftover=sum(map.rows.map(b=>b.tail))
    const check=sum(parts)+(map.cuts+1)*kerf+leftover+(reuse?0:actual)
    if(total!==check) throw Error('Length check failed. Reload the example.')
    el('total').textContent=boards(map.buy)+' · '+map.cuts+' more cut'+(map.cuts===1?'':'s')+' · '+map.longest+' mm longest leftover'
    el('ledger').textContent='Length check in mm ('+kerf+' per cut) · '+total+' in = '+sum(parts)+' parts + '+((map.cuts+1)*kerf)+' kerf (first cut included) + '+leftover+' left'+(reuse?'':' + '+actual+' discarded')
    reserveInput={input:{stock,parts,kerf,fresh},actual,rest,policy:mode}
    el('reserve').hidden=false
    planAhead()
  }catch(err){
    reserveInput=null
    el('reserve').hidden=true
    el('reserveSheet').hidden=true
    el('basis').hidden=true
    el('second').disabled=!paired
    el('mismatch').hidden=true
    el('warning').textContent=err.message
    el('warning').hidden=false
    for(const name of ['planner','result','trials','beam','case']) el(name).hidden=true
    el('print').disabled=true
    el('slider').disabled=true
    el('end').textContent=''
    el('goal').textContent=''
  }
}
function preset(name){
  el('windows').open=name==='kit'
  paired=false
  el('reserve').open=false
  el('later').value='350, 400'
  fields.forEach((id,i)=>{el(id).value=jobs[name][i]})
  mode='keep'
  locked=false
  render()
}
el('job').addEventListener('submit',ev=>ev.preventDefault())
el('job').addEventListener('input',ev=>{
  if(ev.target===el('slider'))el('actual').value=ev.target.value
  locked=false
  render()
})
el('trials').addEventListener('click',e=>{
  if(e.target.dataset.mm){el('actual').value=e.target.dataset.mm;locked=false;render()}
})
el('reset').onclick=el('rack').onclick=()=>preset('rack')
el('frame').onclick=()=>preset('frame')
function loadKit(){
  preset('kit')
  el('windows').scrollIntoView({block:'center'})
  el('rangeTitle').focus({preventScroll:true})
}
el('kit').onclick=loadKit
el('kitTrials').onclick=event=>{
  if (!event.target.dataset.kit) return
  el('actual').value=event.target.dataset.kit
  locked=false
  render()
}
el('use').onclick=()=>{mode='keep';locked=false;render()}
el('toss').onclick=()=>{mode='discard';locked=false;render()}
el('recheck').onclick=()=>{
  el('actual').value=591
  mode='keep'
  locked=false
  render()
  el('moves').open=true
  el('check').scrollIntoView({block:'center'})
  el('moves').querySelector('summary').focus({preventScroll:true})
}
el('boundary').onclick=()=>{
  el('actual').value=751
  mode='keep'
  locked=false
  render()
  el('check').scrollIntoView({block:'center'})
  el('lock').focus({preventScroll:true})
}
el('lock').onclick=()=>{locked=!locked;render()}
function secondMode(enabled,mm) {
  paired=enabled
  locked=false
  el('a2').value=enabled ? mm : ''
  render()
  if (enabled && !el('secondRow').hidden) {
    el('a2').focus({preventScroll:true})
    el('a2').select()
  }
}
el('second').onclick=()=>{
  secondMode(!paired,'')
}
function mismatch() {
  preset('rack')
  el('actual').value=620
  secondMode(true,376)
  el('basis').scrollIntoView({block:'start'})
  el('basis').focus({preventScroll:true})
}
el('mismatch').onclick=mismatch

// This comparison never replaces the single-job sheet or its sensitivity checks.
let reserveInput, reserveFixed=false
function planAhead() {
  const region=el('reserve'), note=el('futureNote'), sheet=el('reserveSheet')
  sheet.hidden=true
  note.textContent=''
  if (!region.open || !reserveInput) return
  if (locked) {
    note.textContent='Return to the exact plan above to compare two jobs. The fixed layout is still selected.'
    return
  }
  try {
    const {input,actual,rest,policy}=reserveInput
    const {parts,stock,kerf,fresh}=input
    const later=parseList('later')
    const {exact,stable,readings}=Offcut.checkReservation(input,actual,rest,policy,later,paired)
    const {first,second,saved}=exact
    const safe=reserveFixed && !!stable
    const {joint,rows}=safe ? stable : exact
    const fitCount=readings.filter(r=>!r.failed.length).length
    const across=readings.length
    const grid=el('jobChecks')
    grid.classList.toggle('risk',!!stable && !safe)
    const scope=paired?'A1 and A2 vary independently':'A2 follows A1'
    el('reserveMode').textContent=safe?'one layout · ±1 mm':'exact lengths in mm'
    el('jobTitle').textContent='Both jobs · ±1 mm · '+scope
    const problems=readings.filter(r=>r.failed.length)
    const causes=problems.flatMap(r=>r.failed.map(f=>f.job))
    const stage=causes.length && causes.every(v=>v===2) ? ' Job one still fits. Check the stock saved for job two.' : ''
    const text=safe?'This layout fits all '+across+' readings. Check actual tails before the next job.':
      'This layout fits '+fitCount+' of '+across+' readings.'+stage
    el('jobSummary').textContent=text
    // Explain the first failing stage using the same full-kerf rule as fit().
    function explain({board,job,length}) {
      const row=exact.rows.find(b=>b.id===board)
      const ids=job===1?row.early:row.late
      const lengths=job===1?parts:later
      const needed=ids.reduce((mm,i)=>mm+lengths[i],0)+(ids.length-1)*kerf
      const gap=length-needed
      const why=gap<0 ? -gap+' mm short' :
        gap>0 && gap<kerf ? gap+' mm trim needs '+kerf+' mm' :
        gap===0 ? 'exact fit drops a cut' : 'needs another cut'
      return 'Job '+job+' · '+board+' has '+length+' mm ('+why+')'
    }
    const labels=readings.map(r=>{
      const failed=safe?[]:r.failed
      const label=failed.map(explain).join(', ')
      return '<div class="'+(label?'miss':'pass')+'"><b>'+r.a+' / '+r.b+'</b><span>'+
        (label?'Replan '+label:'Fits')+'</span></div>'
    })
    el('jobReadings').innerHTML=labels.join('')
    el('reserveSwitch').hidden=!stable
    if (stable) {
      const delta=stable.joint.cuts-exact.joint.cuts
      const count=delta===0?'same cut count':Math.abs(delta)+(delta>0?' more':' fewer')+' cut'+(Math.abs(delta)===1?'':'s')
      const more=stable.joint.buy-exact.joint.buy
      const purchases=more===0?'Same board count':Math.abs(more)+(more>0?' more':' fewer')+' board'+(Math.abs(more)===1?'':'s')
      el('jobTrade').textContent=purchases+', '+count+' for one layout across all readings.'
      el('reserveLock').textContent=safe?'Show exact lengths':'Use one layout for both jobs'
    }
    const discrepancy=actual+kerf+rest-stock[0]
    el('jobMismatch').hidden=!discrepancy
    el('jobMismatch').textContent=discrepancy?'Recheck board A. The measured pieces and kerf total '+
      (actual+kerf+rest)+' mm, versus '+stock[0]+' mm listed.':''
    const sum=values=>values.reduce((a,b)=>a+b,0)
    const stockIn=actual+kerf+rest+sum(stock.slice(1))+joint.buy*fresh
    const waste=policy==='keep'?0:actual
    const loss=(joint.cuts+1)*kerf, left=sum(rows.map(b=>b.two.tail))
    if (stockIn!==sum(parts)+sum(later)+loss+left+waste)
      throw Error('Combined length check failed.')
    el('reserveInput').textContent=(policy==='keep'?'Reuse':'Discard')+' A1 · A1 '+actual+' / A2 '+rest+
      ' · Kerf '+kerf+' · New board '+fresh+' · First job '+parts.join(', ')+' · Second job '+later.join(', ')
    const option=(label,now,after,cuts)=>'<div><b>'+label+'</b><strong>'+boards(now+after)+
      '</strong>'+now+' now + '+after+' later · '+cuts+' more cut'+(cuts===1?'':'s')+'</div>'
    el('choices').innerHTML=(safe ?
      option('Exact reservation',exact.joint.now,exact.joint.buy-exact.joint.now,exact.joint.cuts) :
      option('Follow first sheet',first.buy,second.buy,first.cuts+second.cuts))+
      option(safe?'One layout · ±1 mm':'Reserve stock',joint.now,joint.buy-joint.now,joint.cuts)
    const before=first.rows.filter(b=>b.tail).map(b=>b.id+' ('+b.tail+')')
    const hold=rows.filter(b=>!b.future && b.late.length).map(b=>b.id+' ('+b.one.tail+')')
    el('difference').textContent='First sheet leaves '+(before.join(', ')||'no material')+
      '. '+(hold.length?'Reserve '+hold.join(', ')+' for job two.':'Job two uses only new boards.')
    if (safe) el('difference').textContent=hold.length?'At the entered lengths, reserve '+hold.join(', ')+' for job two.':'Job two uses only new boards.'
    if (!safe && saved && later.length===2) {
      const candidates=first.rows.filter(b=>later.some(v=>Offcut.fit(b.tail,v,1,kerf)))
      const need=sum(later)+kerf
      if (candidates.length===1 && candidates[0].tail<need &&
          later.every(v=>Offcut.fit(candidates[0].tail,v,1,kerf))) {
        el('difference').textContent+=' On the first sheet, only '+candidates[0].id+' fits either part alone. Together they need at least '+
          later[0]+' + '+kerf+' + '+later[1]+' = '+need+' mm.'
      }
    }
    const line=(values,ids,label,cuts)=>ids.length?ids.map(i=>label+(i+1)+' · '+values[i]).join(' + ')+
      '<small>'+cuts+' cut'+(cuts===1?'':'s')+'</small>':'—'
    el('reserveRows').innerHTML=rows.map(b=>{
      const keep=b.future?'Buy later':b.late.length?'<b>'+b.one.tail+'</b>':'—'
      return '<tr><th scope="row">'+b.id+'<small>'+b.mm+' mm</small></th><td data-label="First job">'+
        line(parts,b.early,'P',b.one.cuts)+'</td><td data-label="Set aside">'+keep+
        '</td><td data-label="Second job">'+line(later,b.late,'Q',b.two.cuts)+
        '</td><td data-label="Left">'+b.two.tail+'</td></tr>'
    }).join('')
    el('reserveCheck').textContent='Length check · '+stockIn+' in = '+sum(parts)+' first job + '+sum(later)+
      ' second job + '+loss+' kerf (first cut included) + '+left+' left'+(waste?' + '+waste+' discarded':'')
    note.textContent=safe?'One layout for both jobs · '+boards(joint.buy)+'.':saved?'Buy '+saved+' fewer board'+(saved===1?'':'s')+' across both jobs.':'Both plans buy the same number of boards.'
    if (!safe && stable && saved) {
      note.textContent='At the entered lengths, save '+saved+' board'+(saved===1?'':'s')+'. Recheck before buying.'
    }
    sheet.hidden=false
  } catch (error) {
    note.textContent=error.message
  }
}
function twoJobs(mm=745) {
  preset('rack')
  el('actual').value=mm
  el('later').value='350, 400'
  el('reserve').open=true
  render()
  el('reserve').scrollIntoView({block:'start'})
  el('reserve').querySelector('summary').focus({preventScroll:true})
}
el('reserve').addEventListener('toggle',planAhead)
el('later').addEventListener('input',()=>{reserveFixed=false;planAhead()})
el('reserveLock').onclick=()=>{reserveFixed=!reserveFixed;planAhead()}
el('exampleJobs').onclick=()=>twoJobs()
el('tightJobs').onclick=()=>twoJobs(727)
el('edgeJobs').onclick=()=>twoJobs(753)
el('printBoth').onclick=()=>{
  if(el('reserveSheet').hidden) return
  document.body.classList.add('bothJobs')
  window.print()
}
window.addEventListener('afterprint',()=>document.body.classList.remove('bothJobs'))
el('twoJobs').onclick=()=>twoJobs()
el('print').onclick=()=>{document.body.classList.remove('bothJobs');window.print()}
if (location.hash==='#enclosure') loadKit()
else if (location.hash==='#two-pieces') mismatch()
else if (location.hash==='#two-jobs') twoJobs()
else if (location.hash==='#tail-727') twoJobs(727)
else if (location.hash==='#tail-753') twoJobs(753)
else render()
