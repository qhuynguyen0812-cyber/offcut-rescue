'use strict'
const el=id=>document.getElementById(id)
const fields=['stock','parts','kerf','fresh','actual']
const jobs={
  rack:['1000, 1000','620, 590, 374, 374',3,1000,605],
  frame:['900, 900','500, 500, 350, 350',2,900,351]
}
const boards=n=>n+' new board'+(n===1?'':'s')
const part=i=>'P'+(i+1)
let mode='keep',lastKey,engine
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
    const result=engine.measure(actual)
    el('slider').value=actual
    const {rest,keep,discard,saved}=result
    const map=result[mode],reuse=mode==='keep'
    const neighbours=[actual-1,actual,actual+1].filter(mm=>mm>=1&&mm<=engine.max).map(mm=>({
      mm,n:(mm===actual?result:engine.measure(mm))[mode].buy
    }))
    const sensitive=neighbours.some(o=>o.n!==map.buy)
    el('check').className=sensitive?'sensitive':''
    el('check').innerHTML='<div><strong>±1 mm check</strong><span>'+(sensitive?'Recheck the length. One millimetre changes the purchase.':neighbours.length===1?'Only one valid reading.':'Same purchase count at nearby lengths.')+'</span></div><div class="readings">'+neighbours.map(o=>'<div '+(o.mm===actual?'class="now"':'')+'><strong>'+o.mm+' mm</strong><span>'+o.n+' new</span></div>').join('')+'</div>'
    const first=keep.rows[0]
    el('use').setAttribute('aria-pressed',reuse)
    el('toss').setAttribute('aria-pressed',!reuse)
    el('print').disabled=false
    el('warning').hidden=true
    for(const name of ['planner','result','trials','beam']) el(name).hidden=false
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
    if(!reuse)message='Set aside the '+actual+' mm piece. Keep the remainder of board A.'
    const headline=!reuse?boards(discard.buy)+' if discarded':saved?'Save '+(saved===1?'one board':saved+' boards'):keep.buy===0?'No new board needed':boards(keep.buy)+' needed'
    el('result').className='result '+(!reuse||keep.buy?'caution':'')
    el('result').innerHTML='<div><div class="small">'+offset+' &nbsp; / &nbsp; '+(reuse?'REUSE':'DISCARD')+'</div><h3>'+headline+'</h3><p>'+message+'</p></div><div class="compare"><div>Discard A1 <strong>'+discard.buy+'</strong></div><div>Reuse A1 <strong>'+keep.buy+'</strong></div><small>New boards required</small></div>'
    el('key').innerHTML='<div><span class="label cutkey"></span>Part</div><div><span class="label upcycle"></span>From A1</div><div><span class="label loss"></span>Kerf</div><div><span class="label scrap"></span>Leftover</div><span>Lengths in mm · Shared scale</span>'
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
    for(const name of ['planner','result','trials','beam']) el(name).hidden=true
    el('print').disabled=true
    el('slider').disabled=true
    el('end').textContent=''
    el('goal').textContent=''
  }
}
function preset(name){
  fields.forEach((id,i)=>{el(id).value=jobs[name][i]})
  mode='keep'
  render()
}
el('job').addEventListener('submit',ev=>ev.preventDefault())
el('job').addEventListener('input',ev=>{
  if(ev.target===el('slider'))el('actual').value=ev.target.value
  mode='keep'
  render()
})
el('trials').addEventListener('click',e=>{
  if(e.target.dataset.mm){el('actual').value=e.target.dataset.mm;mode='keep';render()}
})
el('reset').onclick=el('rack').onclick=()=>preset('rack')
el('frame').onclick=()=>preset('frame')
el('use').onclick=()=>{mode='keep';render()}
el('toss').onclick=()=>{mode='discard';render()}
el('print').onclick=()=>window.print()
render()
