import type { AuthMethod, PluginInstance } from './types/api.d.ts';
import { openapi, origin, prefix, routes } from './api.ts';

async function login(request: typeof fetch, username: string, password: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(15000);
  const response = await request(origin + prefix + 'login', {
    method: 'POST', redirect: 'error',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: username, password, loginMethod: 2, permitMediaTypeID: 1,
      otp: null, resetCode: null, asIdentifier: null, zipCode: null }),
  }).catch(() => { throw new Error('Could not reach Parkeren Rijswijk.'); });
  const result = response.ok ? await response.json().catch(() => null) : null;
  if (!result?.Permits?.some?.((permit: any) => permit.PermitMedias?.length) || result.ErrorMessage) {
    throw new Error('No visitor pass available. Check the pass number and password in the visitor portal.');
  }
  // The portal clears the old session before setting its replacement.
  const cookies = new Map<string, string>();
  for (const header of response.headers.getSetCookie()) {
    const pair = header.split(';')[0];
    const equal = pair.indexOf('=');
    cookies.set(pair.slice(0, equal), pair.slice(equal + 1));
  }
  const session = cookies.get('__Host-DVS-Cookie');
  const xsrf = cookies.get('__Host-Xsrf-DVSPortal');
  if (!session || !xsrf) throw new Error('The visitor portal did not issue a session.');
  return { username, password, session, xsrf, issued: Date.now() };
}

const allowed = new Set(Object.keys(routes).map(path => origin + prefix + path));
function method(request: typeof fetch): AuthMethod {
  return {
    id: 'pass', name: 'Parkeerpas',
    fields: [
      { key: 'username', label: 'Pasnummer', required: true, type: 'secret' },
      { key: 'password', label: 'Wachtwoord / pincode', required: true, type: 'secret' },
    ],
    async connect({ config }) {
      return { credentials: await login(request, config.username, config.password), config: {}, account: { label: 'Parkeerpas Rijswijk' } };
    },
    async authorize(req, conn, { force, signal }) {
      if (req.method !== 'POST' || !allowed.has(req.url.href)) throw new Error('Unsupported parking request.');
      let credentials = conn.credentials;
      if (force || Date.now() - credentials.issued >= 240000) {
        credentials = await login(request, credentials.username, credentials.password, signal);
      }
      for (const key of [...req.headers.keys()]) req.headers.delete(key);
      req.headers.set('content-type', 'application/json');
      req.headers.set('cookie', '__Host-DVS-Cookie=' + credentials.session + '; __Host-Xsrf-DVSPortal=' + credentials.xsrf);
      req.headers.set('x-xsrf-token', credentials.xsrf);
      if (credentials !== conn.credentials) return { credentials };
    },
  };
}

export default function setup(request: typeof fetch = (...args) => fetch(...args)): PluginInstance {
  return { services: [{
    id: 'parkeren-rijswijk', name: 'Parkeren Rijswijk', baseUrl: origin,
    allowedHosts: [new URL(origin).host], openapi, authMethods: [method(request)],
  }] };
}
