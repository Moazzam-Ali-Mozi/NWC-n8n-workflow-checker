import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyzeWorkflow } from '../src/analyzer.js';
import { qaWorkflows } from '../src/qa-samples.js';

test('the QA suite contains ten uniquely named workflow scenarios', () => {
  assert.equal(qaWorkflows.length, 10);
  assert.equal(new Set(qaWorkflows.map(sample => sample.slug)).size, 10);
});

for (const sample of qaWorkflows) {
  test(`clean workflow passes: ${sample.title}`, () => {
    const report = analyzeWorkflow(sample.good);
    assert.equal(report.findings.length, 0, JSON.stringify(report.findings, null, 2));
  });

  test(`broken workflow is detected: ${sample.title}`, () => {
    const report = analyzeWorkflow(sample.broken);
    assert.ok(
      report.findings.some(item => item.code === sample.brokenCode),
      `Expected ${sample.brokenCode}; got ${report.findings.map(item => item.code).join(', ')}`
    );
    if (sample.brokenCode === 'POSSIBLE_SECRET') {
      assert.equal(JSON.stringify(report).includes('NWC-DEMO-ONLY-NOT-A-REAL-SECRET'), false);
    }
  });

  for (const variant of ['good', 'broken']) {
    test(`exported fixture matches the app sample: ${sample.slug}-${variant}`, async () => {
      const path = new URL(`../examples/qa/${sample.slug}-${variant}.json`, import.meta.url);
      const fixture = JSON.parse(await readFile(path, 'utf8'));
      assert.deepEqual(fixture, sample[variant]);
    });
  }
}
