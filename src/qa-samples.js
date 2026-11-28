function makeNode(id, name, type, extras = {}) {
  return {
    id,
    name,
    type,
    typeVersion: 1,
    parameters: {},
    position: [0, 0],
    ...extras
  };
}

function makeWorkflow(name, nodeSpecs) {
  const nodes = nodeSpecs.map(([nodeName, type, extras = {}], index) => makeNode(`nwc-${index + 1}`, nodeName, type, {
    position: [index * 220, 0],
    ...(index > 0 ? { onError: 'continueRegularOutput' } : {}),
    ...extras
  }));
  const connections = {};
  for (let index = 0; index < nodes.length - 1; index++) {
    connections[nodes[index].name] = {
      main: [[{ node: nodes[index + 1].name, type: 'main', index: 0 }]]
    };
  }
  return { name, nodes, connections, settings: { executionOrder: 'v1' } };
}

function clone(value) {
  return structuredClone(value);
}

const scenarios = [
  {
    slug: 'appointment-scheduling',
    title: 'Appointment scheduling',
    summary: 'Manual trigger prepares appointment details and sends a confirmation email.',
    workflow: makeWorkflow('Appointment Scheduling Demo', [
      ['Start appointment test', 'n8n-nodes-base.manualTrigger'],
      ['Prepare appointment details', 'n8n-nodes-base.set'],
      ['Send appointment confirmation', 'n8n-nodes-base.gmail', { retryOnFail: true }]
    ]),
    brokenCode: 'CONNECTION_TARGET_MISSING',
    breakIt(workflow) { workflow.connections['Prepare appointment details'].main[0][0].node = 'Missing appointment node'; }
  },
  {
    slug: 'support-ticket-routing',
    title: 'Support ticket routing',
    summary: 'Webhook receives a ticket, adds routing details, then posts to Slack.',
    workflow: makeWorkflow('Support Ticket Routing Demo', [
      ['New support ticket', 'n8n-nodes-base.webhook'],
      ['Add ticket priority', 'n8n-nodes-base.set'],
      ['Post ticket to Slack', 'n8n-nodes-base.slack', { retryOnFail: true }]
    ]),
    brokenCode: 'CONNECTION_SOURCE_MISSING',
    breakIt(workflow) { workflow.connections['Deleted preprocessing node'] = { main: [[{ node: 'Post ticket to Slack', type: 'main', index: 0 }]] }; }
  },
  {
    slug: 'lead-capture',
    title: 'Lead capture and CRM sync',
    summary: 'A webhook validates a lead, then sends it to an HTTP endpoint and CRM.',
    workflow: makeWorkflow('Lead Capture Demo', [
      ['New website lead', 'n8n-nodes-base.webhook'],
      ['Validate lead fields', 'n8n-nodes-base.set'],
      ['Send lead to API', 'n8n-nodes-base.httpRequest', { retryOnFail: true }],
      ['Create CRM lead', 'n8n-nodes-base.hubspot', { retryOnFail: true }]
    ]),
    brokenCode: 'NODE_UNREACHABLE',
    breakIt(workflow) { workflow.nodes.push(makeNode('nwc-orphan', 'Unconnected lead note', 'n8n-nodes-base.set', { position: [440, 220] })); }
  },
  {
    slug: 'invoice-reminders',
    title: 'Invoice reminders',
    summary: 'A scheduled run reads invoice rows and sends reminder emails.',
    workflow: makeWorkflow('Invoice Reminder Demo', [
      ['Daily invoice schedule', 'n8n-nodes-base.scheduleTrigger'],
      ['Read invoice rows', 'n8n-nodes-base.googleSheets', { retryOnFail: true }],
      ['Send invoice reminder', 'n8n-nodes-base.gmail', { retryOnFail: true }]
    ]),
    brokenCode: 'NODE_NAME_DUPLICATE',
    breakIt(workflow) { workflow.nodes.push(makeNode('nwc-duplicate-name', 'Read invoice rows', 'n8n-nodes-base.set', { position: [440, 220] })); }
  },
  {
    slug: 'customer-feedback',
    title: 'Customer feedback processing',
    summary: 'A feedback webhook classifies a comment and stores the result in Sheets.',
    workflow: makeWorkflow('Customer Feedback Demo', [
      ['New feedback', 'n8n-nodes-base.webhook'],
      ['Classify feedback', 'n8n-nodes-base.openAi', { retryOnFail: true }],
      ['Save feedback result', 'n8n-nodes-base.googleSheets', { retryOnFail: true }]
    ]),
    brokenCode: 'NODE_ID_DUPLICATE',
    breakIt(workflow) { workflow.nodes[workflow.nodes.length - 1].id = workflow.nodes[0].id; }
  },
  {
    slug: 'low-stock-alert',
    title: 'Low-stock alert',
    summary: 'A schedule checks inventory and sends an alert when stock is low.',
    workflow: makeWorkflow('Low Stock Alert Demo', [
      ['Inventory check schedule', 'n8n-nodes-base.scheduleTrigger'],
      ['Get current inventory', 'n8n-nodes-base.httpRequest', { retryOnFail: true }],
      ['Notify inventory channel', 'n8n-nodes-base.slack', { retryOnFail: true }]
    ]),
    brokenCode: 'POSSIBLE_SECRET',
    breakIt(workflow) { workflow.nodes[1].parameters.apiKey = 'NWC-DEMO-ONLY-NOT-A-REAL-SECRET-0123456789'; }
  },
  {
    slug: 'daily-sales-report',
    title: 'Daily sales report',
    summary: 'A scheduled workflow prepares a daily summary and emails the report.',
    workflow: makeWorkflow('Daily Sales Report Demo', [
      ['Daily report schedule', 'n8n-nodes-base.scheduleTrigger'],
      ['Build sales summary', 'n8n-nodes-base.code'],
      ['Email sales report', 'n8n-nodes-base.gmail', { retryOnFail: true }]
    ]),
    brokenCode: 'RETRY_NOT_ENABLED',
    breakIt(workflow) { workflow.nodes[2].retryOnFail = false; }
  },
  {
    slug: 'calendar-booking',
    title: 'Calendar booking',
    summary: 'A booking webhook prepares event details and creates a calendar event.',
    workflow: makeWorkflow('Calendar Booking Demo', [
      ['New booking request', 'n8n-nodes-base.webhook'],
      ['Prepare calendar event', 'n8n-nodes-base.set'],
      ['Create calendar event', 'n8n-nodes-base.googleCalendar']
    ]),
    brokenCode: 'NODE_NAME_MISSING',
    breakIt(workflow) { workflow.nodes[1].name = ''; }
  },
  {
    slug: 'pdf-intake',
    title: 'PDF intake and extraction',
    summary: 'A form receives a PDF, extracts its contents, then prepares a review record.',
    workflow: makeWorkflow('PDF Intake Demo', [
      ['PDF submission form', 'n8n-nodes-base.formTrigger'],
      ['Extract document text', 'n8n-nodes-base.extractFromFile'],
      ['Prepare review record', 'n8n-nodes-base.set']
    ]),
    brokenCode: 'CONNECTION_ENTRY_INVALID',
    breakIt(workflow) { delete workflow.connections['PDF submission form'].main[0][0].node; }
  },
  {
    slug: 'new-hire-onboarding',
    title: 'New-hire onboarding',
    summary: 'A webhook prepares onboarding details, adds a CRM record, and sends a welcome email.',
    workflow: makeWorkflow('New-Hire Onboarding Demo', [
      ['New employee record', 'n8n-nodes-base.webhook'],
      ['Prepare onboarding checklist', 'n8n-nodes-base.set'],
      ['Create onboarding record', 'n8n-nodes-base.airtable', { retryOnFail: true }],
      ['Send welcome email', 'n8n-nodes-base.gmail', { retryOnFail: true }]
    ]),
    brokenCode: 'ERROR_HANDLING_NOT_DETECTED',
    breakIt(workflow) { for (const node of workflow.nodes) delete node.onError; }
  }
];

export const qaWorkflows = scenarios.map(scenario => {
  const good = clone(scenario.workflow);
  const broken = clone(scenario.workflow);
  scenario.breakIt(broken);
  return {
    slug: scenario.slug,
    title: scenario.title,
    summary: scenario.summary,
    good,
    broken,
    brokenCode: scenario.brokenCode
  };
});
