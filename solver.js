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
  function table(parts,kerf,fresh) {
    const size = 1<<parts.length, full = size-1
    const weights=Array(size).fill(0), counts=Array(size).fill(0)
    for (let i=1;i<size;i++) {
      const rest=i&(i-1)
      counts[i]=counts[rest]+1
      weights[i]=weights[rest]+parts[31-Math.clz32(i^rest)]
    }
    // Each state keeps the best plan for the still-needed subset.
    // Bellman order: fewer purchases, then fewer cuts, then longest remnant.
    const zero={buy:0,cuts:0,longest:0}
    const seed=Array(size).fill(null)
    seed[0]=zero
    function add(dp, board, bought) {
      const out=Array(size), fits=weights.map((n,i)=>fixedFit(board,n,counts[i],kerf))
      for (let mask=0;mask<size;mask++) {
        let best=null
        for(let take=mask;;take=(take-1)&mask) {
          const rest=dp[mask^take], f=fits[take]
          if (rest && f) {
            const buy=rest.buy+Number(bought && take!==0)
            const cuts=rest.cuts+f.cuts
            const longest=Math.max(rest.longest,bought&&!take ? 0 : f.tail)
            if(!best || buy<best.buy || buy===best.buy && (cuts<best.cuts || cuts===best.cuts && longest>best.longest)) {
              best= bought&&!take ? rest : {buy,cuts,longest,board,take,tail:f.tail,passes:f.cuts,next:rest}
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
      const {buy,cuts,longest}=step, rows=[]
      while(step.board) {
        const {board,take,passes,tail}=step
        const ids=parts.map((_,i)=>i).filter(i=>take & 1<<i)
        rows.push({id:board.id==='New'?'New '+(++n):board.id,mm:board.mm,ids,passes,tail})
        step=step.next
      }
      // Keep identical parts numbered in the order shown on the sheet.
      const spare=new Set(parts.keys())
      for (const row of rows) row.ids=row.ids.map(id=>{
        const match=parts.findIndex((len,j)=>spare.has(j)&&len===parts[id])
        spare.delete(match)
        return match
      })
      return {buy,cuts,longest,rows}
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
  return {prepare,fit}
})()
if(typeof module!=='undefined') module.exports=Offcut
