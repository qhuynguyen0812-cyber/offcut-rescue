# Offcut Rescue

**A 620 mm rail came out at 605. Can you still finish the job with the boards you have?**

[Open the planner](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/) · [Review six simulated jobs](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#workshop) · [Find the two mismatches](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#equal-totals) · [Check the math](#why-the-search-is-exact)

Offcut Rescue replans a small cut list after the first piece has already been separated. It compares the minimum number of new boards with that piece available and with it set aside. Both plans keep the other half. The printed sheet labels the sources, parts and leftovers so the next person can check the plan.

![The 605 mm piece becomes the 590 mm rail, and board B supplies the original 620 mm rail.](images/rescue.png)

## Can the workshop total hide a mistake?

A teacher reviewing the wood used by a class sees exactly one metre in the plan and one metre in the log. Before ordering next week's stock, the teacher needs to know which jobs matched. [Open the four simulated files](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#equal-totals). Offline, choose **Review files** and then **Try equal totals**.

![Two plans and two workshop reports each total 1,000 mm. Neither job matched.](images/equal-totals.png)

| File | New stock planned | New stock opened | What to check |
| --- | ---: | ---: | --- |
| 01 | 1,000 mm | 0 mm | The fixed layout protects against a 1 mm error. At exactly 590 mm the piece fits a rail without a trim. |
| 02 | 0 mm | 1,000 mm | The layout fits. The report alone cannot tell us why an extra board was opened. Ask the maker. |
| 03 and 04 | Excluded | Excluded | One rack has two conflicting records. Review the original job sheet before choosing. |

Open **04**. Both files describe the same 607 mm reading and zero new boards. The simulated job sheet records 12 mm kept. File 04 claims 28 mm. From 2,000 mm of stock, subtract 1,958 mm of parts and five 3 mm saw cuts. Only 27 mm can remain.

Choose **Review file 03**, then **Use file 03 as final**. One of three jobs now matches the plan. Known retained length becomes 32 mm, from 0 + 20 + 12. The total new stock stays at one metre on each side. The report still shows a metre over plan and a metre under it. **Undo choice of file 03** restores the first comparison. The source files stay untouched.

The CSV records the chosen row as `selected` and its other versions as `superseded`. Those excluded rows have a reference to the chosen file and blank amounts. A new batch or closing the review clears the choices. Export before closing. No identifying file names enter the CSV.

[See the phone comparison](images/compare-reports.png) · [Run the review tests](batch.test.cjs)

## Check the estimate against a job

Open [the planner](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/) in a browser. On the display rack, choose **Check parts**, check all four lines, finish review and choose **Log outcome**. Practice is the default. Enter zero new boards. The 605 mm example allows up to 27 mm after saw cuts. Try 28, then 15. Clear a part to put the log on hold. Saving a job downloads a local JSON file that can be opened offline.

**Workshop** is for a job someone actually measured. The two plans are estimates. A report can compare board counts with a plan, but it cannot establish what would have happened with the other policy. The application collects no identity and sends nothing over the network.

**Summary CSV** provides one row for the first job. Keep only one export of each job when reviewing a batch. The shop difference is populated only for a complete, plausible self-report. Negative means fewer boards were reported than planned. Blank means unmeasured or unavailable. Explicit zero means zero. Practice data, incomplete checklists, earlier records of unknown origin and inconsistent quantities are flagged. **Export CSV** is the per-part list. It is separate from the summary.

The maximum possible kept length excludes the first cut from the remaining pieces and subtracts all subsequent full kerfs. At the minimum board count this uses the solver's minimum cut count. For another count it minimizes cuts across feasible assignments with that supply. Extra untouched boards can be retained at full length. This upper bound cannot establish which shape or quality of offcut was useful.

In the workshop edition folder, run `node --test outcome.test.cjs kept.test.cjs batch.test.cjs`. These 33 tests cover individual reports, physical limits and batches. A separate simulator checks physical placements for 15,360 inputs, including zero kerf and unequal measured pairs.

[Phone layout](images/mobile.png) · [Practice record](images/practice.png)

## What actually happened in the workshop?

[Open a simulated review](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#workshop) or choose **Try six examples** below the single-job report. Expand each row to see the arithmetic or the reason it was set aside. Close the review to return to your original checklist.

![Three jobs count. The third opened a 1,200 mm board that the plan did not require.](images/workshop.png)

| File | A1 | Planned new stock | Reported new stock | Decision |
| --- | ---: | ---: | ---: | --- |
| 01 | 605 mm | 0 | 0 | Count once. The log records 15 mm kept. |
| 02 | 591 mm | 1,000 mm | 1,000 mm | Count. The recorded 0 mm kept is a measurement. |
| 03 | 593 mm | 0 | 1,200 mm | Count. The kept length is unknown. |
| 04 | 605 mm | — | — | Same report as 01. |
| 05 | 620 mm | — | — | Practice. |
| 06 | 594 mm | — | — | 28 mm kept exceeds the 27 mm material limit. |

The three comparable plans called for **1,000 mm** of new stock. The example reports say **2,200 mm** were opened. File 03 accounts for all 1,200 extra millimetres. Ask why the maker opened the board before changing the algorithm. A clamp clearance, a defect or a different grade could matter. None of those causes is recorded here.

**Try your files.** Use **Review files** and choose up to 24 saved job JSON files, each at most 16 KiB. Select the final file for each first job. A new selection replaces the review. The tool recalculates each plan, including the selected fixed layout, and checks the reported supply against the physical cutting limit. Pending checklists, inconsistent measurements, shared two-job stock and missing or practice logs are excluded. The summary of a single job also holds back a comparison while its two measured halves disagree with board A or while a second plan shares the stock.

**Check for revisions.** Jobs are grouped by board A, remaining stock, part lengths, kerf and the first reading. Equal workshop reports count once. When quantities or layouts differ, the group stays out until a reviewer explicitly selects one eligible version. File order does not decide which one counts. Separate jobs with identical dimensions can collide. Changed measurements can hide duplicates. The files have no persistent customer or job identifiers. Check the file list and review independent identical jobs one at a time.

**Export the evidence.** The batch CSV gives the file number, decision, related rows, planned and opened lengths and known kept lengths in millimetres. Excluded rows leave amounts blank. File names stay on screen and are omitted from the export. Simulated output is marked on every row. Only combine jobs with comparable stock. Length alone cannot measure material value, carbon or waste prevented.

### A small field test a workshop can run

1. Before cutting, write down the original plan, the replacement length and any damaged or unusable stock. Use one material and cross-section for the batch.
2. After the first cut, measure both pieces and reconcile them with the original board and kerf. Check clamping and tool clearance independently. Save the plan the maker chooses.
3. After the job, check the parts, log new boards opened and measure the pieces kept if possible. Keep a short separate note about any change to the plan. Save the final file.
4. Review one final report per job. Inspect every mismatch and record exclusions. A useful first measure is the fraction of jobs that matched the planned purchase count, with the number excluded shown alongside it. Track whether retained pieces actually get reused before claiming avoided waste.

These are proposed steps. The example above is simulated. No workshop observations have been collected.

## Why can an extra millimetre cost a purchase?

[Try a published set of lengths](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#enclosure). Take four 1,000 mm lengths of identical material. We need two 505 mm parts and six 440 mm parts. Suppose the first piece came out short. Switch between the three measurements under **Which readings avoid a purchase?**

| First piece | Other half after 3 mm kerf | Additional stock | Reason |
| ---: | ---: | ---: | --- |
| 440 mm | 557 mm | 0 | The first piece is exactly the length of a shorter part. |
| 441 mm | 556 mm | 1 | A 1 mm trim cannot absorb the full kerf. Only seven of the eight parts fit on the remaining stock. |
| 443 mm | 554 mm | 0 | The first piece can now supply 440 mm after the 3 mm cut. |

At 440 and 443 mm, put a 505 on A2. The other three lengths can take 505 + 440, 440 + 440 and 440 + 440. At 441 mm, A1 supplies nothing, A2 holds at most one part, and each full length holds at most two. This gives a check on the result without running the solver.

**Source and scope.** The part counts and dimensions come from [Rat Rig’s V-Core 3.0 enclosure parts list](https://github.com/Rat-Rig/V-Core-3/blob/4f5d91f42c9a9f7ec346c73728fa6329491aad8c/docs/src/bom/3.0/V-Core%203%20Enclosure%20Kit%20Public%20BOM.csv#L63-L89), lines 67–68, 77–78 and 87–88, [source licence](https://github.com/Rat-Rig/V-Core-3/blob/4f5d91f42c9a9f7ec346c73728fa6329491aad8c/LICENSE). Only the two size-specific entries without a tap mark are used per size. The eight parts share a profile. This is a one-dimensional test of lengths, not a fabrication guide or a complete enclosure. Starting quantities, cuts, measurement errors and the 3 mm kerf are simulated. No hardware was built or savings measured.

| Enclosure size | Simulated 1 m lengths in stock | Readings needing no purchase with A1 | Without A1 |
| --- | ---: | ---: | ---: |
| 300 mm | 4 | 339 | 112 |
| 400 mm | 8 | 911 | 455 |
| 500 mm | 8 | 711 | 355 |

**How to verify.** Run `node ranges.cjs` and `node verify.cjs`. For each set we test all 997 integer readings of A1 after the first cut under each policy. The first test compares the displayed ranges with reoptimising each layout, plus 6,262 more readings on 360 generated jobs. The second packs the same three sets independently, comparing purchases, further cuts, longest leftover and all assigned parts. Counts describe this grid only.

**Why the ranges can have holes.** For a nonempty subset, let E be the sum of its lengths and the kerfs between parts. The subset fits exactly at E or anywhere from E plus one kerf upwards. For every pair of disjoint subsets assigned to A1 and A2, check that the remaining parts can fit the intact stock. Reflect A2’s allowed ranges about the fixed combined length, intersect with A1’s, then merge the resulting integer intervals. With discard selected, A1 gets the empty subset. This does not scan all 99,999 possible lengths.

The range view applies to the first job only. Each measurement can use a different layout. It hides when you measure A2 separately or lock a single layout, since those change the question.

## Would you buy the spare board?

[Start with 727 mm](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#tail-727). Job one takes 374 mm from A1 and loses 3 mm to the cut. That leaves exactly 350 mm for job two. Read the three rows under **Both jobs**, then choose **Use one layout for both jobs**. You can print either plan with its measurement check.

| A1 entered | Exact plan, boards / further cuts | Exact layout still fits | One layout for all readings, boards / further cuts |
| --- | ---: | ---: | ---: |
| [727 mm](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#tail-727) | 1 / 5 | 1 of 3 | 2 / 6 |
| [745 mm](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#two-jobs) | 1 / 6 | 3 of 3 | 1 / 6 |
| [753 mm](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#tail-753) | 1 / 5 | 1 of 3 | 1 / 6 |

Boards are new purchases across both orders. Each example varies A1 by ±1 mm, recalculates A2 and keeps all part sizes fixed. At 726 mm the first job succeeds but its 349 mm tail is too short. At 728 mm the 351 mm tail leaves only 1 mm to trim with a 3 mm kerf. Remeasuring can settle whether the saving is available. The extra board is the cost of committing to one layout in advance.

At 753 mm the two later parts fit end to end with one cut. Splitting them across boards costs one additional cut and preserves the purchase count throughout the range. At 745 mm the original reservation already covers the range, so there is no switch to make.

## Why keep two shorter pieces?

[Open the two-job example](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#two-jobs). The rack has a 745 mm first piece. Next comes an order for 350 and 400 mm. Try **Print both jobs** for the separate reservation sheet.

| Plan | Remnants after the first job (mm) | Buy now | Buy later | Further cuts across both jobs |
| --- | --- | ---: | ---: | ---: |
| Follow the original sheet | 745, 252, 30 | 1 | 1 | 6 |
| Reserve for the second job | 368, 252, 407 | 1 | 0 | 6 |

The single-job tie breaker keeps a long piece intact. Both new parts would have to use that one piece. Even with a perfect end fit, 350 + 3 + 400 needs **753 mm**. Instead, take a 374 mm part from A1 now. Its 368 mm tail can supply the 350 mm part, and the 407 mm tail of B can supply 400 mm. The two jobs together need one fewer 1,000 mm board with the same number of cuts. Change the later lengths to `350, 392`. They fit exactly in 745 mm, so the saving disappears.

This compares against the specific first sheet shown above, followed by an optimal plan for its remnants. Other first sheets with the same purchase count can have different outcomes. Nothing from the second job has to be made early.

### How the reservation works

For each board, the search assigns a subset of up to nine parts across the two jobs. A new board counts toward the first purchase only if it carries a first-job part. The search minimises first-job purchases, then total purchases, then total cuts, then maximises the longest final remnant. First-job parts come before second-job parts on each board. If both jobs share a board there must be a full separation between them. The program replays both stages and checks every leftover against the combined solution. Equal lengths keep their job labels. The first comparison uses the entered lengths. The planner then replays the same part IDs and cut counts at each valid reading, recording the first failing stage per board. If a layout fails, the alternative applies the same priorities to layouts that work at every reading. Its tie breaker uses the entered lengths. If you measured A2 separately the grid varies both pieces independently. The test covers whole millimetres with a fixed kerf and unchanged stock elsewhere. It does not predict measurement error.

Run [`node both.cjs`](both.cjs) with Node.js 22+. An independent search places parts into all physical remainders in parallel and checks both stages. It tested 4,610 small constructed cases across 23,190 readings, including zero kerf and the 99,999 mm boundary. The script also checks the three examples above.

Run `node reserve.cjs` to check the example, small cases and the nine-part limit. A separate enumerator tries each legal placement in job order, tracks every cut and compares the objectives for 15,001 cases. An additional limit case checks the returned plan without exhaustive enumeration. These constructed cases test correctness. They cannot estimate the fraction of customers who would save stock.


## The first piece is perfect. Why are we still short?

[Open the two-piece example](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#two-pieces). A1 is exactly 620 mm. With a 3 mm kerf, a board listed at 1,000 mm should have 377 mm left. The old check always calculated A2 from A1, so it could never test 620 and 376 together.

| A1 | A2 | Can A2 supply P3? | New boards |
| ---: | ---: | --- | ---: |
| 620 | 377 calculated | 374 mm plus the full 3 mm trim fits | 0 |
| 620 | 376 measured | Only 2 mm remain for the trim | 1 |
| 620 | 374 measured | The part already fits exactly | 0 |

Choose **I measured A2 too** for your own job. The plan uses both measurements. The stock list stays intact. In the example the pieces and first kerf account for 999 mm. Resolve the 1 mm discrepancy before relying on the sheet. It could reflect the board, the measurements or the cut. The model cannot tell which. Switch back with **Calculate A2 instead**.

The grid varies the two measurements independently by ±1 mm. Each cell answers two questions. How many new boards would the best plan need there? Would the current assignment and cut counts still work? At 620 / 376 the exact plan fits three of nine pairs. **Use one layout** covers all nine at the same purchase count with one additional cut. The purchase figures then describe that fixed layout. The scenarios are a sensitivity check, not odds of success.

The first piece is at least 1 mm, A2 can be zero, and the implied original length including kerf cannot exceed 99,999 mm. A board that varies must accommodate every cut at its shortest valid length. A single layout that works there with those cuts also works at all larger lengths, subject to the zero-kerf rule below. The planner replays that layout at every valid pair. The sheet and leftover lengths use the entered measurements.

Run [`node pairs.cjs`](pairs.cjs). A separate search places parts into physical remainders under both policies. It compares 71,856 single-pair optima and 8,654 fixed optima, including empty remainders, repeated pieces, zero kerf and the upper length limit. It also checks the row assignments, failed boards, part IDs and material balance. All examples here are simulations.

## When a working sheet costs more

Select **591 mm · Can you buy less?** under the [cutting map](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#planner). The sheet works at all three readings. It still calls for an extra board. Open the comparison to trace P2, the 590 mm rail.

| A1 reading | A2 remaining | P2 comes from | Minimum new boards |
| ---: | ---: | --- | ---: |
| 590 mm | 407 mm | A1, already the right length | 0 |
| **591 mm** | **406 mm** | **New 1** | **1** |
| 592 mm | 405 mm | New 1 | 1 |

At 591 mm the required trim would be narrower than the 3 mm kerf. Remeasure both pieces. If the reading really is 591, keep the current sheet. If it is 590, enter the corrected length to recalculate. Previewing another reading never changes the measurement or sends the alternative assignments to the printer.

The old green status checked whether a map still fit. An independent search found **18 of the 997** starter readings where that answer was yes but a neighbouring measurement could reduce the purchase with A1 retained. Discarding A1 gave **3 of 997**. These are counts on a simulated ruler. Run [`node verify.cjs`](verify.cjs) to check each comparison against a separate search, including the endpoints and a small job where both neighbours beat the centre.

## Same purchase, different layout

Select **751 mm · Can the map fail?** in the [cutting map](https://qhuynguyen0812-cyber.github.io/offcut-rescue/genhacks/#planner). At 750, 751 and 752 mm the job needs one more board. Can you print one sheet for all three readings?

| Plan | Where the two 374 mm parts go | New boards | Cuts remaining | Works at |
| --- | --- | ---: | ---: | --- |
| Exact at 751 | Both on A1 | 1 | 3 | 751 mm only |
| **Use one layout** | One on B and one on New 1 | 1 | 4 | 750, 751 and 752 mm |

At 751 mm, two 374 mm parts and one 3 mm cut fill A1 exactly. At 750 they do not fit. At 752 the 1 mm left over cannot accommodate a full trim. Switching layouts costs one more cut and keeps A1 intact. At **590 mm** the tradeoff is different. One layout would require an extra board, so it is worth measuring again before buying.

The first version checked purchase counts at nearby lengths. Replaying the chosen map across the starter example exposed **15 of 997** readings where a neighbouring length invalidates the sheet. At **246, 751 and 997 mm** all the valid purchase counts stay the same. The demo now names the affected board and offers an alternative without changing the default optimum.

### How to verify the new mode

A fixed layout keeps the part IDs on the same boards with the same number of cuts at every valid whole-millimetre reading within ±1 mm. A2 moves in the opposite direction to A1. An exact ending cannot work at two different lengths, so each used, varying board needs space for every cut at its shortest. For a zero-width kerf it must have a positive remainder even there. Other boards still allow exact endings. Purchases, cuts and longest remainder are optimised in that order, with the last criterion measured at the entered length. Check physical clearances separately.

Run [`node layout.cjs`](layout.cjs) with Node.js 22+. A separate search tracks physical remainders at all readings together, keeping a part placement only if it consumes the same number of cuts in each case. All **73,994** fixed layouts matched the independent optimum across 36,000 small inputs and 997 starter readings under both policies. The script also replays each exact layout to verify the warnings. These are simulated checks.

## A one-minute test

1. Open the example. Two 1,000 mm boards need to supply 620, 590, 374 and 374 mm parts. The first cut cost 3 mm. A1 is 605 mm and A2 has 392 mm left.
2. Pick **Discard A1**. The remaining boards total 1,392 mm for 1,958 mm of parts. One replacement is necessary.
3. Pick **Reuse A1**. A1 supplies 590, A2 supplies 374 and B supplies 620 and 374. The two original boards account for 1,958 mm of parts, 15 mm of kerf including the first cut, and 27 mm left over.
4. Try **590**, **591** and **593**. In this conservative model, a 590 mm piece is already finished. At 591 mm there is no room for a full 3 mm trim to 590. At 593 mm there is. Watch the ±1 mm check flag a fragile decision.

## Using a real cut list

Use straight, interchangeable stock of the same material and cross-section. Enter the original lengths in order, board A first. Enter the intended part first in the second box. A repeated length is a separate part. Enter the actual piece length after cutting, the kerf, and the length sold as a replacement.

The tool accepts positive whole millimetres up to 99,999, a kerf from 0 to 25 mm, 8 original boards and 9 pieces at most. The first cut must be a separation within A. Each required piece must also fit on a fresh board by itself. No network, accounts, telemetry, or saved input. To use offline, extract the repository and open `index.html` in a modern browser.

## Why the search is exact

For a nonempty set of n pieces on one board, reserve the n − 1 internal kerfs. The remaining length after the pieces must be zero or at least one more kerf. The first case ends at the edge. The second case separates the last part and leaves the residue. The order of pieces does not change this calculation.

`solver.js` stores a best assignment for every subset of required part IDs. When a board is added it tries every submask that fits and combines it with the previous best for the complement. Every feasible assignment partitions this way. Equal lengths retain distinct IDs. A fresh board is charged only when used. One per required piece suffices as an upper bound.

The comparison minimises purchases, then additional cuts, then maximises the longest single remaining piece. Each extension preserves this ordering or makes two results tie. The search uses O(B × 3ⁿ) time and O(B × 2ⁿ) retained states for B available and potential replacement boards. The UI also recalculates for both neighbouring valid integer measurements.

## When does keeping A1 change the purchase?

Try **620 → 621 → 623 mm** in the starter example. At 620, A1 fits P1 exactly. At 621, the extra millimetre is too narrow for a full trim. A2 is now 376 mm, also too close to 374 for a full trim. At 623, A1 can be trimmed to 620 and A2 is exactly 374.

| New boards with A1 | New boards without A1 | First-piece readings |
| ---: | ---: | ---: |
| 0 | 1 | 89 |
| 0 | 0 | 28 |
| 1 | 1 | 880 |

All 997 whole-millimetre readings are counted once. Keeping A1 saves one board at **374, 377–404, 407, 590, 593–620, 623, 967 and 970–997 mm**. These intervals apply only to this cut list. The counts say nothing about how often real cuts go wrong.

### Reproduce the comparison

Run [`node verify.cjs`](verify.cjs) from the `genhacks/` directory with Node.js 22 or newer. The script independently places each part into a physical remainder or a new board. It compares the purchase count, additional cuts and longest remnant, then replays each row to check the board labels, part IDs and length balances.

| Cases | Inputs | Plans checked |
| --- | ---: | ---: |
| Small solver grid | 68,904 | 137,808 |
| Eight boards and nine parts, two part orders | 40 | 80 |
| Every reading of the starter example | 997 | 1,994 |

The grid covers first boards up to 8 mm, an optional second board up to 5 mm, one to three parts of 1–5 mm, kerfs of 0–2 mm and replacements of 4, 6 or 8 mm. Parts are listed in descending order. The grid excludes parts that cannot fit a replacement individually. It tests every valid split for each remaining input. The form also checks that the intended first part fits board A. The limit cases sample five readings at each of four kerfs. These tests supplement the proof above and exercise the exact mode from the [original entry](https://github.com/qhuynguyen0812-cyber/offcut-rescue/blob/967485c08f6ddb672b98366732a3ca26574fb618/solver.js).

## Testing and changes

The workshop revision was checked with simulated files in Chrome, Edge and WebKit. The tests exercise choosing and undoing a correction, a 24-version conflict, keyboard focus, invalid file replacement and CSV exports. These are browser checks at simulated viewport sizes, including 320 px. No physical phone was used.

Run `node check.cjs` with Node.js 22 or newer. No installation is required. An independent recursive simulator places one piece at a time into physical remainders, including fresh boards. The suite compares all three objective values for both policies on 700 reproducible small jobs. It also checks every ID and each board's length balance. The interface was exercised at sixteen widths from 320 to 1440 pixels, including keyboard use, invalid values and print styling.

The first layout showed one answer. The boundary cases above motivated the sensitivity strip. A browser run also revealed that identical frame pieces could swap labels even when the first one was on target. Equal parts now use the order on the sheet. These are software checks. No physical builds or user study have been conducted.

No sanding, partial kerfs, bevels, grain, joints, defects, trim allowances or clamping clearances are modelled. Check the actual remainder and feasibility independently. This is a planning prototype.

## Project credits

Quang Huy is the project owner and entrant for Silicon Valley Buildathon and GenHacks. OpenAI Codex generated the implementation, interface, tests and documentation with AI assistance disclosed in the entry. The project uses native HTML, CSS and JavaScript. Playwright was used for browser checks and screenshots. The graphics use Canvas, CSS and inline SVG. Geist and Geist Mono are distributed under the license in fonts/OFL.txt.
