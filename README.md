# DataSift

Inspect missing values, spot repeated records and profile a CSV without uploading it. DataSift runs entirely in your browser using plain HTML, CSS and JavaScript.

![DataSift showing seven profiled columns, 18 missing cells and three duplicates in fictional store orders](dashboard.png)

## Try it locally

[Download the project ZIP](https://github.com/yogeswaran7/DataSift/archive/refs/heads/main.zip), extract it and open **index.html** in a modern browser. No server, build step, packages or account required.

For a quick walkthrough, select **Duplicates**. Rows 118–120 match rows 3–5. In **Column profile**, Rating has nine empty cells, accounting for half of all missing values. Export the results or [inspect the sample JSON report](sample-report.json).

## Using your own data

The fictional store_orders.csv sample starts with 120 orders, seven fields, 18 missing cells and three repeated rows. Choose **Open CSV** to replace it. An unsuccessful import keeps the previous results visible. Use **Load fictional sample** to return to the demo.

- **Column profile** shows missing counts and percentages, distinct counts and summaries. Numeric bars represent 12 equal-width intervals from minimum to maximum. Other bars show up to 12 frequencies in descending order. Bars scale independently per column.
- **Data preview** and **Duplicates** use one-based data row numbers excluding the header. Each repeated record points to its first occurrence. Use Previous and Next for groups of ten. On narrow screens scroll the table horizontally or focus it with Tab and use the arrow keys.
- **Export JSON** downloads datasift-report.json with dataset counts, column summaries, duplicate positions and a fictional sample flag. The report omits full rows but **can contain sensitive column names and values**, including a representative value for unique text. Inspect before sharing.

## Design and privacy

index.html and style.css provide the layout, native controls, labelled results region and status announcements. sample.js embeds fictional CSV. app.js reads a selected File into memory, decodes UTF-8 strictly, renders imported text via textContent and creates a temporary Blob URL for export. No uploads, external assets, analytics or app storage. The page blocks network connections via Content Security Policy. Downloads remain on disk.

core.js exposes the same parser and profiler to the browser and Node tests. A character scan tracks quoted and just-closed fields, handles escaped double quotes, embedded line breaks, LF, CRLF, CR and a leading BOM. Blank physical lines outside quotes are skipped. Errors use logical record numbers including the header. Duplicate detection maps JSON-encoded arrays of decoded fields to their first row, preserving whitespace and case.

## Limits and interpretation

- Comma delimiter only. Use unique nonblank headers after trimming and at least one data record. Quotes must enclose entire fields. Stray quotes, text after closing quotes, null characters and uneven widths are rejected.
- Maximum 5 MiB, 25,000 data rows, 100 columns and 250,000 data cells. Processing is synchronous and in memory. Large fields or high cardinality can slow the page.
- Profiles trim whitespace and exclude empty values from statistics. Literal NA and null are ordinary text. Distinct counts use trimmed strings. Finite decimal or scientific values are numeric when all populated entries match. Leading-zero codes stay textual. Other repeated strings yield Category and unique strings yield Text. Frequency ties favor first appearance. No date detection or schema validation.
- JavaScript floating-point precision applies. Numeric identifiers may lose precision in summaries. Display rounds to six significant digits. Preview retains original nonblank field text.

## Verification

Run `node --test test.js` from this folder. Node v26.12.1 passed 11 of 11 tests with zero failures, cancellations, skips or todos. Coverage includes CSV quoting and line endings, malformed records, all four limits, missing values, numeric summaries, categories and duplicate matching.

A temporary local headless Chrome harness ran against copies of the app files with a test script added. All 10 checks passed at each of 1280 and 500 CSS pixels and in a 390-pixel iframe. Checks covered sample totals, profile row count, page width, preview pagination, repeated rows, synthetic File import, malformed input recovery, export filename, JSON content and sample restoration. The harness intercepted the download before disk write. Native file dialogs, physical devices, other browsers and screen readers were not tested.
