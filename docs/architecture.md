# NWC architecture and rule guide

NWC is a static browser application. It accepts a user-selected JSON file or pasted JSON, parses it in the active browser tab, and runs deterministic checks over the workflow object. It does not connect to an n8n instance or execute nodes.

```mermaid
flowchart TD
    A[File selection or JSON paste] --> B[Parse JSON in browser]
    B --> C[Check workflow shape and node list]
    C --> D[Build node-name connection graph]
    D --> E[Check reachability and outgoing links]
    C --> F[Inspect selected parameter names]
    E --> G[Sort findings by severity]
    F --> G
    G --> H[Render report and download sanitized JSON]
```

## Data flow

1. `src/app.js` reads a file or textarea value. It enforces a 5 MB limit before analysis.
2. `src/analyzer.js` parses strings and validates the basic workflow shape: an object containing a `nodes` array and `connections` object. It caps the node count at 5,000.
3. The checker maps node names to nodes and inspects connections. It begins graph reachability at recognized trigger-like nodes. When no trigger is recognized, it uses nodes with no incoming connection as roots and reports that fallback.
4. Findings contain a code, severity, explanation, and path. Possible secret values are never included.
5. The page builds DOM elements using `textContent`, filters findings, and offers a JSON download.

## Rule notes

- **Connection checks:** n8n connection maps identify source and destination nodes by name. NWC checks both names against the node list and flags absent references.
- **Reachability:** the graph walk reports nodes outside the paths it can discover. A custom trigger or unusual workflow layout can create a false positive.
- **Retry suggestions:** a small type-name list identifies common API and SaaS nodes. NWC suggests reviewing `retryOnFail`; it does not know the service's rate limits, idempotency, or business consequences.
- **Secret-like values:** the scanner checks common key names in node `parameters` and workflow `settings`. It skips any property named `credentials`, ignores obvious placeholders, and reports only the property path. This heuristic can miss secrets and can flag non-secret values.
- **Error-handling suggestion:** the checker looks for `settings.errorWorkflow` or a truthy node `onError` value other than `stopWorkflow`. It cannot prove that the error route itself works.

## Safety boundaries

NWC does not evaluate expressions, execute JavaScript, contact APIs, resolve credentials, validate n8n version compatibility, inspect every possible secret format, or guarantee a workflow's behavior. Test the workflow in n8n and review findings with the workflow owner before deployment.
