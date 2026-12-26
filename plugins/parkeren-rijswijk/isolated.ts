import setup from './index.ts';

interface Login {
  action: 'describe' | 'connect' | 'authorize';
  config: Record<string, string>;
  method: string;
  methodId: string;
  url: string;
  force: boolean;
  credentials: unknown;
}
interface Context {
  http: { fetch(url: string, init: { method?: string; body: string }): Promise<Response> };
}

export default async function isolated(ctx: Context, args: Login) {
  const service = setup(async (url, init) => ctx.http.fetch(String(url), {
    method: init?.method, body: String(init?.body),
  })).services![0];
  if (args.action === 'describe') return { name: service.name };
  const auth = service.authMethods[0];
  if (args.methodId !== auth.id) throw new Error('Unsupported method');
  if (args.action === 'connect') return auth.connect({ config: args.config, callbackUrl: '', state: '' });
  if (args.action !== 'authorize') throw new Error('Unsupported action');
  const req = { url: new URL(args.url), method: args.method, headers: new Headers() };
  const result = await auth.authorize(req, {
    id: '', name: '', methodId: auth.id, serviceId: service.id, config: {}, credentials: args.credentials,
  }, { force: args.force });
  req.headers.delete('content-type');
  return { headers: Object.fromEntries(req.headers), credentials: result?.credentials };
}
