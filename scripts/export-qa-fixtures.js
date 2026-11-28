import { mkdir, writeFile } from 'node:fs/promises';
import { qaWorkflows } from '../src/qa-samples.js';

const outputDirectory = new URL('../examples/qa/', import.meta.url);
await mkdir(outputDirectory, { recursive: true });

for (const sample of qaWorkflows) {
  for (const variant of ['good', 'broken']) {
    const path = new URL(`${sample.slug}-${variant}.json`, outputDirectory);
    await writeFile(path, `${JSON.stringify(sample[variant], null, 2)}\n`, 'utf8');
  }
}

console.log(`Exported ${qaWorkflows.length * 2} synthetic NWC QA fixtures to examples/qa/.`);
