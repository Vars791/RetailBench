# RetailBench | Public SQL demo by Akula Varshith

[Open the live SQL lab](https://retailbench-varshith.ardentowl16384.chatgpt.site)

Run 100 analytical questions from 20 families against deterministic synthetic retail data. The scenarios use artificial customers and sales. All dates, amounts and store records are simulated. The private research datasets, model runs and credentials are excluded.

Open dist/index.html in a recent browser. Choose a task and run a single SQLite SELECT. The local SQL worker returns up to 100 rows and checks a scalar result. A correct number alone cannot prove a correct method. Reference queries are included for learning. The portfolio download links work on the hosted page.

## Rebuild

Use Python 3.12 with pandas 2.2.3. For a Git checkout, run npm install sql.js@1.13.0 first. The downloadable ZIP already includes sql.js. Run from this directory.

    python generate.py
    python tasks.py
    python public.py

Use output/submission.csv and run python score.py answers.csv to check a submission. The scorer treats blank responses as incorrect. Counts and codes require an exact match. Other answers allow absolute error of 0.01.

The synthetic sales forecast uses a weighted mix of the previous week and the equivalent week a year earlier. Holdout weeks have both prior observations. The sample ends during August 2018. Do not use that month for a full-month volume comparison.

The SQL engine uses sql.js 1.13.0, bundled under the MIT license in vendor/LICENSE. The SQL worker is for local practice. Do not use it to execute untrusted SQL on a server.
