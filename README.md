# oTree Payments

A browser-only participant payment organizer. Built with Codex.

**Live site:** https://bakicanayna.github.io/pay/

Copy the entire oTree Session Payments page and paste it into **Source**. HTML clipboard tables, tab-separated text, and Markdown tables are supported. The app extracts participant rows and preserves empty cells. No installation or build is required; `index.html` also works directly in a browser.

Both legacy and current oTree Payments layouts are supported, including the current `#` and `stopped_at` auxiliary columns, sortable linked headings, and session summaries above the participant table. These auxiliary columns do not shift the five displayed payment fields. See [the demo compatibility audit](COMPATIBILITY.md) for the checked formats and scope.

Some browsers omit the sortable column headings from the clipboard. The current eight-column oTree layout is also recognized with missing or empty headings in tab-separated text, Markdown, and HTML. Participant numbers, codes, progress, and payment amounts validate the complete table before importing it. Blank Markdown header rows and separators are ignored; session and summary tables stay separate.

## Review payments

Participants start in ascending natural Label order (1, 2, 10). Sort by Label, Code, Status, Payoff, or Total; empty values always sort last. Alternate payment headings are supported and preserved in the table, sort menu, and CSV.

When the source Label is empty, the `#` column's participant identifier (P1, P2, etc.) is used as the displayed/exported Label. Explicit labels take precedence. These identifiers sort naturally as P1, P2, P10; if neither a Label nor a participant identifier is available, the Label remains empty.

After import, Focus view hides Source and expands the review area. **Edit source** reopens the input without losing the table or display settings.

## Map unfamiliar columns

Recognized oTree layouts still import automatically. If the table cannot be recognized, **Map columns** opens with a payment preview. The same button is available after an automatic import to change the Label source, including choosing the `# / P1, P2…` column instead of a custom Label.

Select the source table when a copied page contains several tables, and check whether its first row contains column names. Choose the Label source and full payment amount. Code, Status, Bonus, and a fallback for empty labels are optional. You can explicitly choose Row number when no identifier column is available.

The preview shows up to five participant/payment pairs. **Use these columns** validates every payment and row width before importing; conflicting amount selections, missing identifiers, and invalid amounts block the import. Optional missing bonuses stay empty. Cancel leaves an already imported table unchanged. Applied mappings survive normal refreshes in the current tab; a new paste starts fresh, and Clear all removes the source, mapping choices, and table.

Mapping supports clipboard HTML tables, raw HTML source, Markdown tables (including empty headings), tab-separated text, quoted CSV, semicolon-separated text, and text aligned with two or more spaces between columns. Plain text needs intact column boundaries; text that has lost those boundaries cannot be mapped reliably. Payment values use decimal points, with optional dollar/euro/pound/lira symbols and comma thousands separators. The cash calculator still uses USD denominations.

Use **Columns** to select the fields to display, or choose **Label + Total**. The table becomes narrower for fewer columns. Entire rows alternate light blue and light yellow. Click a participant row to mark it purple while preparing payments. Multiple marks accumulate; clicking a marked row removes its mark. Clicking outside the table surface clears all marks. Marks survive normal refreshes in the same tab and reset on a new import or Clear all. Enter or Space also marks a focused row. Large sessions scroll with fixed-height rows and sticky headers.

Hover over a Total or Cash total amount to identify its Label. Hover over a Label to see the payment amount; when rounding is active, the tooltip shows Cash total (rounded). Keyboard focus also reveals these tooltips.

**Export CSV** includes the visible columns and, when enabled, the cash breakdown and rounded cash total.

## Prepare cash

Cash breakdown is off by default. Enable it to choose available USD denominations from the **Notes** and **Coins** menus. All denominations are initially selected.

The calculator finds an exact combination with the fewest notes and coins for each participant separately. Aggregate payment amounts are never treated as a single envelope. Payments that cannot be made exactly using the selected denominations are flagged.

Optional **Round up** supports increments such as a nickel, dime, quarter, or whole dollar. Each payment is rounded upward to a multiple of the chosen increment; existing multiples stay unchanged. The additional amount is displayed, and **Cash total (rounded)** is shown separately. The original Total is preserved. Non-dollar amounts are not converted.

## Data and refresh

Imported data and display settings are kept in session storage in the current browser tab so a normal refresh restores them. No participant data is uploaded to or stored on a server. CSV exports are saved to the user's device.

**Clear all** removes the saved tab state, resets the controls, and opens an empty Source field. Common hard-refresh keyboard shortcuts clear the saved state before reloading. Browser-menu hard refreshes cannot reliably be distinguished from normal reloads; use Clear all for an explicit reset.

## Development

Serve this directory with any static server. Run checks with:

```sh
node --test parser.test.cjs mapping.test.cjs cash.test.cjs
node --check app.js
```

Asset query strings in `index.html` use the first 12 characters of each file's SHA-256 hash. Update these after editing an asset to prevent browsers from mixing old and new versions.

## Disclaimer

This tool is provided “as is,” without warranties. The creators accept no responsibility for errors, discrepancies, or losses arising from its use. Always verify participant details and payment amounts against the original oTree records before making payments.

Questions or feedback: [bayna@umd.edu](mailto:bayna@umd.edu)
