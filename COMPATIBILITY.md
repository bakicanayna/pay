# oTree demo compatibility

Audited on December 1, 2026 against [oTree's public readymade demos](https://demo.on.otree.org/demo).

All 43 listed demos were opened, and their Payments → Summary screens were inspected. All used the same participant columns:

`# | Code | Label | Progress | stopped_at | Status | Payoff (bonus) | Total`

The session table includes Session config, Session code, Participation fee, Total payments, and Mean payment above Participants. The organizer imports participant rows only and reads config/code separately.

## Browser verification

Each actual page's visible text was imported into the organizer through Source. All **209 participant rows** matched the source Code, Label, Status, Payoff, and Total; session config and code also matched. Blank labels/statuses remained blank. The participant number, Progress, and stopped_at columns were not mistaken for payment fields.

Subsequent requested behavior: an empty source Label now falls back to the `#` participant identifier (P1, P2, etc.) for display, sorting, tooltips, and CSV. Explicit source labels take precedence. The audit above records the original import checks; regression tests cover the new fallback, natural ordering, and preservation of explicit labels.

A later Bandit report (`ud7z5xk5`) supplied Markdown with eight entirely empty header cells. The exact supplied page is retained in `fixtures/bandit-empty-headings.md` as a regression fixture. Missing-heading inference now applies to Markdown and HTML as well as tab-separated text. Browser paste tests confirmed all six reported Bandit identifiers appear as P1–P6. Additionally, all 43 earlier captured demo datasets were rendered as empty-heading Markdown and empty-heading HTML fixtures: all 86 browser imports matched the expected labels, codes, status, payment amounts, and session code. These two additional formats were generated from the captured data rather than copied anew from the demo pages.

A follow-up audit reproduced a reported failure for crazy_eights session `uczci81x`: the browser's actual `text/plain` clipboard omitted the sortable column headings, while the HTML clipboard retained them. The original DOM-text audit did not cover that difference. The parser now recognizes the complete eight-column headerless layout, validating every row's participant number, code, progress, and payment amounts before inferring column positions. Malformed layouts are rejected rather than partially imported.

All **43 demo payment pages** were then reopened. For each one, actual Select all → Copy was performed in the browser. Its full HTML/plain-text clipboard was pasted into the organizer, then its exact plain-text clipboard was pasted separately with HTML removed. All **86 import checks** passed, comparing all **209 rows** to their source payment cells in both modes. The specifically reported `uczci81x` session's two rows also passed. Linked Markdown headings and headings copied on separate lines were checked in the browser as well.

| Demo | Rows checked |
| --- | ---: |
| public_goods | 3 |
| ai_prisoner_dilemma | 6 |
| ai_advisor | 6 |
| ai_chat | 6 |
| adaptive_quiz | 6 |
| bandit | 6 |
| flanker | 6 |
| go_nogo | 6 |
| iat | 6 |
| melody_detection_demo | 6 |
| nback | 6 |
| posner | 6 |
| random_dot_motion | 6 |
| recognition | 6 |
| simon | 6 |
| stop_signal | 6 |
| stroop | 6 |
| task_switching | 6 |
| visual_search | 6 |
| yanny_laurel | 6 |
| choice_based_conjoint | 6 |
| gabor_granger | 6 |
| maxdiff | 6 |
| shop | 6 |
| content_labeling | 1 |
| content_rating_monadic | 6 |
| content_rating_sequential | 6 |
| counting_ones | 6 |
| choice_list | 1 |
| pop_in_field | 2 |
| ranking | 1 |
| continuous_time_slider | 6 |
| dollar_auction | 3 |
| double_auction | 4 |
| fast_consensus | 3 |
| live_bargaining | 2 |
| live_coordination | 6 |
| twitter | 6 |
| crazy_eights | 2 |
| monty_hall | 1 |
| nim | 2 |
| word_search | 6 |
| public_goods_punishment | 4 |

## Regression checks and scope

`node --test parser.test.cjs mapping.test.cjs cash.test.cjs` passes 46 tests, including the reported headerless crazy_eights clipboard, malformed headerless rows, current-layout empty cells, linked Markdown, vertical headings, custom payment names with auxiliary columns, populated stopped_at, nonzero amounts, sorting, cash calculation, and rounding. The current-layout fixture comes from public_goods and the headerless regression fixture from crazy_eights; populated stopped_at/custom-name cases are synthetic regression inputs.

The live demo sessions were inspected in their initial state, with zero payments and blank labels/statuses. Games were not completed. The separate PayPal/Venmo tab redirected to admin login and could not be inspected; provider-specific payment exports are outside this Summary-table audit. This audit does not claim support for every custom oTree admin template or future version.

## Manual mapping for other layouts

Unrecognized tables now open a manual mapping preview rather than requiring another game-specific parser. HTML, raw HTML, Markdown, tab-separated text, CSV, semicolon-separated text, and aligned text share the same mapping and row validation. Browser checks covered unknown HTML, raw HTML, Markdown, tab-separated and CSV layouts, explicit Label versus participant-number choices, header correction, saved mappings after refresh, reimport with saved choices, Clear all, and the downloaded mapped CSV. Known oTree imports remain automatic. Mapping requires preserved cell separators and valid decimal-point payment amounts; it does not reconstruct arbitrary flattened text or infer a currency conversion.
