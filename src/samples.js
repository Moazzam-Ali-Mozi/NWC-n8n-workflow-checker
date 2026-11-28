export const healthyWorkflow = {
  name: 'Sample: Webhook to response',
  nodes: [
    { id: 'sample-trigger', name: 'Webhook', type: 'n8n-nodes-base.webhook', typeVersion: 2, parameters: {}, position: [0, 0] },
    { id: 'sample-set', name: 'Prepare response', type: 'n8n-nodes-base.set', typeVersion: 3, parameters: {}, position: [220, 0] },
    { id: 'sample-response', name: 'Respond', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1, parameters: {}, position: [440, 0] }
  ],
  connections: {
    Webhook: { main: [[{ node: 'Prepare response', type: 'main', index: 0 }]] },
    'Prepare response': { main: [[{ node: 'Respond', type: 'main', index: 0 }]] }
  },
  settings: { errorWorkflow: 'Example Error Workflow' }
};

export const reviewWorkflow = {
  name: 'Sample: Review these findings',
  nodes: [
    { id: 'trigger-1', name: 'New request', type: 'n8n-nodes-base.webhook', typeVersion: 2, parameters: {}, position: [0, 0] },
    { id: 'api-1', name: 'Call service', type: 'n8n-nodes-base.httpRequest', typeVersion: 4, parameters: { url: 'https://api.example.test/items' }, position: [220, 0] },
    { id: 'unused-1', name: 'Unconnected note', type: 'n8n-nodes-base.set', typeVersion: 3, parameters: {}, position: [220, 180] },
    { id: 'result-1', name: 'Return result', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1, parameters: {}, position: [440, 0] }
  ],
  connections: {
    'New request': { main: [[{ node: 'Call service', type: 'main', index: 0 }]] },
    'Call service': { main: [[{ node: 'Return result', type: 'main', index: 0 }]] }
  },
  settings: {}
};
