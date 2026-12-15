'use strict'
const el=id=>document.getElementById(id)
const fields=['stock','parts','kerf','fresh','actual']
const jobs={
  rack:['1000, 1000','620, 590, 374, 374',3,1000,605],
  frame:['900, 900','500, 500, 350, 350',2,900,351]
}
const boards=n=>n+' new board'+(n===1?'':'s')
const part=i=>'P'+(i+1)
let mode='keep',lastKey,engine,locked=false

function showMoves(actual, sheet, savings, parts) {
  const detail = el('moves')
  detail.open = false
  detail.hidden = locked || !savings.length
  el('movesBody').replaceChildren()
  if (detail.hidden) return
  const origin = (map,i) => map.rows.find(board=>board.ids.includes(i)).id
  for (const {mm,rest,best} of savings) {
    const box = document.createElement('table')
    const caption = box.createCaption()
    caption.textContent = 'If A1 is '+mm+' mm and A2 is '+rest+' mm'
    const header = box.createTHead().insertRow()
    for (const value of ['Part',actual+' mm',mm+' mm']) {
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

function showCheck(readings, exact, fixed, actual, savings, parts) {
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
  showMoves(actual, exact, savings, parts)
  el('check').className = (fails || review) && !locked ? 'sensitive' : ''
  el('checkText').textContent = desc
  el('checkTitle').textContent = title
  el('numbers').innerHTML = readings.map(row=>{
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
function render(){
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
    el('slider').disabled=false
    el('slider').max=engine.max
    el('end').textContent=engine.max+' mm'
    el('actual').max=engine.max
    el('goal').textContent='Aim '+parts[0]+' mm'
    const {exact, readings, savings}=engine.compare(actual,mode)
    el('slider').value=actual
    const needsPlan=readings.some(row=>row.failed.length)
    const fixed=needsPlan ? engine.fixed(actual) : null
    if (!needsPlan) locked=false
    if (fixed && engine.audit(actual,fixed[mode]).some(row=>row.failed.length))
      throw Error('Layout check failed. Verify the measurements before continuing.')
    const {rest,keep,discard,saved}=locked ? fixed : exact
    const map=(locked ? fixed : exact)[mode],reuse=mode==='keep'
    showCheck(readings,exact[mode],fixed?.[mode],actual,savings,parts)
    el('recheck').setAttribute('aria-pressed',actual===591 && reuse)
    el('boundary').hidden = key!==JSON.stringify([[1000,1000],[620,590,374,374],3,1000])
    el('boundary').setAttribute('aria-pressed',actual===751 && reuse)
    const first=keep.rows[0]
    el('use').setAttribute('aria-pressed',reuse)
    el('toss').setAttribute('aria-pressed',!reuse)
    el('print').disabled=false
    el('warning').hidden=true
    for(const name of ['planner','result','trials','beam','case']) el(name).hidden=false
    el('beam').innerHTML='<div class="tags"><span>A1 · '+actual+'</span><span>A2 · '+rest+'</span></div><div class="beam"><i style="width:'+actual/stock[0]*100+'%"></i><i style="width:'+rest/stock[0]*100+'%"></i></div>'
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
    const total=sum(stock)+map.buy*fresh, leftover=sum(map.rows.map(b=>b.tail))
    const check=sum(parts)+(map.cuts+1)*kerf+leftover+(reuse?0:actual)
    if(total!==check) throw Error('Length check failed. Reload the example.')
    el('total').textContent=boards(map.buy)+' · '+map.cuts+' more cut'+(map.cuts===1?'':'s')+' · '+map.longest+' mm longest leftover'
    el('ledger').textContent='Length check in mm ('+kerf+' per cut) · '+total+' in = '+sum(parts)+' parts + '+((map.cuts+1)*kerf)+' kerf (first cut included) + '+leftover+' left'+(reuse?'':' + '+actual+' discarded')
  }catch(err){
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
  fields.forEach((id,i)=>{el(id).value=jobs[name][i]})
  mode='keep'
  locked=false
  render()
}
el('job').addEventListener('submit',ev=>ev.preventDefault())
el('job').addEventListener('input',ev=>{
  if(ev.target===el('slider'))el('actual').value=ev.target.value
  mode='keep'
  locked=false
  render()
})
el('trials').addEventListener('click',e=>{
  if(e.target.dataset.mm){el('actual').value=e.target.dataset.mm;mode='keep';locked=false;render()}
})
el('reset').onclick=el('rack').onclick=()=>preset('rack')
el('frame').onclick=()=>preset('frame')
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
el('print').onclick=()=>window.print()
render()
