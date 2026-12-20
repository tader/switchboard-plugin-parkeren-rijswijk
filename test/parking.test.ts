import test from 'node:test';
import assert from 'node:assert/strict';
import setup from '../plugins/parkeren-rijswijk/index.ts';
import { openapi, origin, prefix } from '../plugins/parkeren-rijswijk/api.ts';

const auth = setup().services![0].authMethods[0];
const config = { username: 'test-pass', password: 'synthetic' };
const connect = () => auth.connect({ config, state: '', callbackUrl: '' });
function request(path: string) {
  return { method: 'POST', url: new URL(path, origin), headers: new Headers({ 'x-http-method-override': 'DELETE' }) };
}

test('authenticate only documented requests, renew on expiry and forced retry', async t => {
  let count = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, options: { redirect: string; body: string }) => {
    assert.equal(url, origin + prefix + 'login');
    assert.equal(options.redirect, 'error');
    assert.equal(JSON.parse(options.body).loginMethod, 2);
    return Response.json({ Permits: [{ PermitMedias: [{}] }] }, { headers: [
      ['set-cookie', '__Host-DVS-Cookie=; path=/'],
      ['set-cookie', '__Host-DVS-Cookie=session' + ++count + '==; path=/'],
      ['set-cookie', '__Host-Xsrf-DVSPortal=csrf; path=/'],
      ['set-cookie', 'other=ignored'],
    ] });
  });
  const conn: any = await connect();
  assert.deepEqual(conn.config, {});
  for (const path of Object.keys(openapi.paths)) {
    const req = request(path);
    await auth.authorize(req, conn, {});
    assert.equal(req.headers.get('cookie'), '__Host-DVS-Cookie=session1==; __Host-Xsrf-DVSPortal=csrf');
    assert.equal(req.headers.get('x-xsrf-token'), 'csrf');
    assert.equal(req.headers.has('x-http-method-override'), false);
  }
  assert.equal(count, 1);
  for (const path of ['https://example.org/', 'http://parkeren.rijswijk.nl' + prefix + 'login/getbase',
    prefix + 'upgrade', prefix + 'login', prefix + 'reservation/end?debug=1']) {
    await assert.rejects(async () => auth.authorize(request(path), conn, { force: true }));
  }
  const req = request(prefix + 'login/getbase');
  await assert.rejects(async () => auth.authorize({ ...req, method: 'GET' }, conn, {}));
  assert.equal(count, 1);
  const retry = await auth.authorize(req, conn, { force: true });
  assert.equal(retry?.credentials.session, 'session2==');
  conn.credentials.issued = 0;
  const refreshed = await auth.authorize(req, conn, {});
  assert.equal(refreshed?.credentials.session, 'session3==');
});

test('reject invalid sign-in and missing cookies without echoing portal data', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ErrorMessage: 'sensitive' }));
  await assert.rejects(async () => connect(), /^Error: No visitor pass available\./);
  t.mock.restoreAll();
  t.mock.method(globalThis, 'fetch', async () => Response.json({ Permits: [{ PermitMedias: [{}] }] }));
  await assert.rejects(async () => connect(), /did not issue a session/);
});

test('portal write operations use the correct fields and casing', () => {
  const cases = [
    ['reservation/create', 'startParking', 'LicensePlate DateFrom DateUntil'],
    ['reservation/end', 'stopParking', 'ReservationID'],
    ['permitmedialicenseplate/upsert', 'savePlate', 'licensePlate updateLicensePlate name'],
    ['permitmedialicenseplate/remove', 'removePlate', 'licensePlate name'],
  ];
  assert.equal(Object.keys(openapi.paths).length, 8);
  for (const [path, id, fields] of cases) {
    const post = openapi.paths[prefix + path].post;
    assert.equal(post.operationId, id);
    assert.deepEqual(post.requestBody.content['application/json'].schema.required,
      ['permitMediaTypeID', 'permitMediaCode', ...fields.split(' ')]);
  }
});

test('every API reference entry has a matching guide row and complete request example', async () => {
  const { readFile } = await import('node:fs/promises');
  const guide = await readFile(new URL('../plugins/parkeren-rijswijk/docs/parking.md', import.meta.url), 'utf8');
  const operations = Object.values(openapi.paths).map(path => path.post);
  assert.equal(new Set(operations.map(op => op.operationId)).size, 8);
  for (const op of operations) {
    assert.ok(guide.includes('| ' + op.summary + ' | `' + op.operationId + '` |'));
    assert.ok(op.description.startsWith(op.operationId));
    assert.ok(op.tags[0]);
    const body = op.requestBody.content['application/json'];
    assert.deepEqual(Object.keys(body.example).sort(), Object.keys(body.schema.properties).sort());
  }
  const overview = openapi.paths[prefix + 'login/getbase'].post;
  assert.match(overview.summary, /^Active sessions.*balance.*saved plates/i);
  assert.match(overview.description, /ActiveReservations/);
  assert.deepEqual(overview.requestBody.content['application/json'].example, {});
});
