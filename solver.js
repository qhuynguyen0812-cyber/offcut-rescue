/* Exact one-dimensional packing for small jobs. All lengths are integer mm. */
const Offcut = (() => {
  function validate({stock, parts, kerf, fresh}) {
    const valid = n => Number.isInteger(n) && n > 0 && n <= 99999
    if (!Array.isArray(stock) || !stock.length || stock.length>8 || !stock.every(valid))
      throw Error('Enter 1 to 8 stock lengths between 1 and 99999 mm.')
    if (!Array.isArray(parts) || !parts.length || parts.length>9 || !parts.every(valid))
      throw Error('Enter 1 to 9 required lengths between 1 and 99999 mm.')
    if (!Number.isInteger(kerf) || kerf<0 || kerf>25) throw Error('Kerf must be a whole number between 0 and 25 mm.')
    if (!valid(fresh)) throw Error('Enter a replacement length between 1 and 99999 mm.')
    if (parts.some(n => n!==fresh && n+kerf>fresh))
      throw Error('A replacement board must fit each part on its own, including a full kerf unless it fits exactly.')
    if (stock[0]<=kerf) throw Error('Board A has no room for a first cut. Put a longer board first.')
  }
  // A part which uses the exact end needs no final cut. Any other
  // separation consumes one entire kerf, even a zero-residue trim.
  function fit(length, sum, count, k) {
    if (!count) return {cuts:0, tail:length}
    const after = length - sum - (count-1)*k
    if (after===0) return {cuts:count-1, tail:0}
    return after>=k ? {cuts:count,tail:after-k} : null
  }
  function fixedFit(board, sum, count, k) {
    if (!count || board.minimum === undefined) return fit(board.mm, sum, count, k)
    // Finishing at the exact edge cannot work at two different lengths.
    // Reserve every cut on the shortest board. Report the centre reading.
    const used = sum + count*k
    // Even a zero-width cut is omitted if the piece already ends at the edge.
    const room = k === 0 ? used < board.minimum : used <= board.minimum
    return room ? {cuts:count, tail:board.mm-used} : null
  }
  function table(parts,kerf,fresh,today=parts.length) {
    const size = 1<<parts.length, full = size-1
    const weights=Array(size).fill(0), counts=Array(size).fill(0)
    for (let i=1;i<size;i++) {
      const rest=i&(i-1)
      counts[i]=counts[rest]+1
      weights[i]=weights[rest]+parts[31-Math.clz32(i^rest)]
    }
    // Each state keeps the best plan for the still-needed subset.
    // Bellman order: fewer purchases, then fewer cuts, then longest remnant.
    const current = (1<<today)-1
    const zero={now:0,buy:0,cuts:0,longest:0}
    const seed=Array(size).fill(null)
    seed[0]=zero
    function add(dp, board, bought) {
      const out=Array(size), fits=weights.map((n,i)=>fixedFit(board,n,counts[i],kerf))
      for (let mask=0;mask<size;mask++) {
        let best=null
        for(let take=mask;;take=(take-1)&mask) {
          const rest=dp[mask^take], f=fits[take]
          if (rest && f) {
            const now=rest.now+Number(bought && (take & current)!==0)
            const buy=rest.buy+Number(bought && take!==0)
            const cuts=rest.cuts+f.cuts
            const longest=Math.max(rest.longest,bought&&!take ? 0 : f.tail)
            if(!best || now<best.now || now===best.now && (buy<best.buy ||
              buy===best.buy && (cuts<best.cuts || cuts===best.cuts && longest>best.longest))) {
              best= bought&&!take ? rest : {now,buy,cuts,longest,board,take,tail:f.tail,passes:f.cuts,next:rest}
            }
          }
          if(!take) break
        }
        out[mask]=best
      }
      return out
    }
    let dp=seed
    for(let i=0;i<parts.length;i++) dp=add(dp,{id:'New',mm:fresh},true)
    function plan(boards) {
      let state=dp
      for(let i=boards.length-1;i>=0;i--) state=add(state,boards[i],false)
      let step=state[full], n=0
      const {now,buy,cuts,longest}=step, rows=[]
      while(step.board) {
        const {board,take,passes,tail}=step
        const ids=parts.map((_,i)=>i).filter(i=>take & 1<<i)
        rows.push({id:board.id==='New'?'New '+(++n):board.id,mm:board.mm,ids,passes,tail})
        step=step.next
      }
      // Keep identical parts numbered in the order shown on the sheet.
      const spare=new Set(parts.keys())
      for (const row of rows) row.ids=row.ids.map(id=>{
        const match=parts.findIndex((len,j)=>spare.has(j)&&len===parts[id]&&(j<today)===(id<today))
        spare.delete(match)
        return match
      })
      return today===parts.length ? {buy,cuts,longest,rows} : {now,buy,cuts,longest,rows}
    }
    return plan
  }
  function prepare(input) {
    validate(input)
    const {parts,stock,kerf,fresh}=input
    const other=stock.slice(1).map((mm,i)=>({id:String.fromCharCode(66+i),mm}))
    const plan=table(parts,kerf,fresh)
    const max=stock[0]-kerf
    function solve(actual, fixed) {
      if(!Number.isInteger(actual)||actual<1||actual>max) throw Error('The first piece must measure 1 to '+max+' mm after kerf.')
      return allocate(actual, max-actual, fixed && max>1, fixed && max>1)
    }
    function allocate(actual, rest, varyFirst, varyRest) {
      const remaining=rest?[{id:'A2',mm:rest},...other]:other
      const first={id:'A1',mm:actual}
      if (varyFirst) first.minimum = Math.max(1, actual - 1)
      if (varyRest && rest) remaining[0].minimum = Math.max(0, rest - 1)
      const keep=plan([first,...remaining]), discard=plan(remaining)
      return {actual,rest,keep,discard,saved:discard.buy-keep.buy}
    }
    // Replay this exact assignment without optimising a second time.
    function audit(actual, map) {
      const readings = [actual-1,actual,actual+1].filter(mm=>mm>=1 && mm<=max)
      return readings.map(mm=>({mm,failed:replay(mm,max-mm,map)}))
    }
    function replay(mm, rest, map) {
      const failed=[]
      for (const row of map.rows) {
        if (!row.ids.length || !['A1','A2'].includes(row.id)) continue
        const length = row.id==='A1' ? mm : rest
        const sum = row.ids.reduce((total,i)=>total+parts[i],0)
        const f = fit(length,sum,row.ids.length,kerf)
        if (!f || f.cuts!==row.passes) failed.push(row.id)
      }
      return failed
    }
    // A sheet can still fit while a different allocation needs less stock.
    // Keep the measured plan separate from each hypothetical optimum.
    function compare(actual, policy) {
      if (policy !== 'keep' && policy !== 'discard') throw Error('Unknown reuse policy.')
      const exact = solve(actual,false)
      const sheet = exact[policy]
      const readings = audit(actual,sheet).map(row=>{
        const plan = row.mm === actual ? exact : solve(row.mm,false)
        return {...row, rest:plan.rest, best:plan[policy]}
      })
      const savings = readings.filter(row=>row.best.buy < sheet.buy)
      return {exact, readings, savings}
    }
    // Two independent measurements replace the nominal stock length.
    // A possible pair must still reconstruct a valid board, including the kerf.
    function measured(actual, rest, policy) {
      const valid = (a,b) => Number.isInteger(a) && Number.isInteger(b) &&
        a>=1 && b>=0 && a+kerf+b<=99999
      if (!valid(actual,rest)) throw Error('Use whole mm. A1 must be positive, A2 can be zero and A1 + kerf + A2 must fit 99999 mm.')
      if (policy!=='keep' && policy!=='discard') throw Error('Unknown reuse policy.')
      const exact = allocate(actual,rest,false,false)
      const sheet = exact[policy]
      const readings = []
      for (let mm=actual-1; mm<=actual+1; mm++) {
        for (let b=rest-1; b<=rest+1; b++) {
          if (!valid(mm,b)) continue
          const plan = mm===actual && b===rest ? exact : allocate(mm,b,false,false)
          readings.push({mm,rest:b,best:plan[policy],failed:replay(mm,b,sheet)})
        }
      }
      const varyFirst = readings.some(row=>row.mm!==actual)
      const varyRest = readings.some(row=>row.rest!==rest)
      const fixed = allocate(actual,rest,varyFirst,varyRest)
      if (readings.some(row=>replay(row.mm,row.rest,fixed[policy]).length))
        throw Error('The fixed layout failed its measurement check.')
      const savings = readings.filter(row=>row.best.buy<sheet.buy)
      const expected = actual<=max ? solve(actual,false)[policy] : null
      return {exact, readings, fixed, savings, expected, implied:actual+kerf+rest}
    }
    return {max, measure:mm=>solve(mm,false), fixed:mm=>solve(mm,true), audit, compare, measured}
  }
  // Compare committing the first sheet with reserving stock for a known second job.
  // Always keep the minimum first-job purchase count. Both jobs are exact-length.
  function planJobs(input, actual, rest, policy, later, limits) {
    const {parts,kerf,fresh,stock}=input
    if (!Array.isArray(later) || !later.length || later.length+parts.length>9)
      throw Error('Enter at least one part for the second job. Both jobs together can have up to nine parts.')
    if (!['keep','discard'].includes(policy)) throw Error('Unknown reuse policy.')
    validate(input)
    validate({stock,parts:later,kerf,fresh})
    if (!Number.isInteger(actual) || !Number.isInteger(rest) || actual<1 || rest<0 || actual+rest+kerf>99999)
      throw Error('Check both measured lengths.')
    const boards=stock.slice(1).map((mm,i)=>({id:String.fromCharCode(66+i),mm}))
    if(rest) boards.unshift({id:'A2',mm:rest})
    if(policy==='keep') boards.unshift({id:'A1',mm:actual})
    if (limits) for (const board of boards)
      if (Object.hasOwn(limits,board.id)) board.minimum=limits[board.id]
    const first=table(parts,kerf,fresh)(boards)
    const remnants=first.rows.filter(b=>b.tail).map(b=>({mm:b.tail,id:b.id.startsWith('New ')?'Earlier '+b.id.slice(4):b.id}))
    const second=limits ? null : table(later,kerf,fresh)(remnants)
    const all=parts.concat(later)
    const joint=table(all,kerf,fresh,parts.length)(boards)
    const saved=limits ? null : first.buy+second.buy-joint.buy
    if (joint.now!==first.buy || (!limits && saved<0)) throw Error('Purchase comparison failed.')
    let next=0, now=0
    const rows=joint.rows.map(b=>{
      const early=b.ids.filter(i=>i<parts.length)
      const late=b.ids.filter(i=>i>=parts.length).map(i=>i-parts.length)
      const stage=(length,values,ids)=>fit(length,ids.reduce((n,i)=>n+values[i],0),ids.length,kerf)
      const one=stage(b.mm,parts,early)
      const two=one && stage(one.tail,later,late)
      if (!two || one.cuts+two.cuts!==b.passes || two.tail!==b.tail)
        throw Error('The second job does not fit the reserved length.')
      const isNew=b.id.startsWith('New ')
      const future=isNew && !early.length
      const id=future ? 'Later '+(++next) : isNew ? 'New '+(++now) : b.id
      return {id,mm:b.mm,future,early,late,one,two}
    })
    return limits ? {joint,rows} : {first,second,joint,rows,saved}
  }
  // Hold both assignments and both cut counts fixed, remeasuring only A1/A2.
  // Stop at the earliest failing stage on each affected board.
  function replayPair(input, later, rows, a1, a2) {
    const failed = []
    for (const b of rows) {
      if (b.id !== 'A1' && b.id !== 'A2') continue
      let length = b.id === 'A1' ? a1 : a2
      for (const [job, ids, parts, stage] of [[1,b.early,input.parts,b.one],[2,b.late,later,b.two]]) {
        const total = ids.reduce((sum,id)=>sum+parts[id],0)
        const f = fit(length,total,ids.length,input.kerf)
        if (!f || f.cuts !== stage.cuts) {
          failed.push({board:b.id, job, length})
          break
        }
        length = f.tail
      }
    }
    return failed
  }

  function checkReservation(input, actual, rest, policy, later, separate) {
    const exact = reserve(input,actual,rest,policy,later)
    const max = input.stock[0]-input.kerf
    if (!separate && actual+rest !== max) throw Error('Calculated A2 does not match board A.')
    const readings = []
    for(let a=actual-1;a<=actual+1;a++) {
      for(const b of separate ? [rest-1,rest,rest+1] : [max-a]) {
        if (a < 1 || b < 0 || a+b+input.kerf>99999) continue
        const failed = replayPair(input,later,exact.rows,a,b)
        readings.push({a,b,failed})
      }
    }
    if (!readings.some(t=>t.failed.length)) return {exact,readings,stable:null}
    const limits = {}
    for (const [id,field] of [['A1','a'],['A2','b']]) {
      const values = readings.map(p=>p[field])
      if (Math.min(...values) !== Math.max(...values)) limits[id]=Math.min(...values)
    }
    const stable = planJobs(input,actual,rest,policy,later,limits)
    if (readings.some(r=>replayPair(input,later,stable.rows,r.a,r.b).length))
      throw Error('Reservation check failed. Remeasure both pieces.')
    return {exact,readings,stable}
  }
  function reserve(input, actual, rest, policy, later) {
    return planJobs(input,actual,rest,policy,later,null)
  }
  // All integer A1 measurements that permit zero purchases on a single job.
  // A1 and A2 always sum to max. Each reading may use a different layout.
  function purchaseFree(input, policy='keep') {
    validate(input)
    if (policy !== 'keep' && policy !== 'discard') throw Error('Unknown reuse policy.')
    const {parts, stock, kerf:k} = input
    const max = stock[0]-k
    const size = 1<<parts.length, full = size-1
    // For a nonempty group, the shortest fit ends exactly at the edge.
    // A longer length needs a full last kerf. No intermediate length works.
    const edge = [0]
    for (let mask=1;mask<size;mask++) {
      const rest=mask&(mask-1)
      edge.push(edge[rest]+parts[31-Math.clz32(mask^rest)]+(rest?k:0))
    }
    // First decide which parts fit on the intact stock alone.
    let possible = new Uint8Array(size)
    possible[0]=1
    for (const length of stock.slice(1)) {
      const next = possible.slice()
      for (let mask=1; mask<size; mask++) {
        if (possible[mask]) continue
        for (let group=mask; group; group=(group-1)&mask) {
          if (possible[mask^group] && (length===edge[group] || length>=edge[group]+k)) {
            next[mask]=1
            break
          }
        }
      }
      possible=next
    }
    const intervals = edge.map((d,i)=>!i ? [[0,max]] : k<2 ? [[d,max]] : [[d,d],[d+k,max]])
    const spans = []
    for (let left=0; left<(policy==='keep'?size:1); left++) {
      if (edge[left]>max) continue
      const unused=full^left
      for (let right=unused;;right=(right-1)&unused) {
        if (possible[unused^right] && edge[left]+edge[right]<=max) {
          for (const [a,b] of intervals[left]) for (const [c,d] of intervals[right]) {
            const lo=Math.max(1,a,max-d), hi=Math.min(max,b,max-c)
            if (lo<=hi) spans.push([lo,hi])
          }
        }
        if (!right) break
      }
    }
    const merged=[]
    for (const [lo,hi] of spans.sort((a,b)=>a[0]-b[0])) {
      const last=merged.at(-1)
      if (last && lo<=last[1]+1) last[1]=Math.max(last[1],hi)
      else merged.push([lo,hi])
    }
    return merged
  }
  return {prepare,fit,reserve,checkReservation,purchaseFree}
})()
if(typeof module!=='undefined') module.exports=Offcut
