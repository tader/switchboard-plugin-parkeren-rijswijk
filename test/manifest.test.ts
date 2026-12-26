import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openapi as source } from '../plugins/parkeren-rijswijk/api.ts';
import { readFileSync } from 'node:fs';
const read = (file: string) => JSON.parse(readFileSync(new URL('../plugins/parkeren-rijswijk/' + file, import.meta.url), 'utf8'));
const manifest = read('plugin.json'), reference = read('openapi.json');

test('isolated reference retains every operation and limits changes to optional routes', () => {
  const [http, secrets] = manifest.permissions.required;
  assert.equal(http.type, 'network.http');
  assert.deepEqual(secrets, { type: 'secrets.read', name: 'session' });
  assert.equal(http.rules[0].adapter.requests.every((r: { url: string }) => r.url.startsWith('https://')), true);
  assert.deepEqual(Object.keys(reference.paths), Object.keys(source.paths));
  const options = manifest.permissions.optional.flatMap((o: { grants: {rules: {path:string;methods:string[]}[]}[] }) => o.grants[0].rules);
  const optional = new Set(options.map((rule: { path:string; methods:string[] }) => rule.path));
  for (const [path, methods] of Object.entries(source.paths)) {
    assert.deepEqual(Object.keys(reference.paths[path]), Object.keys(methods));
    for (const [verb, operation] of Object.entries(methods)) {
      const shown = reference.paths[path][verb];
      assert.equal(shown.operationId, operation.operationId);
      assert.equal(shown.summary, operation.summary);
      if (verb === 'get') continue;
      assert.ok(shown.requestBody);
      const full = http.rules[0].adapter.base + path.slice(1);
      const pattern = full.replace(/\{\w+\}/g, '{}');
      const pathOnly = (value: string) => value.replace(/\{\w+\}/g, '{}');
      const enabled = options.some((rule: { path:string; methods:string[] }) => pathOnly(rule.path) === pattern && rule.methods.includes(verb.toUpperCase()));
      const required = http.rules.some((rule: { path:string; methods:string[] }) => rule.path === full && rule.methods.includes(verb.toUpperCase()));
      assert.equal(required, /\/(?:login|history)\//.test(path));
      assert.equal(enabled, !required);
    }
  }
  assert.equal(optional.size, options.length);
});
