'use strict'

// Run with node verify.cjs. No data files, network access or packages.
const assert = require('node:assert/strict')
const { prepare } = require('./solver')

// Search in physical space, with no calls to the planner's fit or DP code.
// For any assignment, reordering a board's parts leaves the same total
// length and number of separations. Visit large parts first to prune early.
function reference({ parts, fresh, kerf }, initial) {
  const order = parts.toSorted((a, b) => b - a)
  let best

  function visit(i, boards, buy, cuts) {
    // Neither count can fall as more parts are assigned.
    if (best && (buy > best.buy || (buy === best.buy && cuts > best.cuts))) return
    if (i === order.length) {
      const longest = Math.max(0, ...boards)
      if (!best || buy < best.buy || cuts < best.cuts || longest > best.longest)
        best = { buy, cuts, longest }
      return
    }
    const tried = new Set()
    for (let j = 0; j <= boards.length; j++) {
      const add = j === boards.length
      const size = add ? fresh : boards[j]
      // Remaining lengths, not board names, determine future choices.
      // An existing remainder of the same size dominates buying a board.
      if (tried.has(size)) continue
      tried.add(size)
      const cut = Number(size !== order[i])
      const left = size - order[i] - cut * kerf
      if (left < 0) continue
      const next = boards.slice()
      next[j] = left
      visit(i + 1, next, buy + Number(add), cuts + cut)
    }
  }
  visit(0, initial, 0, 0)
  assert.ok(best)
  return best
}

// Rebuild both inventories from the raw measurement. Replay the printed
// rows as written, including unused stock, identical parts and the first cut.
function verify(input, actual, result) {
  const { stock, parts, fresh, kerf } = input
  const rest = stock[0] - actual - kerf
  assert.equal(result.actual, actual)
  assert.equal(result.rest, rest)
  for (const policy of ['keep', 'discard']) {
    const inventory = new Map(stock.slice(1).map((mm, i) => [String.fromCharCode(66 + i), mm]))
    if (policy === 'keep') inventory.set('A1', actual)
    if (rest) inventory.set('A2', rest)
    const expected = reference(input, [...inventory.values()])
    const { buy, cuts, longest, rows } = result[policy]
    assert.deepEqual({ buy, cuts, longest }, expected)
    let paid = 0, passes = 0, maxTail = 0
    const used = []
    for (const row of rows) {
      if (row.id.startsWith('New ')) {
        assert.equal(row.id, 'New ' + (++paid))
        assert.equal(row.mm, fresh)
        assert.ok(row.ids.length)
      } else {
        assert.equal(row.mm, inventory.get(row.id))
        assert.ok(inventory.delete(row.id))
      }
      let remaining = row.mm, count = 0
      for (const id of row.ids) {
        assert.ok(Number.isInteger(id) && id >= 0 && id < parts.length)
        if (remaining !== parts[id]) {
          remaining -= kerf
          count++
        }
        remaining -= parts[id]
        assert.ok(remaining >= 0)
        used.push(id)
      }
      assert.equal(row.passes, count)
      assert.equal(row.tail, remaining)
      passes += count
      maxTail = Math.max(maxTail, remaining)
    }
    assert.equal(inventory.size, 0)
    assert.deepEqual(used.sort((a, b) => a - b), [...parts.keys()])
    assert.deepEqual([paid, passes, maxTail], [buy, cuts, longest])
  }
  assert.equal(result.saved, result.discard.buy - result.keep.buy)
  assert.ok(result.saved >= 0)
}

function check(input, readings) {
  const solver = prepare(input)
  for (const actual of readings) {
    try {
      verify(input, actual, solver.measure(actual))
    } catch (cause) {
      throw new Error(JSON.stringify({ ...input, actual }), { cause })
    }
  }
  return readings.length
}

function range(n) {
  return Array.from({ length: n }, (_, i) => i + 1)
}

// Enumerate multisets of 1 to 3 parts in descending order. The core solver
// accepts jobs beyond the UI's extra guard on the intended first part.
let small = 0
for (const kerf of [0, 1, 2]) {
  for (let a = kerf + 1; a <= 8; a++) {
    for (let b = 0; b <= 5; b++) {
      const stock = b ? [a, b] : [a]
      for (const fresh of [4, 6, 8]) {
        for (let x = 1; x <= 5; x++) {
          for (let y = 0; y <= x; y++) {
            for (let z = 0; z <= y; z++) {
              const parts = [x, y, z].filter(Boolean)
              if (parts.some(n => n !== fresh && n + kerf > fresh)) continue
              small += check({ stock, parts, fresh, kerf }, range(a - kerf))
            }
          }
        }
      }
    }
  }
}
assert.equal(small, 68904)

