import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

import { fileURLToPath } from 'node:url';
const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIXTURE_PATH = path.join(PROJECT_ROOT, 'schemas/fixtures/artifacts/valid-risk-register.json');
const SCRIPT_PATH = path.join(PROJECT_ROOT, 'scripts/risk-review.mjs');

function runScript(args) {
  const result = spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    encoding: 'utf-8',
    cwd: PROJECT_ROOT,
  });
  return {
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    code: result.status,
  };
}

function createTempFile(content) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'risk-review-'));
  const filePath = path.join(tmpDir, 'register.json');
  fs.writeFileSync(filePath, JSON.stringify(content, null, 2));
  return filePath;
}

function cleanupTempFile(filePath) {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    fs.rmdirSync(path.dirname(filePath));
  }
}

test('Date Parsing and Age Calculation', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'Owner',
      risk_statement: 'Test',
      status: 'open',
      date_identified: '2026-12-16',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '14', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output[0].ageDays, 14);
  assert.equal(output[0].risk_id, 'RISK-001');
});

test('Default Days Filtering (14 days)', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-010',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-20',
    },
    {
      risk_id: 'RISK-014',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-16',
    },
    {
      risk_id: 'RISK-015',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-15',
    },
    {
      risk_id: 'RISK-020',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-10',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  const ids = output.map(r => r.risk_id);
  assert.deepEqual(ids, ['RISK-020', 'RISK-015', 'RISK-014']);
});

test('Custom Days Filtering', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-005',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-25',
    },
    {
      risk_id: 'RISK-010',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-20',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '4', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output.length, 2);
  assert.equal(output[0].risk_id, 'RISK-010');
  assert.equal(output[1].risk_id, 'RISK-005');
});

test('Null Age Fallback (no dates)', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-NULL',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
    },
    {
      risk_id: 'RISK-010',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-20',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '1', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output[0].risk_id, 'RISK-NULL');
  assert.equal(output[0].ageDays, null);
  assert.equal(output[1].risk_id, 'RISK-010');
  assert.equal(output[1].ageDays, 10);
});

test('Status Filtering (Open and Monitoring Only)', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-OPEN',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-20',
    },
    {
      risk_id: 'RISK-MONITORING',
      owner: 'O',
      risk_statement: 'T',
      status: 'monitoring',
      date_identified: '2026-12-20',
    },
    {
      risk_id: 'RISK-CLOSED',
      owner: 'O',
      risk_statement: 'T',
      status: 'closed',
      date_identified: '2026-12-20',
    },
    {
      risk_id: 'RISK-MITIGATED',
      owner: 'O',
      risk_statement: 'T',
      status: 'mitigated',
      date_identified: '2026-12-20',
    },
    {
      risk_id: 'RISK-REALIZED',
      owner: 'O',
      risk_statement: 'T',
      status: 'realized',
      date_identified: '2026-12-20',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '1', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  const ids = output.map(r => r.risk_id);
  assert.deepEqual(ids.sort(), ['RISK-MONITORING', 'RISK-OPEN']);
});

test('Sorting Order (nulls first, then by ageDays desc, then risk_id asc)', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'B-20',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-10',
    },
    {
      risk_id: 'A-20',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-10',
    },
    {
      risk_id: 'NULL-B',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
    },
    {
      risk_id: 'NULL-A',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
    },
    {
      risk_id: 'C-15',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-15',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '1', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  const ids = output.map(r => r.risk_id);
  assert.deepEqual(ids, ['NULL-A', 'NULL-B', 'A-20', 'B-20', 'C-15']);
});

test('JSON Output Mode', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'Owner1',
      risk_statement: 'Statement1',
      status: 'open',
      date_identified: '2026-12-01',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert(Array.isArray(output));
  assert.equal(output.length, 1);
  const keys = Object.keys(output[0]).sort();
  assert.deepEqual(keys, ['ageDays', 'owner', 'risk_id', 'risk_statement']);
});

test('Human-Readable Table Mode', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'Owner',
      risk_statement: 'Statement',
      status: 'open',
      date_identified: '2026-12-01',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = result.stdout;
  assert(output.includes('risk_id'));
  assert(output.includes('owner'));
  assert(output.includes('ageDays'));
  assert(output.includes('risk_statement'));
  assert(output.includes('---'));
  assert(output.includes('RISK-001'));
});

test('Empty Result Handling (table mode)', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'closed',
      date_identified: '2026-12-20',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  assert(result.stdout.includes('No risks match the filter criteria'));
});

test('Empty Result in JSON', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'closed',
      date_identified: '2026-12-20',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert.deepEqual(output, []);
});

