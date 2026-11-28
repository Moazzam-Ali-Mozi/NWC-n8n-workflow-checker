import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWorkflow } from '../src/analyzer.js';
import { healthyWorkflow, reviewWorkflow } from '../src/samples.js';

test('healthy sample has no structural findings', () => {
  const report = analyzeWorkflow(healthyWorkflow);
  assert.equal(report.nodeCount, 3);
  assert.equal(report.findings.length, 0);
});

test('rejects invalid JSON and non-workflow shapes with useful messages', () => {
  assert.throws(() => analyzeWorkflow('{oops'), /not valid JSON/);
  assert.throws(() => analyzeWorkflow({ name: 'missing nodes' }), /nodes.*array/);
  assert.throws(() => analyzeWorkflow({ nodes: [], connections: [] }), /connections.*object/);
});

test('flags missing connection target and unreachable nodes', () => {
  const sample = structuredClone(reviewWorkflow);
  sample.connections['Call service'].main[0][0].node = 'Missing step';
  const codes = analyzeWorkflow(sample).findings.map(item => item.code);
  assert.ok(codes.includes('CONNECTION_TARGET_MISSING'));
  assert.ok(codes.includes('NODE_UNREACHABLE'));
});

test('suggests retry review for likely external service nodes', () => {
  const report = analyzeWorkflow(reviewWorkflow);
  assert.ok(report.findings.some(item => item.code === 'RETRY_NOT_ENABLED'));
});

test('detects a credential-like value without exposing it in the report', () => {
  const sample = structuredClone(healthyWorkflow);
  const secret = 'super-secret-test-token-123';
  sample.nodes[1].parameters.apiKey = secret;
  const report = analyzeWorkflow(sample);
  assert.ok(report.findings.some(item => item.code === 'POSSIBLE_SECRET'));
  assert.equal(JSON.stringify(report).includes(secret), false);
});

test('does not scan n8n credential binding objects or obvious placeholders', () => {
  const sample = structuredClone(healthyWorkflow);
  sample.nodes[1].credentials = { httpBasicAuth: { id: 'credential-id', name: 'Example' } };
  sample.nodes[1].parameters.apiKey = 'YOUR_API_KEY_HERE';
  const report = analyzeWorkflow(sample);
  assert.equal(report.findings.some(item => item.code === 'POSSIBLE_SECRET'), false);
});

test('enforces the node-count limit', () => {
  assert.throws(() => analyzeWorkflow({ nodes: Array(5001).fill({}), connections: {} }), /up to 5000 nodes/);
});
