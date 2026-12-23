#!/usr/bin/env node
/**
 * Minimal i18n content CLI (option a: repository TypeScript files remain the
 * single source of truth).
 *
 * Usage:
 *   npm run content:export -- [out.json]
 *   npm run content:import -- <in.json> [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const FR_PATH = path.join(ROOT, 'src/shared/i18n/fr.ts');
const AR_PATH = path.join(ROOT, 'src/shared/i18n/ar.ts');

function parseDictionary(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const entries = {};
  const re = /'([^']+)'\s*:\s*('(?:\\'|[^'])*'|"(?:\\"|[^"])*")\s*,?/g;
  let match;
  while ((match = re.exec(src)) !== null) {
    const key = match[1];
    const raw = match[2];
    const quote = raw[0];
    const value = raw.slice(1, -1).replace(new RegExp(`\\\\${quote}`, 'g'), quote);
    entries[key] = value;
  }
  return entries;
}

function escapeSingleQuoted(value) {
  return value.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
}

function applyUpdates(filePath, updates) {
  let src = fs.readFileSync(filePath, 'utf8');
  let changed = 0;
  for (const [key, nextVal] of Object.entries(updates)) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`('${escapedKey}'\\s*:\\s*)('(?:\\\\'|[^'])*'|"(?:\\\\"|[^"])*")`);
    if (re.test(src)) {
      src = src.replace(re, `$1'${escapeSingleQuoted(nextVal)}'`);
      changed += 1;
    }
  }
  if (changed > 0) {
    fs.writeFileSync(filePath, src, 'utf8');
  }
  return changed;
}

const [, , command, argPath, flag] = process.argv;

if (command === 'export') {
  const outFile = argPath ? path.resolve(ROOT, argPath) : path.join(ROOT, 'content-export.json');
  const fr = parseDictionary(FR_PATH);
  const ar = parseDictionary(AR_PATH);
  const payload = {
    exportedAt: new Date().toISOString(),
    locales: { fr, ar },
  };
  fs.writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Exported ${Object.keys(fr).length} fr keys and ${Object.keys(ar).length} ar keys -> ${outFile}`);
} else if (command === 'import') {
  if (!argPath) {
    console.error('Usage: npm run content:import -- <input.json> [--apply]');
    process.exit(1);
  }
  const inFile = path.resolve(ROOT, argPath);
  const incoming = JSON.parse(fs.readFileSync(inFile, 'utf8'));
  const apply = flag === '--apply';

  for (const [locale, filePath] of [
    ['fr', FR_PATH],
    ['ar', AR_PATH],
  ]) {
    const current = parseDictionary(filePath);
    const next = incoming?.locales?.[locale];
    if (!next || typeof next !== 'object') continue;
    const updates = {};
    const diffs = [];
    for (const [key, val] of Object.entries(next)) {
      if (typeof val !== 'string') continue;
      if (key in current && current[key] !== val) {
        updates[key] = val;
        diffs.push(`  [${locale}] ${key}: "${current[key]}" -> "${val}"`);
      }
    }
    console.log(`[${locale}] ${diffs.length} changed key(s)`);
    if (diffs.length > 0) {
      console.log(diffs.slice(0, 20).join('\n'));
      if (apply) {
        const count = applyUpdates(filePath, updates);
        console.log(`[${locale}] Applied ${count} update(s) to ${path.relative(ROOT, filePath)}`);
      }
    }
  }
  if (!apply) {
    console.log('Dry run only. Re-run with --apply to write changes.');
  }
} else {
  console.error('Usage: node scripts/content-cli.mjs <export [out.json] | import <in.json> [--apply]>');
  process.exit(1);
}
