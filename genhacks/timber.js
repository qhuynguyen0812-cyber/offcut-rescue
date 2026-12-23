'use strict'
// The horizontal projection is linear. Depth, material texture and cut witnesses
// are visual guides. Exact lengths always come from the reconciled cut list.
const Timber=(()=>{
 const patterns=new Map()
 const type=(pt,weight=600)=>weight+' '+pt+'px "Geist Mono",ui-monospace,monospace'
 const sans=(pt,weight=600)=>weight+' '+pt+'px Geist,system-ui,sans-serif'
 function mix(a,b,t){return a+(b-a)*t}
 function color(a,b,t){return a.map((n,k)=>Math.min(255,Math.max(0,mix(n,b[k],t))))}
 function veneer(seed,style){
  const key=seed%6+style
  if(patterns.has(key))return patterns.get(key)
  let s=50617+seed%6*23801
  const noise=()=>((s=(1664525*s+1013904223)>>>0)/4294967296)
  const f= document.createElement('canvas'),w=1350,h=92
  f.width=w;f.height=h
  const ctx=f.getContext('2d')
  const tex=ctx.createImageData(w,h), d=tex.data
  const [l,dark]=style==='salvage'?[[255,188,93],[205,83,21]]:
                  style==='left'?[[144,163,142],[92,117,100]]:[[255,232,184],[182,122,64]]
  const k1=(.16+.24*noise())*w,k2=(.62+.32*noise())*w
  const y1=8+noise()*72,y2=8+noise()*72
  const phi=noise()*6, phi2=noise()*6
  const coarse=Array.from({length:320},()=>noise()-.5)
  for(let y=0,i=0;y<h;y++){
   for(let x=0;x<w;x++,i+=4){
    const a=(x-k1)/125,b=(x-k2)/83
    const p=(y-y1)/18,q=(y-y2)/14
    const twist=p*Math.exp(-a*a-.44*p*p)*12+q*Math.exp(-b*b-.55*q*q)*9
    const z=y+twist+3*Math.sin(.009*x+phi)+2*Math.sin(x*.019+phi2+y*.04)
             +5*Math.sin(x*.004+y*.027+phi)+.6*Math.cos(x*.063+y*.1)
    const u=z*.615+Math.sin(.7*z+phi)*.31+Math.cos(z*.23+x*.012)
    const ray=Math.pow(.5+.5*Math.sin(u),8)
    const knots=Math.exp(-a*a*22-p*p*12)+Math.exp(-b*b*21-q*q*10)
    const val=.24+.065*Math.sin(z*.21)+ray*.19+.06*Math.sin(z*1.66)+.13*y/h
     +.11*coarse[Math.floor(z+120)]+(noise()-.5)*.16+.6*knots
    const rgb=color(l,dark,val)
    d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];d[i+3]=255
   }
  }
  ctx.putImageData(tex,0,0)
  ctx.lineCap='round'
  for(let i=0;i<1400;i++){
   let x=noise()*w,y=noise()*h,t=noise()*26+.3
   ctx.strokeStyle=i%4?'rgba(64,32,10,.15)':'rgba(255,255,238,.42)'
   ctx.lineWidth=noise()*1.4+.35
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+t,y+Math.sin(x/130)*t/35);ctx.stroke()
  }
  patterns.set(key,f)
  return f
 }
 function polygon(g,...points){
  g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(pt=>g.lineTo(...pt));g.closePath()
 }
 function side(g,x,y,w,h,dx,dy,t,style){
  g.save()
  const orange=style==='salvage',left=style==='left'
  polygon(g,[x,y+h],[x+w,y+h],[x+w,y+h+t],[x,y+h+t])
  g.clip()
  const grad=g.createLinearGradient(0,y+h,0,y+h+t)
  grad.addColorStop(0,orange?'#cd611e':left?'#465d50':'#bd894f')
  grad.addColorStop(.19,orange?'#bc501b':left?'#3a544a':'#a97644')
  grad.addColorStop(1,orange?'#91400e':left?'#354d43':'#80502e')
  g.fillStyle=grad;g.fillRect(x,y+h,w,t)
  for(let i=1;i<5;i++){
   g.beginPath();g.moveTo(x,y+h+i*t/5);g.lineTo(x+w,y+h+(i+.3)*t/5)
   g.strokeStyle=i%2?'#41240d40':'#fff5d42d';g.lineWidth=.75;g.stroke()
  }
  g.restore()
  g.save()
  polygon(g,[x+w,y+h],[x+w+dx,y+h-dy],[x+w+dx,y+h-dy+t],[x+w,y+h+t])
  g.clip()
  g.fillStyle=orange?'#9d4311':left?'#47584c':'#8e633b'
  g.fillRect(x+w-1,y+h-dy-1,dx+2,dy+t+3)
  g.strokeStyle='#f8d49d61';g.lineWidth=.75
  for(let i=2;i<28;i+=2.8){
   g.beginPath();g.ellipse(x+w-4,y+h+t,i*1.6,i,-.64,0,Math.PI*2);g.stroke()
  }
  g.restore()
 }
 function timber(g,x,y,w,h,dx,dy,t,style,seed,off,line){
  if(w<=0)return
  g.save()
  const right=x+w
  polygon(g,[x,y+h],[x+dx,y+h-dy],[right+dx,y+h-dy],[right,y+h])
  g.clip()
  const mat=veneer(seed,style)
  g.setTransform(g.getTransform().translate(x,y+h-dy).skewX(0))
  g.transform(1,0,-dx/dy,1,dx,0)
  g.drawImage(mat,-off,0,Math.max(560,line),dy)
  if(style==='left'){
   g.fillStyle='rgba(24,59,48,.26)';g.fillRect(0,0,w,dy)
   g.strokeStyle='rgba(234,249,211,.50)';g.lineWidth=1.35
   g.beginPath()
   for(let j=0;j<w+dx+dy;j+=8){g.moveTo(j,0);g.lineTo(j-dy*.12,dy)}
   g.stroke()
  }
  g.restore()
  side(g,x,y,w,h,dx,dy,t,style)
  g.save()
  polygon(g,[x,y+h],[x+dx,y+h-dy],[right+dx,y+h-dy],[right,y+h])
  g.strokeStyle=style==='left'?'#d4e2bd87':'#fff3c987';g.lineWidth=.8;g.stroke()
  g.restore()
 }
 function label(g,x,y,w,id,num,style,small){
  g.save()
  const color=style==='left'?'#fff9ed':style==='salvage'?'#401c09':'#422e16'
  const mark=style==='left'?null:'P'+(id+1)
  const val=String(num)
  const size=small?12:14
  g.fillStyle=color;g.textAlign='center';g.textBaseline='middle'
  g.font=type(size,700)
  const full=mark?mark+'  '+val:val+' left'
  if(w>=g.measureText(full).width+16){
   if(mark){
    const d=g.measureText(val).width+8
    const m=g.measureText(mark).width+10
    g.beginPath();g.roundRect(x-(d+m)/2,y-9.3,m,18.6,3.5)
    g.fillStyle=style==='salvage'?'#49270f':'#51391f';g.fill()
    g.fillStyle='#fff4d8';g.font=type(small?10.5:11.5,700);g.fillText(mark,x-d/2,y+.65)
    g.fillStyle=color;g.font=type(size,710);g.fillText(val,x+m/2+4,y+.55)
   } else g.fillText(full,x,y+.5)
  }else if(mark && w>g.measureText(mark).width+9) g.fillText(mark,x,y+.5)
  g.restore()
 }
 function draw(canvas,row,k,s,active=false,focusPart=null){
  const w=canvas.clientWidth, h=canvas.clientHeight
  if(!w||!h)return
  const ratio=Math.min(2.5,Math.max(1,window.devicePixelRatio||1))
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
  const g=canvas.getContext('2d')
  g.scale(canvas.width/w,canvas.height/h)
  const small=w<525, pad=4, dx=small?12:21, dy=small?28:37,t=small?7:10
  const x0=pad, y0=Math.round((h+dy-t)/2)
  const length=w-dx-2*pad-3
  const scale=Math.max(...s.map.rows.map(b=>b.mm))
  const unit=length/scale
  const whole=unit*row.mm
  const {kerf,parts}=s.input
  g.save()
  polygon(g,[x0,y0+t],[x0+dx,y0-dy+t],[x0+whole+dx,y0-dy+t],[x0+whole,y0+t])
  g.fillStyle='#071a13';g.shadowBlur=8;g.shadowOffsetY=5;g.shadowColor='#00160b9e';g.fill()
  g.restore()
  const ticks=[]
  let start=0
  const cut=Math.max(1.3,kerf*unit)
  row.ids.forEach((id,i)=>{
   const px=unit*parts[id],style=row.id==='A1'?'salvage':'wood'
   const edge=i<row.passes
   const omit=edge?Math.max(0,(cut-kerf*unit)/2):0
   const l=x0+start
   const visible=Math.max(.18,px-omit)
   timber(g,l,y0,visible,0,dx,dy,t,style,k,start,length)
   label(g,l+dx/2+visible/2,y0-dy/2,visible,id,parts[id],style,small)
   if(focusPart!==null){
    g.save()
    polygon(g,[l,y0],[l+dx,y0-dy],[l+visible+dx,y0-dy],[l+visible,y0])
    if(focusPart===id){
     g.strokeStyle='#fffcdf';g.lineWidth=2;g.stroke()
     const point=l+dx+visible/2
     g.fillStyle='#ffd98c'
     polygon(g,[point,y0-dy-3],[point-6,y0-dy-12],[point+6,y0-dy-12])
     g.fill()
    }else{
     g.fillStyle='rgba(12,37,29,.62)';g.fill()
    }
    g.restore()
   }
   start+=px
   if(edge){ticks.push(x0+start+kerf*unit/2);start+=kerf*unit}
  })
  if(row.tail){
   timber(g,x0+start,y0,row.tail*unit,0,dx,dy,t,'left',k,start,length)
   label(g,x0+start+dx/2+row.tail*unit/2,y0-dy/2,row.tail*unit,-1,row.tail,'left',small)
  }
  for(const x of ticks){
   const lw=Math.min(1.7,Math.max(1.15,cut))
   g.save()
   g.beginPath();g.moveTo(x,y0+t);g.lineTo(x,y0);g.lineTo(x+dx,y0-dy)
   g.strokeStyle='#442814';g.lineWidth=lw+1.3;g.stroke()
   g.strokeStyle='#fcf8da';g.lineWidth=lw;g.stroke()
   if(kerf){
    g.fillStyle='#fff5cc'
    polygon(g,[x+dx,y0-dy-1],[x+dx-3.6,y0-dy-6.5],[x+dx+3.6,y0-dy-6.5]);g.fill()
   }
   g.restore()
  }
  if(active){g.strokeStyle='#ffdf84';g.lineWidth=1;g.setLineDash([3,4]);g.strokeRect(1.5,1.5,w-3,h-3)}
 }
 function ruler(canvas,scale){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const r=Math.min(2.5,Math.max(1,devicePixelRatio||1))
  canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)
  const g=canvas.getContext('2d');g.scale(canvas.width/w,canvas.height/h)
  const dx=w<525?12:21, span=w-dx-11
  const ideal=scale/(w<400?3:6)
  const pow=10**Math.floor(Math.log10(ideal))
  const space=[1,2,2.5,5,10].map(x=>Math.max(1,Math.round(x*pow))).find(x=>x>=ideal)||scale
  g.font=type(w<440?10:11,500);g.textBaseline='top'
  g.strokeStyle='#dceadb80';g.lineWidth=.75
  const minor=space>=10?10:space>=5?5:1
  g.beginPath()
  const final=4+dx/2+span
  for (let j=0;j*space/minor<=scale+.00001;j++){
   const x=4+dx/2+span*(j*space/minor)/scale
   const major=j%minor===0
   g.moveTo(x,h-1);g.lineTo(x,h-(major?10:(j%5?4:7)))
   if(major&&(final-x>g.measureText(String(scale)).width+12)){
    g.fillStyle='#cedbcf';g.textAlign='center';g.fillText(Math.round(j*space/minor),x,2)
   }
  }
  g.moveTo(final,h-1);g.lineTo(final,h-10)
  g.moveTo(4+dx/2,h-1);g.lineTo(final,h-1);g.stroke()
  g.fillStyle='#cedbcf';g.textAlign='right';g.fillText(String(scale),Math.min(w,final+dx/2),2)
 }
 return {draw,ruler}
})()