import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

mkdirSync('.verification', { recursive: true });
const node = process.execPath;
const gates = [
  [
    'API contract verification',
    [
      [node, 'scripts/openapi-sync.mjs', '--check'],
      [node, 'scripts/integration-catalog.mjs', '--check'],
    ],
  ],
  ['Operation-to-screen matrix', [[node, 'scripts/integration-matrix.mjs', '--check']]],
  ['Typecheck', [[node, 'node_modules/typescript/bin/tsc', '--noEmit']]],
  ['ESLint', [[node, 'node_modules/eslint/bin/eslint.js', '.', '--max-warnings', '0']]],
  ['Formatting', [[node, 'scripts/format.mjs', '--check']]],
  [
    'Unit and component tests, including permissions and transport',
    [[node, 'node_modules/vitest/vitest.mjs', 'run', '--reporter=json', '--outputFile=.verification/final-tests.json']],
  ],
  ['Production build', [[node, 'node_modules/next/dist/bin/next', 'build']]],
  ['Production Mock isolation', [[node, 'scripts/mock-isolation.mjs']]],
];
const results = [];
for (const [name, commands] of gates) {
  const log = `.verification/${results.length + 1}.log`;
  let output = '';
  const executions = [];
  const startedAt = new Date().toISOString();
  for (const [exe, ...args] of commands) {
    const result = spawnSync(exe, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
    executions.push({ command: ['node', ...args].join(' '), exitCode: result.status, error: result.error?.message });
    output += `${result.stdout ?? ''}${result.stderr ?? ''}`;
    if (result.status !== 0) break;
  }
  writeFileSync(log, output);
  const passed = executions.every((command) => command.exitCode === 0);
  results.push({ name, passed, startedAt, completedAt: new Date().toISOString(), commands: executions, log });
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${name} (${executions.map((command) => command.exitCode).join(',')})`);
  writeFileSync('.verification/acceptance.json', `${JSON.stringify(results, null, 2)}\n`);
}
let tests;
try {
  const report = JSON.parse(readFileSync('.verification/final-tests.json', 'utf8'));
  tests = {
    files: report.testResults.length,
    total: report.numTotalTests,
    passed: report.numPassedTests,
    failed: report.numFailedTests,
    skipped: report.numPendingTests,
  };
} catch {
  tests = { status: 'No final test report' };
}
const summary = {
  backendRevision: JSON.parse(readFileSync('src/api/catalog.json', 'utf8')).revision,
  tests,
  gates: results,
  liveVerification: 'Recorded per operation in docs/admin-final-operation-matrix.md; local gates are not live evidence.',
  e2e: 'Not created or run',
  deployment: 'Not performed',
};
writeFileSync('docs/platform-admin-local-acceptance.json', `${JSON.stringify(summary, null, 2)}\n`);
console.log(`Tests: ${JSON.stringify(tests)}`);
if (results.some((result) => !result.passed)) process.exitCode = 1;
