# RetailBench 4.0 · Akula Varshith

[Open the studio](https://retailbench-varshith.ardentowl16384.chatgpt.site) · [Original 100-task SQL lab](https://retailbench-varshith.ardentowl16384.chatgpt.site/lab.html)

Use the synthetic sample or import a trusted CSV, XLSX first sheet or JSON array. Ask “Average Sales by Country”, inspect the SQL and pin the result. Benchmarks regenerates a checked answer key. Store planner compares pricing assumptions, supply needs and basket associations. The customer page includes an illustrative 36-month value calculation and real Tree SHAP explanations for a fixed model trained on simulated sales.

## Editions

The public site performs calculations in your browser. It starts with simulated rows. Snapshots are local, unencrypted and subject to browser storage limits. Export JSON for larger projects. Keep personal data off shared devices. The optional server adds invite-based registration, per-user version storage, metrics and configurable language-model requests. No provider credentials are included. The private data used for research is excluded from this repository.

## Run the ready-built package

In the packaged studio directory, run the following with Python 3.12.

    python -m pip install -r requirements.txt
    python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

Open http://127.0.0.1:8000. Set REGISTRATION_CODE to a long random value in the server environment before starting if you want new users to register. Registration is disabled by default. Set DATABASE_URL for PostgreSQL or use local SQLite. Compose requires random alphanumeric PGPASSWORD and REGISTRATION_CODE environment variables. Run docker compose up --build. Do not expose this prototype directly to the public internet.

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
