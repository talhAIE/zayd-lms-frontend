'use strict';
// Phase 0 only: documentation/setup may change; baseline application files may not.
// Intentionally fail once later phases introduce runtime work; later phases need their own audit.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../..');
const git = (...args) => cp.execFileSync('git', args, {cwd: root, encoding: 'utf8', windowsHide: true}).trim();
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const norm = s => s.replace(/\r\n/g, '\n');
const hash = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const baseline = JSON.parse(read('docs/adaptive-learning/BASELINE.json'));
const policy = JSON.parse(read('docs/adaptive-learning/ISOLATION_POLICY.json'));
assert.equal(git('branch', '--show-current'), 'feat/adaptive-learning', 'Wrong branch');
assert.equal(git('merge-base', baseline.commit, 'HEAD'), baseline.commit, 'Baseline must remain an ancestor');
const changed = git('diff', '--name-only', baseline.commit, '--').split('\n').filter(Boolean);
const untracked = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean);
for (const file of [...changed, ...untracked]) {
  assert(policy.phase0AllowedFiles.includes(file), 'Unexpected Phase 0 file: ' + file);
}
const originalIgnore = cp.execFileSync('git', ['show', baseline.commit + ':.gitignore'], {cwd: root, encoding: 'utf8', windowsHide: true});
assert.equal(norm(read('.gitignore')), norm(originalIgnore).trimEnd() + '\n\n# Versioned adaptive planning and baseline evidence.\n!/docs/adaptive-learning/\n', 'Only the reviewed additive docs ignore exception is allowed');
for (const [file, expected] of Object.entries(baseline.protectedGitObjects)) {
  assert.equal(git('rev-parse', 'HEAD:' + file), expected, 'Committed protected path changed: ' + file);
  assert.equal(git('diff', baseline.commit, '--', file), '', 'Working/staged protected path changed: ' + file);
}
const plan = 'ZAYD Adaptive Exam & Learning Path Engine.md';
assert.equal(hash(path.join(root, plan)), baseline.planSha256, 'Plan differs from recorded shared copy');
const sibling = process.argv[2] || path.join(path.dirname(root), baseline.role === 'frontend' ? 'zayd-lms-backend' : 'zayd-ai-frontend');
assert(fs.existsSync(path.join(sibling, plan)), 'Supply the paired worktree path');
assert.equal(hash(path.join(root, plan)), hash(path.join(sibling, plan)), 'Frontend/backend plan copies differ');
assert.equal(norm(read('docs/adaptive-learning/PHASE0_STATUS.md')), norm(fs.readFileSync(path.join(sibling, 'docs/adaptive-learning/PHASE0_STATUS.md'), 'utf8')), 'Phase handoff copies differ');
const verify = JSON.parse(read('docs/adaptive-learning/PHASE0_VERIFICATION.json'));
assert.equal(verify.phase, 0);
assert.equal(verify.applicationChanges, false);
assert.equal(verify.productionDatabaseConnections, 0);
assert.equal(verify.backendRegression.failedTests, 73, 'Do not silently hide the recorded inherited failures');
assert.equal(verify.frontendExistingModeRegression.failedTests, 2);
console.log(JSON.stringify({passed: true, phase: 0, role: baseline.role, branch: git('branch', '--show-current'),
  baseline: baseline.commit, protectedPaths: Object.keys(baseline.protectedGitObjects).length,
  changedFiles: changed, runtimeChanges: 0, schemaChanges: 0, pairedPlanIdentical: true,
  inheritedFailuresRecorded: true, productionDatabaseConnections: 0}, null, 2));