let large = 0
for (const kerf of [0, 1, 24, 25]) {
  const input = {
    stock: [99999, 1, 25, 26, 99999, 50000, 4, 98765],
    parts: [99999, 1, 1, 25, 26, 49999, 50000, 98989, 1],
    fresh: 99999, kerf
  }
  const last = input.stock[0] - kerf
  const readings = [1, 25, 50000, last - 1, last]
  large += check(input, readings)
  // Put 98,989 first so the intended part fits A even when kerf is positive.
  const parts = input.parts.with(0, input.parts[7]).with(7, input.parts[0])
  large += check({ ...input, parts }, readings)
}
assert.equal(large, 40)

// Enumerate the complete ruler of the starter example, not a distribution
// of real mistakes. Distinguish salvaging a board from needing none anyway.
const example = { stock: [1000, 1000], parts: [620, 590, 374, 374], fresh: 1000, kerf: 3 }
const solver = prepare(example)
const counts = { savesOne: 0, neitherBuys: 0, bothBuyOne: 0 }
const intervals = []
for (const mm of range(997)) {
  const result = solver.measure(mm)
  verify(example, mm, result)
  if (result.saved) {
    assert.deepEqual([result.keep.buy, result.discard.buy], [0, 1])
    counts.savesOne++
    const last = intervals.at(-1)
    if (last && last[1] + 1 === mm) last[1] = mm
    else intervals.push([mm, mm])
  } else if (result.keep.buy === 0) counts.neitherBuys++
  else {
    assert.equal(result.keep.buy, 1)
    counts.bothBuyOne++
  }
}
assert.deepEqual(counts, { savesOne: 89, neitherBuys: 28, bothBuyOne: 880 })
assert.deepEqual(intervals, [[374,374],[377,404],[407,407],[590,590],[593,620],[623,623],[967,967],[970,997]])
console.log('A1 saves one board (mm):', intervals.map(([a,b]) => a === b ? a : a + '-' + b).join(', '))
console.log('Example:', counts)
console.log('All scores and rows verified:', { small, large, example: 997, plans: 2 * (small + large + 997) })


// Cross-check the remeasurement prompt against independently packed stock.
// A feasible sheet can still be beaten at a neighbouring reading.
assert.throws(()=>solver.compare(591,'invalid'))
for (const policy of ['keep','discard']) {
  const cheaper = []
  for (const actual of range(997)) {
    const {exact,readings,savings} = solver.compare(actual,policy)
    const nearby = [actual-1,actual,actual+1].filter(mm=>mm>=1 && mm<=997)
    const optimal = nearby.map(mm=>reference(example,policy==='keep'
      ? [mm,997-mm,1000] : [997-mm,1000]))
    assert.deepEqual(readings.map(r=>r.mm),nearby)
    assert.deepEqual(readings.map(r=>r.rest),nearby.map(mm=>997-mm))
    assert.deepEqual(readings.map(({best:{buy,cuts,longest}})=>({buy,cuts,longest})),optimal)
    const center = optimal[nearby.indexOf(actual)].buy
    assert.equal(center,exact[policy].buy)
    assert.deepEqual(savings.map(r=>r.mm),nearby.filter((_,i)=>optimal[i].buy<center))
    for (const row of savings) {
      assert.deepEqual(row.best,solver.measure(row.mm)[policy])
      assert.equal(row.failed.length,0)
    }
    if (savings.length) cheaper.push(actual)
  }
  const expected = policy==='keep'
    ? [28,29,31,373,375,376,405,406,408,589,591,592,621,622,624,966,968,969]
    : [28,29,31]
  assert.deepEqual(cheaper,expected)
  console.log('Cheaper neighbouring readings for',policy,cheaper.length,'of 997 placements')
}
const exampleCheck = solver.compare(591,'keep')
assert.deepEqual(exampleCheck.readings.map(r=>[r.mm,r.rest,r.best.buy,r.failed.length]),
  [[590,407,0,0],[591,406,1,0],[592,405,1,0]])
assert.deepEqual(exampleCheck.savings[0].best.rows.find(r=>r.id==='A1').ids,[1])
// Both neighbours can help. Keep each comparison separate.
const tie = prepare({stock:[10],parts:[3],fresh:6,kerf:2})
assert.deepEqual(tie.compare(4,'keep').savings.map(r=>r.mm),[3,5])

// Same-profile untapped lengths from the three published enclosure sizes.
// Exercise every integer split with the independent physical packing search.
let enclosureReadings = 0
for (const short of [440,540,640]) {
  const long=short+65
  const job={stock:Array(short===440?4:8).fill(1000),parts:[long,long,...Array(6).fill(short)],kerf:3,fresh:1000}
  enclosureReadings+=check(job,range(997))
}
assert.equal(enclosureReadings,2991)
console.log('Enclosure measurement cases checked independently:',enclosureReadings)
