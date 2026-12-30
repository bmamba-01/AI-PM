#!/usr/bin/env node

import fs from 'fs';
import { parseArgs as parseOptions } from 'node:util';

function parseArgs(argv) {
  const {values, positionals} = parseOptions({
    args: argv.slice(2), allowPositionals: true,
    options: {'as-of': {type:'string'}, days: {type:'string', default:'14'}, json: {type:'boolean'}},
  });
  if (positionals.length !== 1 || !values['as-of']) {
    throw new Error('Usage: risk-review.mjs <register.json> --as-of YYYY-MM-DD [--days N] [--json]');
  }
  if (!/^[1-9][0-9]*$/.test(values.days) || !Number.isSafeInteger(Number(values.days))) {
    throw new Error('--days must be a positive integer');
  }
  return {registerPath: positionals[0], asOfDate: values['as-of'], days: Number(values.days), jsonOutput: values.json};
}

function validateDateFormat(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value + 'T00:00:00Z');
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0,10) === value;
}

function calculateAgeDays(asOfDate, referenceDate) {
  const asOf = new Date(asOfDate + 'T00:00:00Z');
  const ref = new Date(referenceDate + 'T00:00:00Z');
  const diffMs = asOf - ref;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

function validateRegister(register) {
  if (!Array.isArray(register)) {
    throw new Error('Register must be an array');
  }

  if (register.length === 0) {
    throw new Error('Register must not be empty');
  }

  const seenIds = new Set();
  const validStatuses = ['open', 'monitoring', 'mitigated', 'closed', 'realized'];

  for (let i = 0; i < register.length; i++) {
    const risk = register[i];
    if (!risk || typeof risk !== 'object') throw new Error('Invalid risk at index ' + i);
    for (const key of ['date_identified','last_reviewed']) {
      if (risk[key] != null && !validateDateFormat(risk[key])) {
        throw new Error('Invalid '+key+' at index '+i);
      }
    }

    if (!risk.risk_id || typeof risk.risk_id !== 'string' || risk.risk_id.trim() === '') {
      throw new Error(`Risk at index ${i} has empty or missing risk_id`);
    }

    if (!risk.owner || typeof risk.owner !== 'string' || risk.owner.trim() === '') {
      throw new Error(`Risk ${risk.risk_id} has empty or missing owner`);
    }

    if (!risk.risk_statement || typeof risk.risk_statement !== 'string' || risk.risk_statement.trim() === '') {
      throw new Error(`Risk ${risk.risk_id} has empty or missing risk_statement`);
    }

    if (!risk.status || typeof risk.status !== 'string' || !validStatuses.includes(risk.status)) {
      throw new Error(`Risk ${risk.risk_id} has invalid or missing status`);
    }

    if (seenIds.has(risk.risk_id)) {
      throw new Error(`Duplicate risk_id: ${risk.risk_id}`);
    }
    seenIds.add(risk.risk_id);
  }
}

function processRegister(register, asOfDate, days) {
  validateRegister(register);

  const filtered = register
    .filter(risk => risk.status === 'open' || risk.status === 'monitoring')
    .map(risk => {
      const dateToUse = risk.last_reviewed || risk.date_identified;
      const ageDays = dateToUse ? calculateAgeDays(asOfDate, dateToUse) : null;

      return {
        risk_id: risk.risk_id,
        owner: risk.owner,
        ageDays,
        risk_statement: risk.risk_statement,
      };
    })
    .filter(risk => risk.ageDays === null || risk.ageDays >= days)
    .sort((a, b) => {
      if (a.ageDays === null && b.ageDays === null) {
        return a.risk_id.localeCompare(b.risk_id);
      }
      if (a.ageDays === null) return -1;
      if (b.ageDays === null) return 1;

      if (a.ageDays !== b.ageDays) {
        return b.ageDays - a.ageDays;
      }

      return a.risk_id.localeCompare(b.risk_id);
    });

  return filtered;
}

function formatTable(risks) {
  if (risks.length === 0) {
    return 'No risks match the filter criteria';
  }

  const rows = [
    ['risk_id', 'owner', 'ageDays', 'risk_statement'],
    ['---', '---', '---', '---'],
  ];

  for (const risk of risks) {
    rows.push([
      risk.risk_id,
      risk.owner,
      risk.ageDays === null ? 'null' : String(risk.ageDays),
      risk.risk_statement,
    ]);
  }

  const colWidths = [0, 0, 0, 0];
  for (const row of rows) {
    for (let i = 0; i < row.length; i++) {
      colWidths[i] = Math.max(colWidths[i], row[i].length);
    }
  }

  let output = '';
  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx];
    const cells = [];
    for (let i = 0; i < row.length; i++) {
      cells.push(row[i].padEnd(colWidths[i]));
    }
    output += cells.join(' | ') + '\n';
  }

  return output.trim();
}

function main() {
  try {
    const { registerPath, asOfDate, days, jsonOutput } = parseArgs(process.argv);

    if (!validateDateFormat(asOfDate)) {
      console.error(`Error: invalid date format for --as-of: ${asOfDate}`);
      process.exit(1);
    }

    if (!fs.existsSync(registerPath)) {
      console.error(`Error: file not found: ${registerPath}`);
      process.exit(1);
    }

    const content = fs.readFileSync(registerPath, 'utf-8');
    let register;
    try {
      register = JSON.parse(content);
    } catch (err) {
      console.error(`Error: failed to parse JSON from ${registerPath}: ${err.message}`);
      process.exit(1);
    }

    const results = processRegister(register, asOfDate, days);

    if (jsonOutput) {
      console.log(JSON.stringify(results));
    } else {
      console.log(formatTable(results));
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

main();
