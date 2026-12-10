const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const frontend = path.resolve(__dirname, '../../src/types/step-practice.contract.ts');
const backend = process.argv[2] || path.resolve(__dirname, '../../../step-backend/docs/step/step-practice.contract.ts');
const read = (file) => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const canonical = read(backend).replace("from './step-api.contract'", "from './step.contract'");
assert.equal(read(frontend), canonical);
console.log('STEP practice learner contracts match (local assessment import name normalized).');
