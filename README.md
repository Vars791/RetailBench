# RetailBench 6.3 · Akula Varshith

[Live demo](https://retailbench.vercel.app) · [Analyze your data](https://retailbench.vercel.app/#import) · [Original 100-task SQL lab](https://retailbench.vercel.app/lab.html)

## AI assistant

[Open the assistant](https://retailbench.vercel.app/#ai-assistant) to ask about a table or prepare a prompt for ChatGPT. Calculate runs in the browser without any model credits. Try “total Sales by Country”, “average Price”, “missing values” or “summarize”. Local calculations use the full table. Copy prompt uses the current question or the latest question when the input is blank. Local responses are excluded from the shared history. Review the preview first. The app computes the summary in the browser. It covers up to 24 columns, including column names, counts and numeric statistics, plus up to 12 leading groups when selected. Uploads start without grouping. Labels, outliers and small groups can still identify people. Avoid sensitive questions and data.

With live chat enabled, Ask GPT sends the preview, including up to two recent exchanges, to a Vercel Function and then GPT-4.1 mini via Vercel AI Gateway. The app sends no raw file or sample rows. Messages remain in page memory and clear on a data change, New chat or reload. Provider processing and retention terms apply. Confirm important results with the local analysis tools. With live chat off, Copy prompt puts the request on your clipboard. Open ChatGPT opens a blank chat for manual pasting. No prompt is put in the URL.

The public assistant is separate from Model arena. Configure a project budget and review access before enabling shared usage. Set RETAILBENCH_CHAT to enabled in the Vercel production environment and redeploy. The function uses Vercel OIDC, with optional server-only AI_GATEWAY_API_KEY for local development. Never place keys in client files. Limits of six questions per IP per minute and four in-flight requests are per running function instance. They do not cap aggregate spend. Remove the activation setting and redeploy to disable. A static local file server supports prompt copying only.

## Pie and donut charts

Open [Pie charts](https://retailbench.vercel.app/#pie-charts) for sales by country. To chart your own data, open Import, choose a table or paste it, and run the analysis. In Auto analysis, select a grouping column under Compare by. The chart uses row counts for averages. Choose a sum under Slice size to show contributions to a numeric total. For a single numeric field, Auto analysis can group the observations into ranges.

Select a slice or a legend entry to highlight its value. Switch to Donut to see the total in the center. Max slices sets a limit of 4, 7 or 10. Other combines the remaining positive groups without changing the denominator. Negative category totals and nonpositive or nonfinite overall totals trigger a warning and a switch to row counts. Rounding can make the displayed percentages add up to slightly more or less than 100%.

Download PNG saves the image. Slices CSV saves the displayed groups with unrounded percentages. Full CSV on the Pie charts page includes individual groups. Save report in Auto analysis keeps the chart and legend in a standalone HTML file. Check labels and values for private information before sharing exports.

Use the synthetic sample or analyze a table from any field. Ask “Average Sales by Country”, inspect the SQL and pin the result. Benchmarks regenerates a checked answer key. Store planner compares pricing assumptions, supply needs and basket associations. The customer page includes an illustrative 36-month value calculation and real Tree SHAP explanations for a fixed model trained on simulated sales.

## Analyze your own data

[Upload a file or paste a table](https://retailbench.vercel.app/#import) · [Explore the synthetic sample](https://retailbench.vercel.app/#auto-analysis)

The upload link skips the built-in sample. Select a file or paste from a spreadsheet. To practice, select **Try student data**, then **Analyze pasted data**. The example has ten synthetic students across three departments, a median score of 75, and one missing study-hours value. Use the measure, calculation, category and date selectors to change the analysis.

- Use a rectangular table with a header row. CSV, TSV, delimited TXT, Excel XLSX, flat JSON arrays and JSON Lines are supported. Select a sheet when there are several. Formulas need a cached result. Empty, duplicate or reserved headers receive unique labels.
- The upload limits are 10 MB, 100,000 rows, 80 columns and 24 million characters after expansion to JSON. Use UTF-8 text and ISO dates (YYYY-MM-DD) for timelines. Text with mixed types remains text. Optional formatting conversion recognizes consistent currency symbols, comma thousands separators and percentage points. Leading-zero codes are preserved as text.
- Counts include all rows. The mean and sum exclude empty numeric cells. The report flags exact duplicate rows after normalization, shows sample standard deviation and uses linear interpolation between ordered values for quartiles. Outlier flags require four recorded values and use strict limits 1.5 interquartile ranges outside the quartiles. No rows are deleted.
- Auto analysis ranks the eight strongest Pearson associations with the chosen measure by absolute correlation. It requires three or more complete pairs and nonconstant values. Check sample sizes, IDs, missing entries and confounders. Relationships alone do not establish cause. Text-only tables default to frequency counts.
- Save report downloads a standalone HTML summary with the active charts. It omits the raw preview but may include sensitive group names. Profile and group downloads are CSV. Review exports before sharing. Hosted imports are processed in the browser. Reloading the page clears the active unsaved file.

## Performance and verification

The dashboard computes an overview in JavaScript and prepares benchmark questions without materializing SQLite. SQL tools load SQLite on demand, using WebAssembly when supported and a JavaScript fallback otherwise. The first requested answer goes through both the SQL engine and an independent row check. A bounded cache holds small verified query results for the life of one dataset. Loading new data drops cached answers. The blind question set, Ask data, and model comparison share the same task definitions.

On a local Node 24.24.0 run with 4,593 synthetic rows, median overview computation went from 157.20 ms in 6.0 to 18.54 ms in 6.1. Including the full answer key took 61.35 ms in 6.1. All 45 reference answers matched. These figures measure CSV parsing, data preparation and overview markup generation. They exclude disk, network, digest, SQL runtime startup, browser layout and painting. Each version had one warm-up and five measured runs. Results vary by device.

To compare with a trusted local 6.0 checkout, run the following from the studio directory after installing dependencies. The profiler executes code from both checkouts, so use your own verified sources.

    node profile-speed.cjs /path/to/RetailBench6/studio/web web/sample.csv 5


## RetailBench 6.0 walkthrough

[SQL trials](https://retailbench.vercel.app/#sql-trials) · [Forecast lab](https://retailbench.vercel.app/#forecast-lab) · [Decision lab](https://retailbench.vercel.app/#decision-lab)

### A two-minute demonstration

Open SQL trials. Two sets of example queries run against the same 72 small databases. Change the scoring view from Exact value to Decision. Filter for B regresses and choose the seventh square in Late arrivals. The target is 100 units. A includes 14 units logged on January 31. B uses a strict date cutoff and reports only 86. The business rule calls for an extra shift at 100, so dropping that date changes the staffing recommendation. In Edit this pair, replace the strict comparison in B with an inclusive one. Run the suite again and inspect what changed.

The built-in comparison uses seed 791 and two scripted SQL sets. These are reproducible test results for this example. They are separate from any language model runs.

| Measure | A, starter | B, partial fix | B gains | B regressions |
| --- | ---: | ---: | ---: | ---: |
| Numeric result | 24/72 | 45/72 | 24 | 3 |
| Business decision | 46/72 | 53/72 | 21 | 14 |

The net gain of seven correct actions hides 14 newly incorrect actions. Check both directions before recommending an update.

### Run your own SQL evaluation

1. Download the brief. It includes six questions, column names, and an empty answers object. Save the filled answers object as JSON, with one SQL string per key. Use only SQL you trust. Each statement must be a single SQLite SELECT or WITH query on the table named data. It must return one numeric cell. Use at most 4,000 characters per answer.
2. In Configure SQL, edit the six queries in each set or load two JSON files. Save both sets before leaving the page. Choose a new seed after fixing your queries to test fresh row values. Every run includes six families, four conditions per family and three examples per condition. The generator is open and examples share templates. Keep seed choice independent of any claimed evaluation.
3. Inspect the result grid. Green checks indicate shared passes, plus signs indicate gains, minus signs indicate regressions and crosses indicate shared failures. The selector filters the grid. The CSV and JSON always cover the entire run.
4. Download Replay JSON. It includes the generator version, seed, both SQL sets, synthetic rows and individual outcomes. Loading the file restores the seed and SQL. Run recomputes the results. The browser and command line limit comparisons to 20 seconds. SQL runs locally. Keep confidential queries out of shared exports.

Rows are generated from numeric seeds 1 through 2147483646. The expected value comes from JavaScript and is checked against reference SQLite before candidate scoring. The numeric tolerance is absolute 0.000001. The decision compares the raw result with an inclusive minimum. Near the threshold a close numeric answer can still be on the wrong side. Errors, nonnumeric results and extra output rows or columns fail both checks. An open suite and repeated cases cannot establish general model performance.

### Reproduce the results from the command line

Use Node 22 or later in the folder containing package.json. Install dependencies with npm ci. For a fresh Git checkout, prepare the sample with the rebuild instructions below before running npm test. The packaged studio already includes the demo sample.

    npm test
    node score-pairs.cjs > demo.json
    node score-pairs.cjs demo.json > replayed.json
    node score-pairs.cjs 1459 set-a.json set-b.json > comparison.json

The CLI runs the same SQL and row evaluator as the dashboard. Given the same inputs, the CLI reproduces the same cases and outcomes for deterministic queries. Comparisons across the eight fixed seeds in the tests exercise 576 generated references. These are software checks, separate from measured performance on the example pair.

### Forecast lab

Pick Sales, Units or another additive measure and optionally a country. The calendar ends on the last valid observation for that selection. The tool requires at least 70 days of span and uses up to 210 days. It inserts zero for each day with no eligible records and displays a warning. Check missing uploads and closures before relying on an estimate. The next seven days refer to the end of the selected series.

The three methods repeat last week or use the mean or median of the previous four observations of the same weekday. Each forecast is made a week at a time. After 28 or more days of history, the earlier complete weeks determine which method has the smallest mean absolute error. The last quarter of forecast weeks, rounded down with a minimum of two, is reserved for testing. The method remains fixed during that test. The history rolls forward after each week. Earlier absolute errors determine a descriptive daily band. The final test reports actual coverage, error, weighted absolute percentage error and bias. Repeatedly tuning methods after looking at this period would require a new test period.

Press Ctrl K or use Find a page to jump between tools.


## Decision and sales tools from 5.0

**Decision lab** tests whether the same query works when the data changes. Pick an action for sample B. Run the starter SQL on all three samples, inspect the differences, edit the query and rerun. A case is solved when the decision is right and all three queries return a single numeric value within 0.000001 of the independently calculated answer. The lab covers order averages, reserved stock, refunds, late reporting, weighted conversion and duplicate or missing buyers. The six cases use 18 hand-authored synthetic tables. They are open practice examples with visible solutions. They do not measure the accuracy of an AI model. The latest successful execution, choices and solution views are saved locally. Download evidence for a CSV record. Reset clears practice progress.

**Compare active markets** uses the current dataset from Decision lab. It checks SQL totals against an independent row calculation. Each market needs five distinct orders. The default threshold is deliberately chosen between two observed averages. Change it to check whether the two markets still produce different decisions. Both subsets come from one source and share the same definitions. A threshold exercise cannot establish the profitability of a shipping offer.

**Sales drivers** compares consecutive 7, 14, 28, 30 or 90 day calendar windows. Select a date and market. For products present in both periods, the volume effect is the change in units multiplied by the earlier revenue per unit. The realized price effect is the change in revenue per unit multiplied by current units. Products sold in only one window contribute their full signed sales. All four terms reconcile to the total change within half a cent before display rounding. The page counts eligible days and exclusions. It requires Date, Product, Units and Sales, with optional Country. Use comparable product names and one currency. Positive units and nonnegative sales are required. Refund analysis is a separate practice case.

### Two-minute interview demo

1. Start with free shipping in Decision lab. The first table gives $40 under either calculation. In the second table five lines represent three orders, so the correct average is $70 instead of $42. At a $60 threshold, the decision changes. The third table tests equality at the threshold.
2. Open Compare active markets. Explain why the same rule can recommend different actions. Change the threshold and export the evidence.
3. Describe three habits for designing benchmarks. Ask data owners which questions they stopped asking. Sort questions by how quickly their answers become outdated. Pair real datasets that lead to opposite business advice after checking definitions and permissions. The refresh intervals in the practice lab are examples.
4. Show Sales drivers and explain why a change in realized price can reflect product mix or discounts. Mention any days without sales before making a recommendation.

Run `npm test` in the studio directory for the original benchmark checks and the added decision, market and calendar tests.

## Editions

The public site performs calculations in your browser. It starts with simulated rows. Snapshots are local, unencrypted and subject to browser storage limits. Export JSON for larger projects. Keep personal data off shared devices. The optional server adds invite-based registration, per-user version storage, metrics and configurable language-model requests. No provider credentials are included. The private data used for research is excluded from this repository.

## Run the ready-built package

In the packaged studio directory, run the following with Python 3.12.

    python -m pip install -r requirements.txt
    python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

Open http://127.0.0.1:8000. Set REGISTRATION_CODE to a long random value in the server environment before starting if you want new users to register. Registration is disabled by default. Set DATABASE_URL for PostgreSQL or use local SQLite. Compose requires random alphanumeric PGPASSWORD and REGISTRATION_CODE environment variables. Run docker compose up --build. Do not expose this prototype directly to the public internet.

## Vercel build

Vercel serves the browser edition from `web/` and builds from `main`. The deployment generates synthetic orders and the SQL lab before running the test suite. To reproduce it locally with Node.js 22 or later and Python 3.10 or later, run the following from the repository root.

    npm ci
    npm run build
    python3 build_public.py
    npm test
    python3 -m http.server 8000 --directory web

Open http://localhost:8000. Use the separate backend instructions for accounts and server storage.

## Rebuild the public Git checkout

Use Node 22 and Python 3.12. From the repository root run these commands.

    npm install
    npm run build
    python -m pip install -r requirements.txt pandas numpy scikit-learn shap
    python make_data.py
    python generate.py
    python tasks.py
    python public.py
    python -c "import shutil; shutil.copyfile('dist/index.html','web/lab.html'); shutil.copyfile('dist/RetailBench-Demo.zip','web/RetailBench-Demo.zip')"
    npm test
    python -m backend.test_api

The workflow runs both database checks in a disposable environment. Never point tests at an existing production database. Generated dependencies and data are omitted from Git. The local ZIP includes prebuilt assets.

## Model and data boundaries

The built-in language parser supports explicit sum, average, min, max, count, distinct, missing and one grouping. Use the SQL editor for filters. Results are compared against a separate row calculation, which verifies arithmetic but cannot verify that a phrase was understood as intended. Download blind questions separately from the answer key. Templated baselines share vocabulary with the benchmark generator. Their scores do not measure general intelligence. The first 24 columns and first two eligible grouping fields limit generation cost. Import up to 100,000 records, 80 columns and 10 MB with a 24-million-character expanded JSON limit. Processing may be slow on large datasets. CSV and XLSX imports should use ISO dates, numeric cells without currency marks and unique headers.

For optional inference set MODELS to comma-separated model IDs, MODEL_URL to an OpenAI-compatible HTTPS chat-completions endpoint or a loopback Ollama endpoint, and MODEL_KEY only when needed. The signed-in model runner sends column names and five generated questions per model after an explicit click. No row values are needed. Avoid sensitive column names. Enter an estimated blended token price for cost estimates. Actual provider charges may differ. Server responses are limited to valid column and operation choices. Use a local provider from the same host for no paid API requests.

## Interpretation

The overview compares the latest seven observed dates against the preceding seven. Contribution is arithmetic, not causal evidence. The health score averages nonmissing-cell share and nonduplicate-row share. Repeated business events may be valid. The price elasticity estimate is an observational log-log slope. Inventory uses projected daily units times lead and safety days less available units. No supplier constraints or open orders are modeled. Welch tests assume independent units and valid group assignment. The sample assigns an order group for demonstration. The scenario is not a validated marketing forecast. The geographic map uses Natural Earth via world-atlas. License notices are bundled in the web build.
