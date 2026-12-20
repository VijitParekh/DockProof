# DockProof | Freight detention fee analysis

A truck spends 105 minutes at a warehouse. The first hour is free. The carrier charges $60 an hour. **Should the invoice be $45 or $60?**

Both amounts make sense. Billing in 15-minute increments gives $45 for the remaining 45 minutes. Rounding up to the next half hour gives $60. Across 100 identical stops, that one detail changes the bill by $1,500.

I built DockProof to answer two questions. Which billing rules fit the invoices we've already accepted? When those rules disagree about the next batch, what should we ask first?

![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F0DB4F?logo=javascript) ![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python) ![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs) ![Engine tests](https://img.shields.io/badge/Engine_tests-9_passing-16836B) ![Version](https://img.shields.io/badge/Release-2.0.1-10383C)

## Engineering highlights

- **Rule inference.** The [JavaScript engine](src/engine.js) combines clock start, free time, billing increment and hourly rate into 240 candidate tariffs. Two sample invoices narrow the field to 14.
- **Decision theory.** A minimax search looks up to three questions ahead. It prioritizes the dollar impact of uncertainty across the batch, so a small disagreement repeated over many stops can drive the next question.
- **Benchmark design.** On the mixed synthetic batch, three questions left a worst-case fee spread of **$480 versus $660** with greedy splitting. The [benchmark](benchmark.js) checks every allowed single-answer mistake. The $180 difference measures uncertainty, not savings.
- **Independent verification.** A [Python verifier](verify.py) recalculates each fee range from the exported history using integer cents. [Browser tests](tests/break_test.py) check that contradictory rows and failed imports block stale exports.

## Demo

[Download DockProof.html](https://github.com/VijitParekh/DockProof/raw/refs/heads/main/DockProof.html) and open it locally. No server, account or API key is required. Choose **Use demo answer** three times to reach a modeled total of $450.

![DockProof showing the sample invoices, candidate question and remaining fee ranges](preview.png)

## How the review works

```mermaid
flowchart TD
    A[Accepted invoices] --> B[Filter 240 tariffs]
    B --> C{Any tariffs left?}
    C -->|No| D[Flag conflict and block export]
    C -->|Yes| E{Do target fees agree?}
    E -->|No| F[Select a hypothetical stop]
    F --> G[Apply reviewer answer]
    G --> C
    E -->|Yes| H[Report agreed fees]
    H --> I[Replay evidence in Python]
```

To check conflicts, import **examples/conflict.csv** as the history and leave the default targets in place. Both stops have identical times. A costs $60 and B costs $45. Each charge is possible on its own. Together they rule out every tariff. Reverse the rows and A becomes the first incompatible row. The app withholds estimates and disables export in both orders.

## Workflow

1. Open **Import historical invoices and target stops**. Choose files or paste CSV. Use one shared tariff. Historical rows must contain accepted detention fees alone, in dollars per stop. Disputed invoices, unrelated surcharges and multiple contracts can invalidate the result.
2. Load the targets. If every remaining tariff agrees on every target, review ends immediately. If history eliminates every tariff, the app reports the first row that emptied the candidate set. That row may be correct and an earlier row wrong.
3. If any target fee remains ambiguous, answer the proposed question. **Other** represents every value outside the displayed options. One mistaken reviewer answer is allowed across the entire session. Historical fees must match exactly. Undo is available. Demo answers are disabled for imported data.
4. Export JSON to replay the result with verify.py. All JSON monetary amounts are integer cents. CSV fees are USD. Reloading clears imported data.

## How the questions work

The engine tracks how many reviewer answers disagree with each tariff. Two mismatches eliminate a tariff. If the true tariff fits the history and the reviewer makes at most one mistake, that tariff survives. Review stops once every surviving tariff gives the same charge for every target line. Several tariffs can still be possible.

For each target line, subtract the smallest possible fee from the largest and multiply by the number of stops. Sum those spreads. A $10 difference across 100 stops contributes $1,000. A $100 difference on one stop contributes $100. The planner looks for the question that leaves the smallest worst-case sum after the remaining questions. Greedy splitting only counts how evenly the answers divide the tariffs.

The planner generates 27 stops from nine dwell times and three early arrivals. For each question it simulates all distinct answers, recurses on the surviving states and chooses the smallest worst terminal width. With more than 40 surviving tariffs it limits search to one step for responsiveness. If one mistake is still possible for every candidate, one-step worst cases tie. It breaks ties by minimizing the sum of squared label frequencies, then by question order. Other groups all answers outside the offered values. Constant questions are skipped because an adversary can leave the state unchanged. Repeated questions are allowed. With 40 or fewer tariffs the depth cycles through three, two and one according to the total answer count.

## Model and data

- The four-part Cartesian grammar generates 240 tariffs. Rates range from $40 to $85 per hour in $5 steps. Free minutes are 45, 60, 90 or 120. Started billing blocks are 15, 30 or 60 minutes. Early time is included or excluded before subtracting free minutes. The simulator excludes early time with 60 free minutes and 30-minute blocks.
- Use simple unquoted CSV. The parser trims spaces around fields and skips blank lines. Editing either input clears the previous results until both CSVs pass validation. The historical schema in examples/invoices.csv accepts 1–50,000 rows with distinct IDs and nonnegative USD fees with up to two decimals. File uploads are limited to 5 MB each. Keep the header in examples/batch.csv. IDs are unique ASCII letters, digits, hyphens or underscores up to 24 characters. Dwell is total minutes on site, 0–1440. Early is the portion before appointment. Count is 1–10000 copies of that stop. Use 1–200 rows.
- Each row shows possible total fees for its count. Width sums the row spreads. Different rows can attain extremes under different tariffs. Width is neither a bill nor expected savings.
- Evidence exports include batch IDs and answers. The independent verifier checks mathematical consistency, not provenance, planner optimality or whether the reviewer told the truth. Do not authorize payments from this prototype.

## Reproduce

Run from the repo root with Node 20+ and Python 3.10+. Only the optional browser test needs Playwright.

```sh
python build.py
node --test tests/engine.test.js
node benchmark.js
node benchmark.js examples/early.csv
node benchmark.js examples/late.csv
python verify.py examples/evidence.json
# Optional browser test
python -m pip install playwright
python -m playwright install chromium
python tests/ui.py
python tests/break_test.py
```

The browser test refreshes examples/evidence.json. Set CHROME to use an existing Chromium executable. Source lives in src. Rebuild after edits.

## Synthetic benchmark

Worst remaining summed range in dollars after up to three questions. Both strategies start from the same 14 tariffs compatible with examples/invoices.csv. Initial width is measured after filtering. The benchmark accepts 1–40 survivors.

| Batch | Initial | Greedy | DockProof | DockProof paths |
|---|---:|---:|---:|---:|
| Mixed | 1020 | 660 | 480 | 210 |
| Early arrivals | 2160 | 930 | 360 | 238 |
| No early arrivals | 780 | 720 | 300 | 186 |

The baseline chooses the most even split by sum of squared label frequencies. It uses the same error filter and questions, ignoring downstream dollars and future moves. benchmark.js enumerates each surviving hidden tariff and every possible single wrong choice (including Other), plus truthful runs. Path counts differ by available labels and early stopping. It checks retention of the true tariff and exact agreement between observed worst case and the planner forecast. meanClean averages honest runs uniformly over tariffs. For early arrivals both methods averaged $190.71 with honest answers. The three hand-built batches do not establish real-world performance or superiority over other planners.

## Limitations

One important limitation remains. Historical invoices must be accurate, and the underlying tariff must exist within the generated rule space. Real-world validation is still outstanding.

## Related work

[Freight Audit Engine](https://github.com/sayedRaheel/freight-audit-engine) covers contract-based invoice checking. [Active Robust Preference Elicitation](https://github.com/duncanmcelfresh/ActiveRobustPreferenceElicitation) explores how to choose questions under uncertainty.
