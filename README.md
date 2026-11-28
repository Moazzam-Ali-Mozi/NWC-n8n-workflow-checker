# NWC: n8n Workflow Checker

**Review an exported n8n workflow before you rely on it.** NWC is a small, browser-based checker for n8n workflow JSON. It looks for broken connections, disconnected nodes, possible hard-coded secrets, and a few common reliability gaps. Analysis runs locally in your browser; the workflow content is not uploaded.

> NWC is a static review aid. It does not execute workflows, contact n8n, or prove that a workflow is safe or correct.

## Try it

Open `index.html` in a modern browser. If your browser blocks JavaScript modules from local files, start a local static server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. No build step, package installation, account, API key, or server backend is required. The app uses system fonts and makes no third-party requests.

## Use NWC

1. In n8n, open the workflow menu and export the workflow as JSON.
2. Remove credential values before sharing or storing the export. n8n normally exports credential references rather than the credentials themselves, but review the file before using it elsewhere.
3. Drop the `.json` file into NWC, select it, or paste the JSON into the text area. Files are limited to 5 MB and 5,000 nodes.
4. Select **Check workflow**. Filter the report by severity and read each explanation.
5. Download the JSON report if you want to keep a record. The report includes finding locations and descriptions, never matched secret values.
6. Fix relevant issues in n8n, test the workflow there, and export it again if you want another static review.

Use the QA sample selector to try ten synthetic workflow scenarios. Each scenario has a clean version and a paired version with an intentional defect. The [QA test matrix](docs/qa-test-matrix.md) lists the expected issue in each broken version.

The repository also includes 20 matching JSON fixtures in `examples/qa/`. These are static-checker QA examples, not production-ready automations. Regenerate them from the scenario source with `npm run export:qa`.

## What it checks

| Finding | Severity | What it means |
| --- | --- | --- |
| Invalid or missing node fields | Error | A node entry is malformed, or is missing a name, ID, or type. |
| Duplicate node names or IDs | Error | Names and IDs should identify one node each. Duplicate names can make name-based connections ambiguous. |
| Missing connection source or target | Error | The connection map refers to a node name that is not present in the exported node list. |
| Disconnected or unreachable node | Warning | The node is not reachable from a recognized trigger or a root node. Custom triggers can produce false positives. |
| Connection has no valid next node | Warning | A source connection entry contains no valid destination. This may be intentional for a terminal node. |
| Possible hard-coded secret | Error | A value under a common credential-like parameter name resembles a real secret. The value is never shown in the finding or downloaded report. Credential binding objects are skipped. |
| External service without retry setting | Suggestion | Some common API or SaaS node types do not have `retryOnFail: true`. This is a prompt to review recovery behavior, not a requirement. |
| Error handling not detected | Suggestion | NWC did not find a workflow-level `settings.errorWorkflow` or a node-level error option it recognizes. Other error handling may exist. |
| Trigger not identified | Info | NWC did not recognize the trigger by its node type and uses zero-incoming-link nodes as reachability roots. |

The rule set is intentionally conservative. It does not validate every n8n node schema, expression, credential binding, branch condition, node version, or service response. A finding can be a false positive; a clean report does not guarantee successful execution.

## Privacy and security

- The JSON is parsed and checked in the current browser tab.
- NWC has no backend, analytics, telemetry, or third-party font dependency.
- The app does not print possible secret values. Keep exports private anyway, and rotate any credential that you find exposed.
- This is an early static checker, not a replacement for n8n's own validation, test executions, backups, or review by a workflow owner.
- Do not upload client data, production secrets, or confidential information to a public issue or repository.

## Project structure

```text
index.html                 Browser interface and search metadata
src/analyzer.js            Static workflow checks
src/app.js                 File input, report rendering, local download
src/samples.js             Synthetic sample workflows
src/styles.css             Responsive, dependency-free styling
tests/analyzer.test.js      Automated rule tests
docs/architecture.md        Data flow and rule design
examples/                   Safe synthetic example workflows
examples/qa/                 Ten clean and ten intentionally broken QA fixtures
src/qa-samples.js             Scenario definitions shared by the live UI and tests
scripts/export-qa-fixtures.js Generate standalone QA JSON files
docs/qa-test-matrix.md         Expected results for the ten scenario pairs
LICENSE                     PolyForm Noncommercial License 1.0.0
```

## Architecture

```mermaid
flowchart LR
    A[Workflow JSON file or paste] --> B[Browser memory]
    B --> C[JSON and structure checks]
    C --> D[Connection graph and advisory rules]
    D --> E[Findings shown in the page]
    D --> F[Sanitized JSON report download]
```

## Run the tests

Requires Node.js 18 or newer. There are no third-party dependencies.

```bash
npm test
```

The automated suite checks all ten clean workflows and all ten intentionally broken variants, in addition to the core analyzer tests.

## Publish as a static site

The app is plain HTML, CSS, and JavaScript. It can be hosted on GitHub Pages or another static host. Publish the repository root as the site directory; no secrets or environment variables are needed. The local analysis works without a backend.

## License

NWC is licensed under **PolyForm Noncommercial License 1.0.0**. People may use, study, modify, and share it for permitted noncommercial purposes under the license terms. Commercial use is not granted. Because the license restricts commercial use, NWC is **source-available, not OSI-approved open-source software**. See [LICENSE](LICENSE) for the full terms.

## Search topics

n8n workflow checker, n8n JSON validator, n8n workflow debugging, n8n workflow errors, n8n disconnected nodes, n8n API retries, workflow automation reliability, privacy-first workflow analysis.

## Maintainer

Built by [Moazzam Ali](https://github.com/Moazzam-Ali-Mozi), AI automation engineer working with n8n, APIs, and workflow reliability.
