'use strict'
const bench=(()=>{
 const $=id=>document.getElementById(id)
 const fmt=n=>Number(n).toLocaleString('en-US')
 const plural=(n,s)=>n+' '+s+(n===1?'':'s')
 const money=n=>plural(n,'new board')
 const sum=xs=>xs.reduce((a,b)=>a+b,0)
 const titleFor=x=>{
  if(!x)return 'Custom job'
  const {stock,parts,kerf,fresh}=x.input
  const signature=JSON.stringify([stock,parts,kerf,fresh])
  for(const [id,label] of [['rack','Display rack'],['frame','Picture frame'],['kit','Enclosure']]){
   const [a,b,c,d]=jobs[id]
   const list=s=>s.split(',').map(Number)
   if(signature===JSON.stringify([list(a),list(b),c,d])) return label
  }
  return 'Custom job'
 }
 const key=x=>JSON.stringify([x.input.stock,x.input.parts,x.input.kerf,x.input.fresh,x.actual,x.paired?x.rest:null,x.reuse,x.locked])
 const memory=new Map()
 const mobile=matchMedia('(max-width: 820px)')
 let curr=null,task=null,activeRow=0,watch,paintRequest=0,selectedName=''
 function create(tag,cls='',txt){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(txt!==undefined)node.textContent=txt
  return node
 }
 function status(msg,error=false){
  const n=$('status')
  n.textContent=msg
  n.hidden=!msg
  n.className=error?'error':''
 }
 function goHome(){
  document.body.classList.remove('editing')
  if($('examples').open)$('examples').close()
  if(mobile.matches)$('setup').open=false
  window.scrollTo({top:0,behavior:'instant'})
  $('actual').focus({preventScroll:true})
 }
 function enterEdit(){
  document.body.classList.add('editing')
  if($('examples').open)$('examples').close()
  $('setup').open=true
  $('stock').focus({preventScroll:true})
  $('stock').select()
  $('setup').scrollIntoView({block:'nearest'})
 }
 function focusRisk(){
  $('riskTitle').focus({preventScroll:true})
  $('tolerance').scrollIntoView({block:'start'})
 }
 function head(x){
  const {input,actual,map,keep,discard,saved,diff,rest,locked,readings,savings,reuse,firstLength,paired}=x
  const {parts,stock,kerf,fresh}=input
  const name=titleFor(x)
  $('title').textContent=name
  $('source').textContent=selectedName?'Opened file':name==='Custom job'?'Your lengths':'Example'
  document.title=name+' · Offcut Rescue'
  $('goal').textContent='Target '+fmt(parts[0])+' mm'
  $('delta').textContent=diff===0?'On target':fmt(Math.abs(diff))+' mm '+(diff>0?'short':'over')
  $('delta').className=diff===0?'exact':''
  $('a2Calculated').textContent='A2 · '+fmt(rest)+' mm'
  $('actual').classList.toggle('wide',actual>999)
  $('minus').disabled=actual<=1
  $('plus').disabled=actual>=(paired?99999-kerf-rest:stock[0]-kerf)
  $('ruler').hidden=paired
  $('trials').hidden=paired
  $('beam').innerHTML='<div class="measurebar"><i></i></div>'
  $('ruler').style.setProperty('--percent',100*(actual-1)/Math.max(1,stock[0]-kerf-1)+'%')
  const label=$('trials').querySelector('span')
  label.textContent='Try'
  const demo=x.isRack&&!paired&&reuse&&x.input.kerf===3&&!locked
  $('demoBreak').hidden=!demo
  label.hidden=demo
  for(const b of $('trials').querySelectorAll('button')){
   b.textContent=b.dataset.mm
   b.setAttribute('aria-label','Try '+b.dataset.mm+' mm')
  }
  const arr=map.rows.find(b=>b.id==='A1')?.ids||[]
  const origin=map.rows.find(b=>b.ids.includes(0)).id
  const shift=arr.length?arr.map(id=>'P'+(id+1)+' ('+fmt(parts[id])+' mm)').join(' and '):''
  const totalNew=map.buy
  const saving=saved>0
  let headline=reuse?(saving?(saved===1?'One fewer board':saved+' fewer boards'):totalNew===0?'No new board needed':money(totalNew)+' needed')
     :(!totalNew?'No new board needed':money(totalNew)+' needed')
  let msg=reuse?(arr.length?'Use A1 for '+shift+'.'+(!arr.includes(0)?' Take P1 from '+origin+'.':''):'Keep A1 intact. The other pieces cover this job.')
    :'Set aside the '+fmt(actual)+' mm piece.'+(rest?' A2 stays in the plan.':'')+(saving?' Reusing A1 would save '+(saved===1?'one board.':plural(saved,'board')+'.'):'')
  if(reuse && !arr.length && map.buy)msg='This layout leaves A1 whole. P1 comes from '+origin+'.'
  if(reuse && x.near && !arr.length)msg='Trimming '+(actual-x.near)+' mm from A1 would leave too little space for a '+kerf+' mm cut.'
  if(reuse&&!paired&&x.isRack&&kerf===3&&!locked){
   if(actual===590)msg='A1 fits P2 exactly. No cut is needed on that piece. Take P1 from B.'
   if(actual===591||actual===592)msg='There '+(actual===591?'is only 1 mm':'are only 2 mm')+' to trim for P2. The blade needs 3 mm.'
   if(actual===593)msg='A1 fits P2 after one cut. The blade takes the last 3 mm.'
  }
  if(locked)msg+=' The layout covers the ±1 mm readings.'
  $('result').innerHTML='<div class="answer"><h2>'+headline+'</h2><p>'+msg+'</p></div>'+
   '<div class="compare" aria-label="Estimated new boards"><span>New boards</span>'+
   '<div class="'+(reuse?'on':'')+'">Reuse A1 <b>'+keep.buy+'</b></div>'+
   '<div class="'+(!reuse?'on':'')+'">Discard A1 <b>'+discard.buy+'</b></div></div>'
  $('map').classList.toggle('discarding',!reuse)
  $('map').classList.toggle('buying',totalNew>0)
  $('map').classList.toggle('many',map.rows.length>4)
  const different=firstLength!==stock[0]
  const risk=!locked && (savings.length>0||readings.some(r=>r.failed.length))
  $('sensitive').hidden=!(different||risk)
  if(different||risk){
   $('alertSummary').textContent=different?'Measured pieces and kerf differ from board A by '+fmt(Math.abs(firstLength-stock[0]))+' mm. Check both lengths.':
   savings.length?'Remeasure before buying. A 1 mm difference could save a board.':
   readings.some(r=>r.best.buy!==map.buy)?'A 1 mm difference can change the shopping list.':'A 1 mm difference can change the layout.'
  }
  $('source').classList.toggle('compact',name==='Custom job'||!!selectedName)
  $('printHeader').textContent='Offcut Rescue   /   '+name+'   ·   '+(reuse?'Reuse':'Discard')+' A1   ·   '+$('source').textContent
 }
 function paper(x){
  const {actual,rest,input,map,paired,locked}=x
  const {parts,stock,kerf,fresh}=input
  const root=$('paperMap')
  root.replaceChildren()
  const ceiling=Math.max(1,...map.rows.map(r=>r.mm))
  const meta=create('div','paperMeta')
  meta.append(create('strong','',locked?'Fixed layout for ±1 mm':'Plan at entered lengths'))
  meta.append(create('span','','A1 '+fmt(actual)+'  /  A2 '+fmt(rest)+(paired?' measured':' calculated')+'  /  Kerf '+kerf+'  /  New board '+fmt(fresh)+' mm'))
  root.append(meta,create('div','paperStock','Stock in mm   '+stock.map((s,i)=>String.fromCharCode(65+i)+' '+fmt(s)).join('  ·  ')))
  const caption=create('div','paperLine')
  for(const s of ['Board · mm','Cut map   /   Shared scale','Left · mm'])caption.append(create('b','',s))
  root.append(caption)
  const ns='http://www.w3.org/2000/svg'
  const el=(name,attrs,text)=>{
   const e=document.createElementNS(ns,name)
   for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v))
   if(text!==undefined)e.textContent=text
   return e
  }
  for(const [i,r] of map.rows.entries()){
   const line=create('div','paperLine')
   const w=476,units=w/ceiling,total=r.mm*units
   const svg=el('svg',{viewBox:'0 0 478 21',width:478,height:21})
   const pattern=el('pattern',{id:'offcutHatch'+i,width:6,height:6,patternUnits:'userSpaceOnUse'})
   pattern.append(el('path',{d:'M-1 1L1 -1M0 6L6 0M5 7L7 5',stroke:'#879a8a','stroke-width':1}))
   const defs=el('defs',{})
   defs.append(pattern);svg.append(defs)
   const fill=r.id==='A1'?'#ffd398':'#f6e8ca'
   let pos=1
   for(const [j,id] of r.ids.entries()){
    const size=parts[id]*units
    svg.append(el('rect',{x:pos,y:1.5,width:size,height:18,fill}))
    const label='P'+(id+1)
    if(size>20)svg.append(el('text',{x:pos+size/2,y:14.5,'text-anchor':'middle',fill:'#192e25','font-family':'Geist Mono, monospace','font-weight':650,'font-size':11},size>76?label+' · '+parts[id]:label))
    pos+=size
    if(j<r.passes){
     const gap=kerf*units
     svg.append(el('path',{d:'M'+(pos+gap/2)+' 1v19',stroke:'#172e25','stroke-width':Math.max(.9,gap)}))
     pos+=gap
    }
   }
   if(r.tail)svg.append(el('rect',{x:pos,y:1.5,width:r.tail*units,height:18,fill:'url(#offcutHatch'+i+')'}))
   if(!r.ids.length&&total>76){
    svg.append(el('rect',{x:2,y:2,width:55,height:17,fill:'#ffffff'}),el('text',{x:5,y:14.4,'font-size':11,fill:'#314639'},'Unused'))
   }
   svg.append(el('rect',{x:1,y:1.5,width:total,height:18,stroke:'#304739','stroke-width':1,fill:'none'}))
   line.append(create('span','',r.id+' · '+fmt(r.mm)),svg,create('span','',fmt(r.tail)))
   root.append(line)
  }
  root.append(create('div','paperFoot','Hatching marks leftover stock. Thin marks indicate cuts. Read dimensions from the list, never from the print scale.'))
  root.classList.toggle('largePlan',map.rows.length>8)
 }
 function mapRows(x,root,wide=false){
  const {map,input}=x
  root.replaceChildren()
  // Keep the ruler aligned with every board, including the inspection view.
  const width=Math.max(...map.rows.map(row=>fmt(row.tail).length))
  root.classList.toggle('longTail',width>4)
  const top=create('div','tier ticks')
  top.append(create('span','','mm'),create('canvas'),create('span','','Left'))
  top.setAttribute('aria-hidden','true')
  root.append(top)
  for(const [i,b] of map.rows.entries()){
   const btn=create('button','tier plank'+(b.id==='A1'?' rescued':''))
   btn.setAttribute('type','button')
   if(wide)btn.setAttribute('aria-pressed',String(activeRow===i))
   const label=create('span','sourceLabel',b.id)
   label.append(create('small','',fmt(b.mm)))
   const canvas=create('canvas')
   canvas.setAttribute('aria-hidden','true')
   const alt=b.ids.map(j=>'P'+(j+1)+' '+input.parts[j]+' mm').join(', ')||'Unused'
   btn.setAttribute('aria-label',b.id+' · '+b.mm+' mm · '+alt+' · '+b.tail+' mm left. Inspect board')
   btn.append(label,canvas,create('span','tail',fmt(b.tail)))
   btn.addEventListener('click',()=>inspect(i,wide))
   root.append(btn)
  }
 }
 function paint(){
  if(!curr)return
  const largest=Math.max(...curr.map.rows.map(b=>b.mm))
  for(const root of [$('art'),$('wideArt')]){
   if(root===$('wideArt')&&!$('magnify').open)continue
   const layers=root.querySelectorAll('canvas')
   if(layers.length!==curr.map.rows.length+1)continue
   Timber.ruler(layers[0],largest)
   curr.map.rows.forEach((b,i)=>Timber.draw(layers[i+1],b,i+(curr.reuse?0:1),curr))
  }
 }
 function schedule(){
  cancelAnimationFrame(paintRequest)
  paintRequest=requestAnimationFrame(paint)
 }
 function inspect(i,fromDialog=false){
  if(!curr)return
  const {map,input}=curr, row=map.rows[i]
  if(!row)return
  activeRow=i
  if(!fromDialog){
   mapRows(curr,$('wideArt'),true)
   const group=$('boardButtons')
   group.replaceChildren()
   map.rows.forEach((b,j)=>{
    const btn=create('button','',b.id)
    btn.onclick=()=>inspect(j,true)
    group.append(btn)
   })
   $('magnify').showModal()
   $('magnify').scrollTop=0
  }
  for(const area of ['wideArt','boardButtons'])$(area).querySelectorAll('button').forEach((n,j)=>n.setAttribute('aria-pressed',String(i===j)))
  $('inspectTitle').textContent='Board '+row.id+' · '+fmt(row.mm)+' mm'
  const detail=$('detail')
  detail.replaceChildren()
  let left=row.mm
  const {kerf,parts}=input
  const list=create('ol')
  row.ids.forEach((id,index)=>{
   const cut=index<row.passes
   left-=parts[id]+(cut?kerf:0)
   list.append(create('li','', 'P'+(id+1)+' · '+fmt(parts[id])+' mm'+(cut?' + '+kerf+' mm kerf. '+fmt(left)+' mm remains.':' fits the remaining length exactly. No additional cut.')))
  })
  if(row.ids.length)detail.append(list)
  else detail.append(create('p','','Leave this board intact.'))
  const length=sum(row.ids.map(id=>parts[id]))
  detail.append(create('p','formula',fmt(row.mm)+' mm = '+fmt(length)+' in parts + '+fmt(row.passes*kerf)+' kerf + '+fmt(row.tail)+' left'))
  detail.append(create('p','hint','Lengths run along the boards. Cut markers are widened for visibility. Verify dimensions and practical clearances independently.'))
  paint()
 }
 function cutRows(x){
  const {map,input}=x
  const rows=[]
  for(const b of map.rows){
   let left=b.mm
   b.ids.forEach((id,j)=>{
    const loss=j<b.passes?input.kerf:0
    left-=input.parts[id]+loss
    rows.push({id,name:'P'+(id+1),mm:input.parts[id],source:b.id,board:b.mm,after:left,cut:j<b.passes,kerf:loss,order:j+1})
   })
   if(left!==b.tail)throw Error('Cut order does not match the solver.')
  }
  if(new Set(rows.map(t=>t.id)).size!==input.parts.length)throw Error('Part list is incomplete.')
  return rows
 }
 function progress(){
  if(!curr)return
  const rows=task.rows, count=task.done.size
  const pending=rows.filter(r=>r.cut&&!task.done.has(r.id)).length
  $('total').textContent=money(curr.map.buy)+' · '+plural(pending,'cut')+' remaining'
  $('count').textContent=count+' / '+rows.length
  $('progress').firstElementChild.style.width=100*count/rows.length+'%'
  const next=rows.find(row=>!task.done.has(row.id))
  $('next').textContent=next?'Next unchecked · '+next.name+' from '+next.source:'All parts checked. Verify actual stock used.'
  $('record').disabled=!!next
  $('record').firstChild.nodeValue=task.record?'Edit record ':'Log outcome '
  $('record').title=next?'Check each completed part to log an outcome':'Record the boards you actually used'
  const result=BenchRecord.describe(curr,task.record,count)
  const summary=$('reportText')
  const states={
   not_logged:'No workshop result logged', reopened:'Checklist reopened · log on hold',
   verify_inputs:'Check quantities before comparing', self_reported:'One self-reported job',
   trial:'Practice · excluded from workshop data', legacy:'Source unknown · kept separate'
  }
  $('logState').textContent=states[result.status]
  summary.replaceChildren()
  $('reportText').hidden=!task.record
  if(task.record){
   const {used,kept}=task.record
   summary.dataset.kind=result.status
   const badge=next?'Checklist reopened · '+result.title:result.title
   summary.append(create('strong','summary-title',badge))
   const grid=create('div','bench-pair')
   const metric=(title,value)=>{
    const col=create('div')
    col.append(create('span','',title),create('b','',String(value)))
    grid.append(col)
   }
   metric('Plan · new boards',result.planned)
   metric((result.source==='trial'?'Trial':result.source==='legacy'?'Log':'Shop')+' · opened',used)
   const d=result.delta
   const detail=d===0?'Board count matched the plan.':plural(Math.abs(d),'board')+(d>0?' more':' fewer')+' than planned.'
   const message=next?'Finish the checklist before comparing counts.':
    result.limit===null?'The entered stock needs at least '+money(result.minimum)+'. Check the lengths and number opened.':
    !result.plausible?'At most '+fmt(result.limit)+' mm could remain after the cuts. Check this record.':
    detail
   const leftover=kept===null?'Kept length unknown.':fmt(kept)+' mm kept for later.'
   summary.append(grid,create('p','',message+' '+leftover))
   summary.append(create('div','hint',result.source==='trial'?'Practice only. Choose Save job to keep this example.':
    result.source==='legacy'?'This file predates source labels. No inference about the workshop is made.':
    'The other plan is an estimate. Choose Save job to keep this record.'))
  }
 }
 function list(x){
  $('rows').replaceChildren()
  for(const row of task.rows){
   const wrap=create('label','partLine'+(row.source==='A1'?' rescued':''))
   const chk=create('input')
   chk.type='checkbox';chk.checked=task.done.has(row.id)
   chk.setAttribute('aria-label','Check '+row.name+' · '+row.mm+' mm from '+row.source)
   const name=create('span','partID')
   name.append(chk,create('span','boxmark'),row.name)
   const value=create('span','partLength',fmt(row.mm)+' mm')
   const src=create('span','partSource',row.source)
   const left=create('span','partRemain',row.cut?fmt(row.after)+' left':'Exact fit')
   left.title=row.cut?row.kerf+' mm kerf already deducted':'No further cut'
   wrap.append(name,value,src,left)
   chk.onchange=()=>{
    if(chk.checked)task.done.add(row.id)
    else task.done.delete(row.id)
    progress()
   }
   $('rows').append(wrap)
  }
  progress()
 }
 function material(x){
  const {input,total,leftover,partsTotal,map,actual,reuse,firstLength,keep,discard,saved}=x
  const kerf=(map.cuts+1)*input.kerf
  const segs=[['Parts',partsTotal,'part'],['Kerf',kerf,'loss'],['Left over',leftover,'rem']]
  if(!reuse)segs.push(['Discarded',actual,'drop'])
  if(sum(segs.map(r=>r[1]))!==total)throw Error('Length check failed.')
  const ledger=$('ledger')
  ledger.replaceChildren(create('span','',fmt(total)+' in'))
  for(const [i,[label,num]] of segs.entries()){
   const term=create('span','',(i?' + ':' = ')+fmt(num)+' '+(label==='Left over'?'left':label.toLowerCase()))
   ledger.append(term)
  }
  const line=create('div','distribution')
  line.setAttribute('aria-hidden','true')
  for(const [,v,cls] of segs){
   const n=create('span',cls);n.style.width=v/total*100+'%';line.append(n)
  }
  $('balance').replaceChildren(line,create('p','hint','Includes '+input.kerf+' mm lost on the first cut. The longest piece left measures '+fmt(map.longest)+' mm.'))
  const rows=[
   ['Fresh stock',keep.buy*input.fresh,discard.buy*input.fresh],
   ['Saw loss',(keep.cuts+1)*input.kerf,(discard.cuts+1)*input.kerf],
   ['Set aside as waste',0,actual],
   ['Remaining stock',sum(keep.rows.map(b=>b.tail)),sum(discard.rows.map(b=>b.tail))]
  ]
  const table=create('table')
  table.innerHTML='<thead><tr><th scope="col">Length in mm</th><th scope="col">Reuse A1</th><th scope="col">Discard A1</th></tr></thead><tbody>'+
   rows.map(([title,a,b])=>'<tr><th scope="row">'+title+'</th><td>'+fmt(a)+'</td><td>'+fmt(b)+'</td></tr>').join('')+'</tbody>'
  const msg=saved?'Reuse needs '+fmt(saved*input.fresh)+' mm less new stock. Both plans may leave usable material, so that is not a measure of waste prevented.':
    'Both plans open the same number of new boards. Saw loss and the amount left may still change.'
  $('impactTable').replaceChildren(table,create('p','',msg),create('p','hint','The discard scenario treats A1 as waste. Actual outcomes depend on what the workshop keeps and uses again. No field trial is implied.'))
 }
 function draw(x){
  const last=curr
  curr=x
  document.body.classList.toggle('noPlan',!x)
  $('info').disabled=!x
  if(!x){$('printHeader').textContent='';$('paperMap').replaceChildren()}
  for(const id of ['save','print','csv','exportOutcome','walk','minus','plus'])$(id).disabled=!x
  if(!x){
   $('delta').textContent='';$('a2Calculated').textContent=''
   $('demoBreak').hidden=true
   $('ruler').hidden=true
   $('source').classList.add('compact')
   $('title').textContent='Edit lengths';$('source').textContent='Check input'
   if($('setup').contains(document.activeElement))$('setup').open=true
   return
  }
  const id=key(x)
  if(!memory.has(id)){
   if(memory.size>60){
    for(const [k,v] of memory)if(!v.done.size&&!v.record){memory.delete(k);break}
   }
   memory.set(id,{rows:cutRows(x),done:new Set(),record:null})
  }
  task=memory.get(id)
  head(x)
  mapRows(x,$('art'))
  paper(x)
  document.querySelector('main').dataset.paper=$('printHeader').textContent
  list(x);material(x);schedule()
  if(last&&key(last)!==id&&memory.get(key(last))?.done.size){
   status('Checklist changed with the plan. Return to the same measurements and layout in this tab to recover your checks.')
  }
 }
 function config(){
  return {stock:curr.input.stock,parts:curr.input.parts,fresh:curr.input.fresh,kerf:curr.input.kerf,
   actual:curr.actual,rest:curr.paired?curr.rest:null,policy:curr.reuse?'keep':'discard',locked:curr.locked}
 }
 function serialize(){
  const later=$('later').value
  const secondPlan=$('reserve').open && !$('reserveSheet').hidden
  const reserved=secondPlan?{parts:later.split(',').map(Number),fixed:reserveFixed}:null
  return {schema:'offcut-rescue/job-1',plan:config(),checked:[...task.done].sort((a,b)=>a-b),observed:task.record,reserved}
 }
 function validateLog(log){return BenchRecord.parse(log)}
 function decode(obj){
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
  const record=validateLog(obj.observed)
  if(record){
   const available=(policy==='keep'?actual:0)+choices.exact.rest+sum(stock.slice(1))+record.used*fresh
   if(available<sum(parts))throw Error('The boards used cannot cover the part lengths. Check the number opened.')
   if(record.kept!==null&&record.kept>available-sum(parts))throw Error('Leftovers exceed the material left after the parts.')
  }
  return {stock,parts,fresh,kerf,actual,rest,policy,locked,checked,record,reserved}
 }
 function importJob(v){
  fields.forEach(id=>$(id).value=Array.isArray(v[id])?v[id].join(', '):v[id])
  paired=v.rest!==null
  $('a2').value=paired?v.rest:''
  $('windows').open=false
  $('reserve').open=!!v.reserved
  $('later').value=v.reserved?v.reserved.parts.join(', '):'350, 400'
  mode=v.policy;locked=v.locked;selectedName='local'
  render()
  if(!curr)throw Error('Could not calculate that job.')
  task.done=new Set(v.checked);task.record=v.record
  if(v.reserved){reserveFixed=v.reserved.fixed;planAhead()}
  list(curr);goHome()
  status('Opened on this device. Recalculated the map and restored '+plural(task.done.size,'check')+'.')
 }
 function download(name,body,type){
  const link=create('a')
  const url=URL.createObjectURL(new Blob([body],{type}))
  link.download=name;link.href=url
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 function stem(){return 'offcut-'+titleFor(curr).toLowerCase().replaceAll(' ','-')+'-'+curr.actual+'mm-'+(curr.reuse?'reuse':'discard')+(locked?'-fixed':'')}
 function save(){
  if(!curr)return
  const file=serialize()
  try{
   decode(file)
   download(stem()+'.json',JSON.stringify(file,null,2),'application/json')
   status('Job file prepared for download. It holds the selected plan and checklist.'+($('reserve').open&&!file.reserved?' The incomplete second job is excluded.':''))
  }catch(e){status(e.message,true)}
 }
 function csv(){
  if(!curr)return
  const out=[['Plan','Source','Source_mm','Sequence','Part','Length_mm','Cut','Kerf_mm','Remaining_mm','Checked','A1_mm','A2_mm','A2_basis','New_boards','Layout']]
  for(const r of task.rows)out.push([curr.reuse?'Reuse':'Discard',r.source,r.board,r.order,r.name,r.mm,r.cut?'yes':'no',r.kerf,r.after,task.done.has(r.id)?'yes':'no',curr.actual,curr.rest,paired?'measured':'calculated',curr.map.buy,locked?'fixed':'exact'])
  download(stem()+'.csv',out.map(r=>r.join(',')).join('\r\n')+'\r\n','text/csv;charset=utf-8')
 }
 // A one-part view of the same first-job checklist, scoped to the current layout.
 let cursor=0
 function drawReview(){
  if(!$('review').open||!curr||!task||cursor>=task.rows.length)return
  const row=task.rows[cursor]
  const index=curr.map.rows.findIndex(b=>b.id===row.source)
  const board=curr.map.rows[index]
  Timber.draw($('currentBoard'),board,index+(curr.reuse?0:1),{map:{rows:[board]},input:curr.input},false,row.id)
 }
 function numberLine(label,n,strong=false){
  const line=create('div',strong?'after':'')
  line.append(create('span','',label),create('b','',fmt(n)+' mm'))
  return line
 }
 function reviewAt(index,announce=true){
  const rows=task.rows
  const all=task.done.size===rows.length
  cursor=Math.max(0,Math.min(index,rows.length-(all?0:1)))
  const row=rows[cursor],summary=!row
  $('reviewSummary').hidden=!summary
  $('reviewMain').hidden=summary
  $('reviewNote').hidden=summary
  $('prevPart').disabled=cursor===0
  $('nextPart').disabled=cursor>=rows.length-1
  $('reviewContext').textContent=titleFor(curr)+' · '+(curr.reuse?'Reuse A1':'Discard A1')+' · '+task.done.size+' of '+rows.length+' checked'
  const select=$('partDots').children
  rows.forEach((p,i)=>{
   const done=task.done.has(p.id)
   select[i].setAttribute('aria-current',i===cursor?'step':'false')
   select[i].setAttribute('aria-label',p.name+', '+p.mm+' mm, '+(done?'checked':'unchecked'))
   select[i].classList.toggle('verified',done)
   select[i].textContent=(done?'✓ ':'')+p.name
  })
  const mark=$('checkPart')
  if(summary){
   $('reviewBody').scrollTop=0
   $('reviewTotals').textContent=plural(rows.length,'part')+' checked on the first sheet. Planned purchases for that sheet total '+money(curr.map.buy)+'.'
   mark.textContent='Back to cut list'
   $('reviewMessage').textContent='All parts checked.'
   return
  }
  const done=task.done.has(row.id)
  const before=row.mm+row.kerf+row.after
  $('reviewID').textContent=row.name+' · '+row.source
  $('reviewStatus').textContent=done?'✓ Checked':'Part '+(cursor+1)+' of '+rows.length
  $('targetLength').replaceChildren(document.createTextNode(fmt(row.mm)),create('small','',' mm'))
  const onBoard=curr.map.rows.find(b=>b.id===row.source).ids.length
  $('fromBoard').textContent='Board '+row.source+' \u00b7 '+fmt(row.board)+' mm'+(onBoard>1?' \u00b7 piece '+row.order+' of '+onBoard:'')
  $('reviewNumbers').replaceChildren(numberLine('Before this part',before),
   numberLine(row.cut?'Blade loss':'Exact fit · no cut',row.kerf),
   numberLine('Left on this board',row.after,true))
  $('reviewNote').textContent=!$('reserveSheet').hidden&&$('reserve').open?
   'First job only. For two jobs, use the separate combined plan.':
   'Check the measured length. Drawing not to scale.'
  mark.textContent=done?'Uncheck '+row.name:'Check '+row.name+' ✓'
  if(announce)$('reviewMessage').textContent=row.name+', '+row.mm+' millimetres, board '+row.source+', '+(done?'checked.':'unchecked.')+' '+row.after+' millimetres left.'
  drawReview()
 }
 function startReview(){
  if(!curr)return
  const index=task.rows.findIndex(r=>!task.done.has(r.id))
  const box=$('review')
  $('partDots').replaceChildren()
  task.rows.forEach((r,i)=>{
   const btn=create('button','')
   btn.type='button';btn.onclick=()=>reviewAt(i)
   $('partDots').append(btn)
  })
  box.showModal()
  reviewAt(index===-1?0:index)
  box.scrollTop=0
  $('reviewBody').scrollTop=0
  $('checkPart').focus({preventScroll:true})
 }
 function initReview(){
  $('walk').onclick=startReview
  $('prevPart').onclick=()=>reviewAt(cursor-1)
  $('nextPart').onclick=()=>reviewAt(cursor+1)
  $('review').addEventListener('close',()=>{$('reviewMessage').textContent=''})
  $('review').addEventListener('keydown',event=>{
   if(event.altKey||event.ctrlKey||event.metaKey)return
   if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
    event.preventDefault()
    reviewAt(cursor+(event.key==='ArrowRight'?1:-1))
    if(document.activeElement.disabled||document.activeElement.parentElement===$('partDots')){
     ($('partDots').children[cursor]||$('checkPart')).focus()
    }
   }
  })
  let previous=-1, advanced=-Infinity
  $('checkPart').addEventListener('keydown',e=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault()})
  $('checkPart').onclick=event=>{
   if(event.detail>1&&cursor!==previous&&cursor<task.rows.length&&event.timeStamp-advanced<300)return
   const row=task.rows[cursor]
   if(!row){$('review').close();return}
   const done=task.done.has(row.id)
   const box=$('rows').querySelectorAll('input')[cursor]
   box.checked=!done
   box.dispatchEvent(new Event('change',{bubbles:true}))
   let next=cursor
   if(!done){
    previous=cursor;advanced=event.timeStamp
    next=task.rows.findIndex((r,i)=>i>cursor&&!task.done.has(r.id))
    if(next<0)next=task.rows.findIndex(r=>!task.done.has(r.id))
   }
   if(done)advanced=-Infinity
   reviewAt(next===-1?task.rows.length:next)
  }
  new ResizeObserver(drawReview).observe($('currentBoard'))
 }

 function init(){
  initReview()
  $('setup').open=!mobile.matches
  $('setup').addEventListener('toggle',()=>{
   if(!$('setup').open)document.body.classList.remove('editing')
  })
  $('quick').onclick=enterEdit
  $('custom').onclick=enterEdit
  $('done').onclick=()=>{if(curr)goHome();else {$('warning').focus();$('warning').scrollIntoView({block:'center'})}}
  $('projects').onclick=()=>$('examples').showModal()
  $('guide').onclick=()=>$('help').showModal()
  $('info').onclick=()=>{$('assume').open=true;$('assume').querySelector('summary').focus();$('assume').scrollIntoView({block:'start'})}
  for(const n of document.querySelectorAll('[data-close]'))n.addEventListener('click',()=>n.closest('dialog').close())
  $('zoom').onclick=()=>inspect(0)
  $('inspect').onclick=focusRisk
  $('save').onclick=save
  $('csv').onclick=csv
  $('exportOutcome').onclick=()=>{
   if(!curr||!task)return
   download(stem()+'-summary.csv',BenchRecord.csv(curr,task.record,task.done.size),'text/csv;charset=utf-8')
   status('Summary prepared for the first job. The totals in the two model columns are estimates.')
  }
  $('open').onclick=()=>$('upload').click()
  $('upload').onchange=async()=>{
   const file=$('upload').files[0];$('upload').value=''
   if(!file)return
   try{
    if(file.size>16384)throw Error('Choose a job file under 16 KiB.')
    const v=decode(JSON.parse(await file.text()))
    importJob(v)
   }catch(e){status(e instanceof SyntaxError?'Cannot read this JSON file. Your plan is unchanged.':'Cannot open file. '+e.message,true)}
  }
  for(const id of ['stock','parts','kerf','fresh','actual','slider','a2'])$(id).addEventListener('input',()=>{status('');selectedName=''})
  for(const id of ['trials','kitTrials','recheck','boundary'])$(id).addEventListener('click',()=>{status('');selectedName=''},true)
  for(const [id,direction] of [['minus',-1],['plus',1]])$(id).onclick=()=>{
   if(!curr)return
   $('actual').value=curr.actual+direction
   $('actual').dispatchEvent(new Event('input',{bubbles:true}))
  }
  for(const id of ['rack','kit','frame','twoJobs','reset','exampleJobs','edgeJobs','tightJobs','mismatch']){
   $(id).addEventListener('click',()=>{
    selectedName='';status('')
    if($('examples').open)$('examples').close()
    if(mobile.matches)$('setup').open=false
   },true)
  }
  function limitHint(){
   const used=$('used').valueAsNumber
   const field=$('kept')
   $('formError').hidden=true
   field.removeAttribute('aria-invalid')
   const limit=$('used').validity.valid ? BenchRecord.capacity(curr,used) : null
   $('keepNote').textContent=limit===null ?
     ($('used').validity.valid?'Check the board count. This stock is too short.':'Total length in mm. Leave blank if unknown.') :
     'Up to '+fmt(limit)+' mm after saw cuts. Leave blank if unknown.'
  }
  $('used').oninput=limitHint
  $('kept').oninput=()=>{$('formError').hidden=true;$('kept').removeAttribute('aria-invalid')}
  $('record').onclick=()=>{
   if(!curr||task.done.size!==task.rows.length)return
   $('predicted').textContent='First job estimate · '+money(curr.map.buy)+' · '+fmt(curr.leftover)+' mm left'
   $('shop').checked=task.record?.source==='shop'
   $('trial').checked=!$('shop').checked
   $('used').value=task.record?.used??''
   $('kept').value=task.record?.kept??''
   $('clearLog').hidden=!task.record
   $('formError').hidden=true
   limitHint()
   $('log').showModal()
   $('log').scrollTop=0
   $('trial').checked?$('trial').focus({preventScroll:true}):$('shop').focus({preventScroll:true})
  }
  $('clearLog').onclick=()=>{
   task.record=null
   $('log').close()
   progress()
   status('Workshop observation cleared for this layout. Saved files are unchanged.')
  }
  $('reportForm').onsubmit=event=>{
   event.preventDefault()
   if(!curr||task.done.size!==task.rows.length)return
   try{
    const record=validateLog({source:$('shop').checked?'shop':'trial',used:$('used').valueAsNumber,kept:$('kept').value===''?null:$('kept').valueAsNumber})
    const limit=BenchRecord.capacity(curr,record.used)
    if(limit!==null && record.kept!==null && record.kept>limit){
     $('kept').setAttribute('aria-invalid','true')
     $('kept').focus()
     throw Error('Enter at most '+fmt(limit)+' mm after saw cuts, or leave the length blank.')
    }
    decode({...serialize(),observed:record})
    task.record=record
    $('log').close();progress()
    $('reportText').scrollIntoView({block:'nearest'})
   }catch(e){$('formError').hidden=false;$('formError').textContent=e.message}
  }
  watch=new ResizeObserver(schedule)
  watch.observe($('art'));watch.observe($('wideArt'))
  document.fonts.ready.then(schedule)
  window.addEventListener('beforeprint',paint)
  window.addEventListener('afterprint',schedule)
  mobile.addEventListener('change',e=>{
   if(!e.matches){$('setup').open=true;document.body.classList.remove('editing')}
   else if(curr&&!$('setup').contains(document.activeElement))$('setup').open=false
  })
 }
 return {init,draw,remaining:()=>curr?curr.rest:'',goHome}
})()