test('Date Validation', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
    },
  ]);

  const result1 = runScript([tmpFile, '--as-of', '2026-13-01']);
  assert(result1.code !== 0);
  assert(result1.stderr.includes('invalid date format'));

  const result2 = runScript([tmpFile, '--as-of', 'invalid-date']);
  assert(result2.code !== 0);

  cleanupTempFile(tmpFile);
});

test('Fixture Compatibility', async (t) => {
  const result = runScript([FIXTURE_PATH, '--as-of', '2026-12-30', '--json']);
  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert(output.length > 0);
  assert(output[0].risk_id);
  assert(output[0].owner);
  assert(output[0].risk_statement);
  assert(typeof output[0].ageDays === 'number' || output[0].ageDays === null);
});

test('Schema Validation - missing owner', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      risk_statement: 'T',
      status: 'open',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30']);
  assert(result.code !== 0);
  assert(result.stderr.includes('owner') || result.stderr.includes('empty'));

  cleanupTempFile(tmpFile);
});

test('Schema Validation - missing risk_statement', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      status: 'open',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30']);
  assert(result.code !== 0);
  assert(result.stderr.includes('risk_statement') || result.stderr.includes('empty'));

  cleanupTempFile(tmpFile);
});

test('Unique ID Validation', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
    },
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30']);
  assert(result.code !== 0);
  assert(result.stderr.includes('Duplicate'));

  cleanupTempFile(tmpFile);
});

test('Empty Array Validation', async (t) => {
  const tmpFile = createTempFile([]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30']);
  assert(result.code !== 0);
  assert(result.stderr.includes('empty'));

  cleanupTempFile(tmpFile);
});

test('File Not Found', async (t) => {
  const result = runScript(['/nonexistent/file.json', '--as-of', '2026-12-30']);
  assert(result.code !== 0);
  assert(result.stderr.includes('not found'));
});

test('CLI Flag Validation', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--invalid-flag']);
  assert(result.code !== 0);
  assert(result.stderr.includes('unknown flag') || result.stderr.includes('Error'));

  cleanupTempFile(tmpFile);
});

test('No File Modification', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-20',
    },
  ]);

  const beforeStat = fs.statSync(tmpFile);
  const beforeContent = fs.readFileSync(tmpFile, 'utf-8');

  runScript([tmpFile, '--as-of', '2026-12-30']);

  const afterContent = fs.readFileSync(tmpFile, 'utf-8');
  assert.equal(beforeContent, afterContent);

  cleanupTempFile(tmpFile);
});

test('Fallback to date_identified', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-16',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '1', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output[0].ageDays, 14);
});

test('last_reviewed Takes Precedence', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'O',
      risk_statement: 'T',
      status: 'open',
      date_identified: '2026-12-01',
      last_reviewed: '2026-12-20',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '1', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output[0].ageDays, 10);
});

test('Usage example: realistic workflow', async (t) => {
  const tmpFile = createTempFile([
    {
      risk_id: 'RISK-001',
      owner: 'Tech Lead',
      risk_statement: 'API rate limits may impact throughput',
      status: 'monitoring',
      date_identified: '2026-05-15',
      last_reviewed: '2026-06-19',
    },
    {
      risk_id: 'RISK-002',
      owner: 'PM',
      risk_statement: 'Scope creep risk',
      status: 'open',
      date_identified: '2026-04-20',
      last_reviewed: '2026-06-15',
    },
    {
      risk_id: 'RISK-003',
      owner: 'DBA',
      risk_statement: 'Database migration risk',
      status: 'closed',
      date_identified: '2026-05-01',
      last_reviewed: '2026-06-18',
    },
  ]);

  const result = runScript([tmpFile, '--as-of', '2026-12-30', '--days', '14', '--json']);
  cleanupTempFile(tmpFile);

  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout);
  const ids = output.map(r => r.risk_id);
  assert(ids.includes('RISK-001'));
  assert(ids.includes('RISK-002'));
  assert(!ids.includes('RISK-003'));
});

test('Reject non-positive or partially numeric review intervals', () => {
  for (const days of ['0','1.5','2abc']) {
    assert.notEqual(runScript([FIXTURE_PATH,'--as-of','2026-07-01','--days',days]).code,0);
  }
});

test('Reject impossible calendar dates even when a later review exists', (t) => {
  const tmpFile = createTempFile([{
    risk_id: 'A', owner: 'PM', status: 'open', risk_statement: 'Delayed delivery',
    date_identified: '2026-02-29', last_reviewed: '2026-03-10',
  }]);
  t.after(() => cleanupTempFile(tmpFile));
  const result = runScript([tmpFile, '--as-of', '2026-04-01', '--json']);
  assert.notEqual(result.code, 0);
  assert.match(result.stderr, /date_identified/);
});
