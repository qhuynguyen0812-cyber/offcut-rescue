/* First-job material record. A simulation, a report from a shop and an
   unlabelled older record are intentionally different evidence. */
const BenchRecord = (() => {
  'use strict'
  const origins = Object.freeze({trial:'Practice', shop:'Workshop · self-reported', legacy:'Source unknown'})
  function parse(raw){
    if (raw===null) return null
    if (!raw || typeof raw!=='object' || Array.isArray(raw)) throw Error('Invalid workshop log.')
    const {used,kept}=raw
    const source=Object.hasOwn(raw,'source') ? raw.source : 'legacy'
    if (!Number.isInteger(used)||used<0||used>999 ||
        !(kept===null || Number.isInteger(kept)&&kept>=0&&kept<101000000))
      throw Error('Use whole numbers. Enter 0 if none were opened. Leave an unknown length blank.')
    if (typeof source!=='string'||!Object.hasOwn(origins,source)) throw Error('Unknown source for the workshop log.')
    return {used,kept,source}
  }
  // A1 and A2 already exclude the first kerf. A different number of new boards
  // can change the fewest cuts needed, so account for the stock actually opened.
  // Use one state per subset of required parts. Each board is consumed at most
  // once. Untouched lengths count towards the ceiling, never as observed savings.
  function capacity(sheet, opened){
    if(!Number.isInteger(opened)||opened<0||opened>999)throw Error('Check the number of boards.')
    const {stock,parts,kerf,fresh}=sheet.input
    const physical=[sheet.reuse?sheet.actual:0,sheet.rest,...stock.slice(1)].filter(n=>n>0)
    const room=physical.reduce((a,b)=>a+b,0)+opened*fresh-parts.reduce((a,b)=>a+b,0)
    if(room<0 || opened<sheet.minimum)return null
    if(opened===sheet.minimum && Number.isInteger(sheet.minimumCuts))
      return room-sheet.minimumCuts*kerf
    // At most one fresh board per part can be useful for an alternative layout.
    const sizes=physical.concat(Array(Math.min(opened,parts.length)).fill(fresh))
    const full=(1<<parts.length)-1
    const length=new Int32Array(full+1), count=new Uint8Array(full+1)
    for(let mask=1;mask<=full;mask++){
      const prev=mask & (mask-1)
      length[mask]=length[prev]+parts[31-Math.clz32(mask^prev)]
      count[mask]=count[prev]+1
    }
    const best=new Uint8Array(full+1).fill(255)
    best[0]=0
    for(const size of sizes){
      // Descending order keeps the previous board's smaller states intact.
      for(let mask=full;mask>0;mask--){
        for(let take=mask;take;take=(take-1)&mask){
          const prev=best[mask^take]
          if(prev>=best[mask])continue
          const gaps=count[take]-1
          const excess=size-length[take]-gaps*kerf
          if(excess<0 || (excess>0 && excess<kerf))continue
          const cuts=prev+gaps+Number(excess!==0)
          if(cuts<best[mask])best[mask]=cuts
        }
      }
    }
    return best[full]===255?null:room-best[full]*kerf
  }
  function measurementGap(sheet){
    return sheet.actual+sheet.rest+sheet.input.kerf-sheet.input.stock[0]
  }
  function describe(sheet,raw,checked,reserved=false){
    const r=parse(raw)
    const complete=checked===sheet.input.parts.length
    const valid=r!==null && complete
    const source=r ? r.source : 'empty'
    const isShop=valid&&source==='shop'
    const delta=r ? r.used-sheet.map.buy : null
    const limit=r?capacity(sheet,r.used):null
    const plausible=r===null||(limit!==null&&(r.kept===null||r.kept<=limit))
    const title=r ? origins[source] : 'No observation'
    const gap=measurementGap(sheet)
    const status=!r?'not_logged':!complete?'reopened':!plausible?'verify_inputs':
      !isShop?source:reserved?'two_jobs':gap!==0?'remeasure':'self_reported'
    return {
      title, complete, valid, isShop, delta, source, plausible, limit,
      status, gap,
      planned:sheet.map.buy, minimum:sheet.minimum,
      modelGap:sheet.discard.buy-sheet.keep.buy,
      kept:r?r.kept:null, used:r?r.used:null,
      comparison:status==='self_reported'
    }
  }
  // Exactly one row per sheet. Unknown, not collected, and zero are distinct.
  // No time, path, free text, user ID or project name is included.
  function csv(sheet,raw,checked,reserved=false){
    const r=describe(sheet,raw,checked,reserved)
    const cols={
      first_job_parts:sheet.input.parts.length,checked_parts:checked,
      a1_mm:sheet.actual,a2_mm:sheet.rest,a2_basis:sheet.paired?'measured':'calculated',
      kerf_mm:sheet.input.kerf,new_board_mm:sheet.input.fresh,
      policy:sheet.reuse?'reuse':'discard',layout:sheet.locked?'fixed':'exact',
      model_reuse_new:sheet.keep.buy,model_discard_new:sheet.discard.buy,
      model_selected_new:r.planned,model_minimum_new:r.minimum,model_selected_remaining_mm:sheet.leftover,
      log_source:r.source,log_status:r.status,logged_opened:r.used,logged_kept_mm:r.kept,calculated_max_kept_mm:r.limit,
      usable_shop_report:r.comparison?'yes':'no',
      shop_minus_plan_boards:r.comparison?r.delta:null,
      board_a_difference_mm:r.gap,second_job_reserved:reserved?'yes':'no'
    }
    return Object.keys(cols).join(',')+'\r\n'+Object.values(cols).join(',')+'\r\n'
  }
  return Object.freeze({parse,describe,csv,capacity})
})()
if(typeof module!=='undefined' && module.exports) module.exports=BenchRecord
