# Two-minute walkthrough

**0–30 seconds · Draw four boxes.** A carrier can start the clock on arrival or exclude the time before the appointment. It can give 45, 60, 90 or 120 free minutes, round up to 15, 30 or 60 minutes, and charge one of ten hourly rates from $40 through $85. Multiplying 2 × 4 × 3 × 10 gives 240 possible tariffs.

**30–60 seconds · Cross out rules.** Take a 105-minute stop with no early arrival. With 60 free minutes, 45 minutes remain. At $60 an hour, rounding up to half hours gives $60. Quarter hours give $45. Each accepted invoice eliminates every tariff that predicts a different charge. Two identical stops billed at those different prices eliminate everything. The second row tells me where agreement broke down. It cannot tell me which invoice was wrong.

**60–95 seconds · Draw two target rows.** A $10 disagreement repeated 100 times contributes $1,000 of spread. A $100 disagreement once contributes $100. Greedy splitting counts possible rules. Minimax looks ahead at the answers and minimizes the worst remaining sum of those spreads. A tariff can disagree with one reviewer answer before a second mismatch eliminates it. The historical filter is stricter.

**95–120 seconds · Show the result.** In the mixed synthetic batch, three questions left $480 of worst-case spread versus $660 with greedy splitting. That measures uncertainty. There is no payment decision or regret calculation here. Both planners use the same questions and error allowance. I stop when all surviving tariffs agree on the batch. Results depend on accurate history and a catalog that includes the real tariff.
