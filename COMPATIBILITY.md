# oTree demo compatibility

Audited on December 1, 2026 against [oTree's public readymade demos](https://demo.on.otree.org/demo).

All 43 listed demos were opened, and their Payments → Summary screens were inspected. All used the same participant columns:

`# | Code | Label | Progress | stopped_at | Status | Payoff (bonus) | Total`

The session table includes Session config, Session code, Participation fee, Total payments, and Mean payment above Participants. The organizer imports participant rows only and reads config/code separately.

## Browser verification

Each actual page's visible text was imported into the organizer through Source. All **209 participant rows** matched the source Code, Label, Status, Payoff, and Total; session config and code also matched. Blank labels/statuses remained blank. The participant number, Progress, and stopped_at columns were not mistaken for payment fields.

A real Select all → Copy → Paste operation from the public_goods Payments page was also checked, using the browser's HTML and plain-text clipboard formats. Linked Markdown headings and headings copied on separate lines were checked in the browser as well.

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

`node --test parser.test.cjs cash.test.cjs` passes 24 tests, including current-layout empty cells, linked Markdown, vertical headings, custom payment names with auxiliary columns, populated stopped_at, nonzero amounts, sorting, cash calculation, and rounding. The current-layout fixture comes from public_goods; populated stopped_at/custom-name cases are synthetic regression inputs.

The live demo sessions were inspected in their initial state, with zero payments and blank labels/statuses. Games were not completed. The separate PayPal/Venmo tab redirected to admin login and could not be inspected; provider-specific payment exports are outside this Summary-table audit. This audit does not claim support for every custom oTree admin template or future version.
