const MAX_NODES = 5000;
const TRIGGER_HINTS = ['trigger', 'webhook', 'cron', 'schedule', 'manualtrigger'];
const EXTERNAL_HINTS = ['httprequest', 'openai', 'slack', 'googlesheets', 'gmail', 'telegram', 'notion', 'hubspot', 'salesforce', 'airtable'];
const SECRET_KEYS = /^(api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|authorization|bearer|private[_-]?key)$/i;
const PLACEHOLDER = /^(your[_ -]|example|replace|changeme|test[_ -]?key|<.*>)/i;

function add(findings, severity, code, title, message, location = '') {
  findings.push({ severity, code, title, message, location });
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nodeType(node) {
  return typeof node?.type === 'string' ? node.type.toLowerCase() : '';
}

function findCredentialLikePaths(value, base = '', findings = [], depth = 0) {
  if (depth > 12 || !value || typeof value !== 'object') return findings;
  for (const [key, child] of Object.entries(value)) {
    const path = base ? `${base}.${key}` : key;
    if (key.toLowerCase() === 'credentials') continue;
    if (SECRET_KEYS.test(key) && typeof child === 'string') {
      const normalized = child.trim();
      const looksReal = normalized.length >= 8 && !PLACEHOLDER.test(normalized) && !normalized.includes('{{') && !normalized.includes('process.env');
      if (looksReal) findings.push(path);
    } else if (isObject(child) || Array.isArray(child)) {
      findCredentialLikePaths(child, path, findings, depth + 1);
    }
  }
  return findings;
}

export function analyzeWorkflow(input) {
  let workflow;
  if (typeof input === 'string') {
    try { workflow = JSON.parse(input); }
    catch { throw new Error('This is not valid JSON. Check for missing commas, quotes, or brackets.'); }
  } else workflow = input;

  if (!isObject(workflow)) throw new Error('The workflow JSON must be an object.');
  if (!Array.isArray(workflow.nodes)) throw new Error('This JSON does not have an n8n "nodes" array. Export a workflow from n8n and try again.');
  if (!isObject(workflow.connections)) throw new Error('This JSON does not have an n8n "connections" object.');
  if (workflow.nodes.length > MAX_NODES) throw new Error(`This file has ${workflow.nodes.length} nodes. NWC supports up to ${MAX_NODES} nodes per workflow.`);

  const findings = [];
  const names = new Map();
  const ids = new Map();
  const nodes = workflow.nodes;
  const nodeByName = new Map();
  const incoming = new Map();
  const adjacency = new Map();

  nodes.forEach((node, index) => {
    if (!isObject(node)) {
      add(findings, 'error', 'NODE_INVALID', 'Invalid node entry', `Node at position ${index + 1} is not an object.`, `nodes[${index}]`);
      return;
    }
    const name = typeof node.name === 'string' ? node.name.trim() : '';
    const id = typeof node.id === 'string' ? node.id.trim() : '';
    if (!name) add(findings, 'error', 'NODE_NAME_MISSING', 'Node name is missing', 'Give this node a name so it can be identified in the editor.', `nodes[${index}]`);
    else {
      if (names.has(name)) add(findings, 'error', 'NODE_NAME_DUPLICATE', 'Duplicate node name', `More than one node is named "${name}". n8n connections use node names, so this can make a workflow ambiguous.`, `nodes[${index}].name`);
      names.set(name, (names.get(name) || 0) + 1);
      if (!nodeByName.has(name)) nodeByName.set(name, node);
      incoming.set(name, 0);
      adjacency.set(name, new Set());
    }
    if (!id) add(findings, 'suggestion', 'NODE_ID_MISSING', 'Node ID is missing', 'This node has no ID. Re-export the workflow from n8n if this was not an intentional sample.', `nodes[${index}].id`);
    else {
      if (ids.has(id)) add(findings, 'error', 'NODE_ID_DUPLICATE', 'Duplicate node ID', 'Two or more nodes share the same ID.', `nodes[${index}].id`);
      ids.set(id, true);
    }
    if (!node.type || typeof node.type !== 'string') add(findings, 'error', 'NODE_TYPE_MISSING', 'Node type is missing', 'This node has no valid type field.', `nodes[${index}].type`);
  });

  for (const [sourceName, outputs] of Object.entries(workflow.connections)) {
    if (!nodeByName.has(sourceName)) {
      add(findings, 'error', 'CONNECTION_SOURCE_MISSING', 'Connection source not found', `Connections refer to a node named "${sourceName}", but that node is not in the nodes array.`, `connections.${sourceName}`);
      continue;
    }
    if (!isObject(outputs)) {
      add(findings, 'warning', 'CONNECTION_FORMAT', 'Connection format needs review', `The connections for "${sourceName}" are not in the expected object format.`, `connections.${sourceName}`);
      continue;
    }
    for (const [port, branches] of Object.entries(outputs)) {
      if (!Array.isArray(branches)) continue;
      branches.forEach((branch, branchIndex) => {
        if (!Array.isArray(branch)) return;
        branch.forEach((connection, connectionIndex) => {
          if (!isObject(connection) || typeof connection.node !== 'string') {
            add(findings, 'warning', 'CONNECTION_ENTRY_INVALID', 'Connection entry needs review', 'A connection entry has no destination node name.', `connections.${sourceName}.${port}[${branchIndex}][${connectionIndex}]`);
            return;
          }
          if (!nodeByName.has(connection.node)) {
            add(findings, 'error', 'CONNECTION_TARGET_MISSING', 'Connection target not found', `"${sourceName}" points to "${connection.node}", but no node has that name.`, `connections.${sourceName}.${port}[${branchIndex}][${connectionIndex}]`);
            return;
          }
          adjacency.get(sourceName)?.add(connection.node);
          incoming.set(connection.node, (incoming.get(connection.node) || 0) + 1);
        });
      });
    }
  }

  for (const [sourceName, outputs] of Object.entries(workflow.connections)) {
    if (!nodeByName.has(sourceName) || !isObject(outputs)) continue;
    const hasOutgoing = Object.values(outputs).some(branches => Array.isArray(branches) && branches.some(branch => Array.isArray(branch) && branch.some(connection => isObject(connection) && nodeByName.has(connection.node))));
    if (!hasOutgoing) add(findings, 'warning', 'NODE_NO_OUTGOING', 'Node has no outgoing connection', `"${sourceName}" has a connections entry but no valid next node. Confirm that this is intentional.`, `connections.${sourceName}`);
  }

  const triggerNodes = nodes.filter(node => isObject(node) && TRIGGER_HINTS.some(hint => nodeType(node).includes(hint)));
  const roots = triggerNodes.length ? triggerNodes : nodes.filter(node => isObject(node) && node.name && (incoming.get(node.name) || 0) === 0);
  if (nodes.length && triggerNodes.length === 0) add(findings, 'info', 'TRIGGER_NOT_IDENTIFIED', 'No trigger node identified', 'NWC could not recognize a trigger by its node type. Reachability checks start from nodes with no incoming links; inspect this result if the workflow uses a custom trigger.', 'nodes');
  const reached = new Set();
  const stack = roots.map(node => node.name).filter(Boolean);
  while (stack.length) {
    const name = stack.pop();
    if (reached.has(name)) continue;
    reached.add(name);
    for (const next of adjacency.get(name) || []) stack.push(next);
  }
  for (const node of nodes) {
    if (isObject(node) && node.name && !reached.has(node.name)) add(findings, 'warning', 'NODE_UNREACHABLE', 'Node may be disconnected', `"${node.name}" is not reachable from a recognized trigger or root node. Check whether it should be connected.`, `nodes.${node.name}`);
  }

  for (const [index, node] of nodes.entries()) {
    if (!isObject(node)) continue;
    const type = nodeType(node);
    if (EXTERNAL_HINTS.some(hint => type.includes(hint)) && node.retryOnFail !== true) {
      add(findings, 'suggestion', 'RETRY_NOT_ENABLED', 'Consider retry handling', `"${node.name || `Node ${index + 1}`}" looks like an external service or API step, but retryOnFail is not enabled at the node level. Consider whether retries and an error path fit this workflow.`, `nodes.${index}.retryOnFail`);
    }
    for (const path of findCredentialLikePaths(node.parameters || {}, `nodes.${index}.parameters`)) {
      add(findings, 'error', 'POSSIBLE_SECRET', 'Possible secret in node parameters', `A value in ${path} resembles a credential. NWC hides the value. Remove it from shared workflow exports and rotate it if it is real.`, path);
    }
  }
  if (isObject(workflow.settings)) {
    for (const path of findCredentialLikePaths(workflow.settings, 'settings')) {
      add(findings, 'error', 'POSSIBLE_SECRET', 'Possible secret in workflow settings', `A value in ${path} resembles a credential. NWC hides the value. Remove it from shared workflow exports and rotate it if it is real.`, path);
    }
  }

  const hasWorkflowErrorRoute = Boolean(workflow.settings?.errorWorkflow) || nodes.some(node => isObject(node) && node.onError && node.onError !== 'stopWorkflow');
  if (nodes.length && !hasWorkflowErrorRoute) add(findings, 'suggestion', 'ERROR_HANDLING_NOT_DETECTED', 'Review error handling', 'NWC did not detect a workflow-level error workflow or a node-level continue/error option. This check is advisory; your workflow may handle errors in another way.', 'settings.errorWorkflow');

  const severityOrder = { error: 0, warning: 1, suggestion: 2, info: 3 };
  findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || a.title.localeCompare(b.title));
  const counts = { error: 0, warning: 0, suggestion: 0, info: 0 };
  findings.forEach(item => counts[item.severity]++);
  return {
    tool: 'NWC — n8n Workflow Checker',
    version: '1.0.0',
    checkedAt: new Date().toISOString(),
    workflowName: typeof workflow.name === 'string' ? workflow.name : 'Unnamed workflow',
    nodeCount: nodes.length,
    counts,
    findings
  };
}
