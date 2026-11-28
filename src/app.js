import { analyzeWorkflow } from './analyzer.js';
import { qaWorkflows } from './qa-samples.js';

const $ = selector => document.querySelector(selector);
const fileInput = $('#file-input');
const dropzone = $('#dropzone');
const workflowInput = $('#workflow-input');
const inputError = $('#input-error');
const results = $('#results');
let currentReport = null;
let currentFileName = '';

function showError(message) {
  inputError.textContent = message;
  inputError.hidden = false;
  results.hidden = true;
}

function setWorkflowText(text, fileName = '') {
  if (new Blob([text]).size > 5 * 1024 * 1024) {
    showError('This file is larger than 5 MB. Export a smaller workflow or paste a reduced version.');
    return;
  }
  workflowInput.value = text;
  currentFileName = fileName;
  inputError.hidden = true;
}

async function readFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return showError('This file is larger than 5 MB. NWC supports files up to 5 MB.');
  if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') return showError('Choose a .json file exported from n8n.');
  setWorkflowText(await file.text(), file.name);
}

function renderSummary(report) {
  const cards = [
    ['error', 'Errors'], ['warning', 'Warnings'], ['suggestion', 'Suggestions'], ['info', 'Info']
  ];
  const target = $('#summary-cards');
  target.replaceChildren(...cards.map(([key, label]) => {
    const card = document.createElement('div');
    card.className = `summary-card ${key}`;
    const count = document.createElement('strong');
    count.textContent = String(report.counts[key]);
    const caption = document.createElement('span');
    caption.textContent = label;
    card.append(count, caption);
    return card;
  }));
}

function renderFindings() {
  if (!currentReport) return;
  const filter = $('#severity-filter').value;
  const list = $('#findings-list');
  const findings = currentReport.findings.filter(item => filter === 'all' || item.severity === filter);
  if (!findings.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-findings';
    empty.textContent = currentReport.findings.length ? 'No findings in this filter.' : 'No findings from the current checks. Review the workflow in n8n before deploying.';
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...findings.map(item => {
    const row = document.createElement('article');
    row.className = 'finding';
    const severity = document.createElement('span');
    severity.className = `severity ${item.severity}`;
    severity.textContent = item.severity;
    const body = document.createElement('div');
    const heading = document.createElement('h4');
    heading.textContent = item.title;
    const message = document.createElement('p');
    message.textContent = item.message;
    body.append(heading, message);
    if (item.location) {
      const location = document.createElement('code');
      location.textContent = item.location;
      body.append(location);
    }
    row.append(severity, body);
    return row;
  }));
}

function analyze() {
  inputError.hidden = true;
  try {
    const report = analyzeWorkflow(workflowInput.value);
    currentReport = report;
    const fileLabel = currentFileName ? ` · ${currentFileName}` : '';
    $('#result-title').textContent = report.workflowName;
    $('#result-meta').textContent = `${report.nodeCount} nodes checked${fileLabel} · ${new Date(report.checkedAt).toLocaleString()}`;
    renderSummary(report);
    renderFindings();
    results.hidden = false;
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    showError(error instanceof Error ? error.message : 'NWC could not read this workflow.');
  }
}

function downloadReport() {
  if (!currentReport) return;
  const safeReport = { ...currentReport, sourceFile: currentFileName || undefined };
  const url = URL.createObjectURL(new Blob([JSON.stringify(safeReport, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nwc-workflow-review.json';
  link.click();
  URL.revokeObjectURL(url);
}

const qaSampleSelect = $('#qa-sample-select');
for (const sample of qaWorkflows) {
  const option = document.createElement('option');
  option.value = sample.slug;
  option.textContent = sample.title;
  qaSampleSelect.append(option);
}

function selectedQaSample() {
  return qaWorkflows.find(sample => sample.slug === qaSampleSelect.value) || qaWorkflows[0];
}

function showQaDescription() {
  const sample = selectedQaSample();
  $('#qa-sample-description').textContent = sample.summary;
}

function loadQaWorkflow(variant) {
  const sample = selectedQaSample();
  const filename = `${sample.slug}-${variant}.json`;
  setWorkflowText(JSON.stringify(sample[variant], null, 2), filename);
  showQaDescription();
}

$('#browse-button').addEventListener('click', () => fileInput.click());
dropzone.addEventListener('click', event => { if (event.target.id !== 'browse-button') fileInput.click(); });
dropzone.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInput.click(); } });
fileInput.addEventListener('change', event => readFile(event.target.files?.[0]));
workflowInput.addEventListener('input', () => { currentFileName = ''; });
for (const eventName of ['dragenter', 'dragover']) dropzone.addEventListener(eventName, event => { event.preventDefault(); dropzone.classList.add('dragging'); });
for (const eventName of ['dragleave', 'drop']) dropzone.addEventListener(eventName, event => { event.preventDefault(); dropzone.classList.remove('dragging'); });
dropzone.addEventListener('drop', event => readFile(event.dataTransfer?.files?.[0]));
$('#analyze-button').addEventListener('click', analyze);
$('#download-button').addEventListener('click', downloadReport);
$('#severity-filter').addEventListener('change', renderFindings);
qaSampleSelect.addEventListener('change', showQaDescription);
$('#load-good-sample').addEventListener('click', () => loadQaWorkflow('good'));
$('#load-broken-sample').addEventListener('click', () => loadQaWorkflow('broken'));
showQaDescription();
$('#clear-button').addEventListener('click', () => {
  workflowInput.value = '';
  fileInput.value = '';
  currentFileName = '';
  currentReport = null;
  inputError.hidden = true;
  results.hidden = true;
});
