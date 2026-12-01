# oTree Payments

A browser-only participant payment organizer. Built with Codex.

Live site: https://bakicanayna.github.io/otree-payments/

Open `index.html` directly in a browser, or serve this directory with any static server. No installation or build is required.

Copy the entire oTree Payments page, then paste into the input. HTML clipboard tables, tab-separated browser text, and Markdown tables are supported. Only participant rows are displayed, with empty cells preserved.

Use **Sort by** and **Order** for Label, Code, Status, Payoff (bonus), or Total. Label defaults to ascending natural order (1, 2, 10). Empty values always sort last; ties keep their original order.

Payment headers can use alternate names such as Bonus, Earnings, Reward, Total payment, Final payout, or Amount due. The source names appear in the table, sort menu, and CSV export. In the original Code / Label / [Progress] / Status layout, two custom payment headers are also accepted: the first payment column is the bonus, and the second is the total. Recognized payment headers may appear in a different column order.

Each column header has a checkbox to toggle highlighting. Label and Total are highlighted by default. Highlighted cells in the same displayed row share a color: light blue on odd rows, light yellow on even rows. The colors follow the current display order after sorting. Download CSV exports the current sorted rows; CSV does not carry visual highlighting.

Pasted data is processed in browser memory. The app does not send or persist participant data. Reloading clears imported data.

Run the parser checks with `node --test parser.test.cjs`.

## Disclaimer

This tool is provided “as is,” without warranties. The creators accept no responsibility for errors, discrepancies, or losses arising from its use. Always verify participant details and payment amounts against the original oTree records before making payments. Pasted data is not uploaded or saved by this tool; CSV files are saved only when you choose to export them.
