import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import net from 'node:net';
import WebSocket from 'ws';
import { DEFAULT_CONFIG } from '@snake/shared';
import type { ServerMsg } from '@snake/shared';
import { createApp } from '../src/app';
import { DEFAULT_SERVER_CONFIG } from '../src/serverConfig';

type Msg = ServerMsg & Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
const FAST = { ...DEFAULT_CONFIG, turnMs: 150, animMs: 10, countdownMs: 0, maxTurns: 5, minTurnExtraMs: 50 };

interface Client {
  ws: WebSocket; frames: string[]; welcome: Msg;
  send(m: object): void; raw(s: string): void;
  next(t: string, ms?: number): Promise<Msg>;
  collect(t: string, ms: number): Promise<Msg[]>;
  closed(): Promise<number>;
}

let app: Awaited<ReturnType<typeof createApp>>, fastApp: typeof app;
const clients: WebSocket[] = [];
const url = (a: typeof app) => `ws://localhost:${a.port}/ws`;

function connect(a: typeof app): Promise<Client> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url(a)); clients.push(ws);
    const queue: Msg[] = []; const frames: string[] = []; let wake: (() => void) | null = null;
    let closeCode: number | null = null; let closeWake: ((c: number) => void) | null = null;
    ws.on('message', d => { frames.push(d.toString()); queue.push(JSON.parse(d.toString())); wake?.(); });
    ws.on('close', c => { closeCode = c; closeWake?.(c); wake?.(); });
    ws.on('error', reject);
    const c: Client = {
      ws, frames, welcome: null as unknown as Msg,
      send: m => ws.send(JSON.stringify(m)), raw: s => ws.send(s),
      async next(t, ms = 3000) {
        const end = Date.now() + ms;
        for (;;) {
          const i = queue.findIndex(m => m.t === t);
          if (i >= 0) return queue.splice(i, 1)[0]!;
          if (Date.now() > end) throw new Error(`timeout waiting for ${t}`);
          await new Promise<void>(r => { wake = r; setTimeout(r, 50); });
        }
      },
      async collect(t, ms) {
        await new Promise(r => setTimeout(r, ms));
        const out = queue.filter(m => m.t === t); for (const m of out) queue.splice(queue.indexOf(m), 1); return out;
      },
      closed: () => closeCode !== null ? Promise.resolve(closeCode) : new Promise(r => { closeWake = r; }),
    };
    ws.on('open', () => resolve(c));
  });
}
const client = () => connect(app);
async function created(a = app, nick = 'A'): Promise<Client> {
  const c = await connect(a); c.send({ t: 'create', nick }); c.welcome = await c.next('welcome'); return c;
}
async function joined(host: Client, nick = 'B'): Promise<Client> {
  const c = await connect(app); c.send({ t: 'join', code: host.welcome.code, nick }); c.welcome = await c.next('welcome'); return c;
}

beforeAll(async () => {
  app = await createApp({ cfg: DEFAULT_CONFIG, scfg: DEFAULT_SERVER_CONFIG, seed: 1 });
  fastApp = await createApp({ cfg: FAST, scfg: DEFAULT_SERVER_CONFIG, seed: 2 });
});
afterAll(async () => { for (const w of clients) w.terminate(); await app.close(); await fastApp.close(); });

describe('http', () => {
  it('health', async () => {
    const r = await fetch(`http://localhost:${app.port}/health`);
    expect(r.status).toBe(200); expect(await r.text()).toBe('ok'); expect(r.headers.get('access-control-allow-origin')).toBe('*');
  });
  it('malformed request target does not crash the server', async () => {
    const upgrade = ['Upgrade: websocket', 'Connection: Upgrade', 'Sec-WebSocket-Version: 13', 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ=='];
    for (const lines of [['GET http://[ HTTP/1.1'], ['GET http://[ HTTP/1.1', ...upgrade]]) {
      const sock = net.connect(app.port, 'localhost'); sock.on('error', () => {});
      const reply = await new Promise<string>(resolve => {
        let buf = ''; sock.on('data', d => { buf += d; }); sock.on('close', () => resolve(buf));
        sock.write([...lines, 'Host: localhost', '', ''].join('\r\n')); setTimeout(() => { sock.destroy(); }, 500);
      });
      expect(reply === '' || reply.startsWith('HTTP/1.1 404')).toBe(true);
    }
    expect((await fetch(`http://localhost:${app.port}/health`)).status).toBe(200);
  });
  it('anything else is 404', async () => { expect((await fetch(`http://localhost:${app.port}/nope`)).status).toBe(404); });
});

describe('websocket', () => {
  it('create → welcome with 4-letter code; join by lowercase code', async () => {
    const a = await client(); a.send({ t: 'create', nick: 'A' }); const w = await a.next('welcome'); expect(w.code).toMatch(/^[A-Z]{4}$/);
    expect((await a.next('snapshot')).you).toBe(w.you);
    const b = await client(); b.send({ t: 'join', code: ` ${w.code.toLowerCase()} `, nick: 'B' }); expect((await b.next('welcome')).code).toBe(w.code);
  });

  it('unknown code → NO_ROOM; unknown resume → ROOM_EXPIRED', async () => {
    const a = await client(); a.send({ t: 'join', code: 'ZZZZ', nick: 'A' }); expect(await a.next('error')).toMatchObject({ code: 'NO_ROOM' });
    a.send({ t: 'resume', code: 'ZZZZ', token: 'x' }); expect(await a.next('error')).toMatchObject({ code: 'ROOM_EXPIRED' });
  });

  it('bad nick → BAD_NICK', async () => {
    const a = await client(); a.send({ t: 'create', nick: '   ' }); expect(await a.next('error')).toMatchObject({ code: 'BAD_NICK' });
  });

  it('unauthenticated socket cannot start or move', async () => {
    const a = await client(); a.send({ t: 'start' }); a.send({ t: 'dir', gameId: 'x', turn: 1, dir: 'up' }); a.send({ t: 'ping' });
    expect(await a.next('pong')).toBeTruthy();
    expect(a.frames.map(f => JSON.parse(f).t)).toEqual(['pong']);
  });

  it('4th member → ROOM_FULL', async () => {
    const a = await created(); await joined(a, 'B'); await joined(a, 'C');
    const d = await client(); d.send({ t: 'join', code: a.welcome.code, nick: 'D' }); expect(await d.next('error')).toMatchObject({ code: 'ROOM_FULL' });
  });

  it('garbage does not kill server or room', async () => {
    const a = await created(); a.raw('{'); a.raw('{"t":"dir","dir":"foo"}'); a.raw('x'.repeat(10)); a.send({ t: 'ping' });
    expect(await a.next('pong')).toBeTruthy();
  });

  it('oversized message closes only that socket', async () => {
    const a = await created(), b = await joined(a); a.raw('x'.repeat(5000)); await a.closed();
    b.send({ t: 'ping' }); expect(await b.next('pong')).toBeTruthy();
  });

  it('moderate burst: excess dropped, connection lives', async () => {
    const a = await created(); for (let i = 0; i < 30; i++) a.send({ t: 'ping' });
    const pongs = await a.collect('pong', 300); expect(pongs.length).toBeLessThanOrEqual(20); expect(pongs.length).toBeGreaterThan(0);
    await new Promise(r => setTimeout(r, 1_100)); a.send({ t: 'ping' }); expect(await a.next('pong')).toBeTruthy();
  });

  it('flood closes with 1008', async () => {
    const a = await created(); for (let i = 0; i < 60; i++) a.send({ t: 'ping' }); expect(await a.closed()).toBe(1008);
  });

  it('identity from connection: B cannot move for A', async () => {
    const a = await created(), b = await joined(a); a.send({ t: 'start' });
    const sa = await waitSnap(a, s => s.phase === 'countdown' || s.phase === 'playing', DEFAULT_CONFIG.countdownMs + 3000);
    await waitSnap(a, s => s.phase === 'playing', DEFAULT_CONFIG.countdownMs + 3000);
    // messages have no identity field (strict schema); the choice is attributed to the sending connection only
    b.send({ t: 'dir', gameId: sa.game.gameId, turn: 1, dir: 'up' });
    const s = await waitSnap(a, x => x.game?.chosen.length > 0);
    expect(s.game.chosen).toEqual([b.welcome.you]);
  }, 10_000);

  it("no message to B contains A's choice before reveal", async () => {
    const a = await created(), b = await joined(a); a.send({ t: 'start' });
    const sb = await waitSnap(b, s => s.phase === 'playing', DEFAULT_CONFIG.countdownMs + 3000);
    b.frames.length = 0;
    a.send({ t: 'dir', gameId: sb.game.gameId, turn: 1, dir: 'up' });
    await waitSnap(a, s => s.game?.myChoice === 'up');
    await new Promise(r => setTimeout(r, 100));
    expect(b.frames.length).toBeGreaterThan(0);
    expect(b.frames.join('')).not.toContain('"up"');   // snakes start facing right/left
  }, 10_000);

  it('resume with token restores same snake; second tab replaces first', async () => {
    const a1 = await created(); const { token, code, you } = a1.welcome; const a2 = await client(); a2.send({ t: 'resume', code, token });
    expect((await a2.next('welcome')).you).toBe(you); expect(await a1.next('error')).toMatchObject({ code: 'REPLACED' }); expect(await a1.closed()).toBe(4001);
    expect((await a2.next('snapshot')).members.find((m: any) => m.id === you).connected).toBe(true);   // replaced socket's close did not detach
    await new Promise(r => setTimeout(r, 100));
    a2.send({ t: 'ping' }); await a2.next('pong');
  });

  it('replaced socket cannot act as the member (leave/dir ignored)', async () => {
    const a1 = await created(); const { token, code, you } = a1.welcome;
    a1.send({ t: 'start' });
    const a2 = await client(); a2.send({ t: 'resume', code, token }); await a2.next('welcome'); await a2.next('snapshot');
    a1.ws.send(JSON.stringify({ t: 'dir', gameId: 'x', turn: 1, dir: 'up' }));
    a1.ws.send(JSON.stringify({ t: 'leave' }));
    await new Promise(r => setTimeout(r, 200));
    const probe = await joined(a1, 'P');
    const s = await waitSnap(probe, x => x.members.length === 2);
    expect(s.members.find((m: any) => m.id === you)).toMatchObject({ connected: true });
  });

  it('resume after disconnect reconnects the member', async () => {
    const a = await created(), b = await joined(a); const { token, code, you } = b.welcome;
    b.ws.close(); await b.closed();
    await waitSnap(a, s => s.members.some((m: any) => m.id === you && !m.connected));
    const b2 = await client(); b2.send({ t: 'resume', code, token }); await b2.next('welcome');
    await waitSnap(a, s => s.members.some((m: any) => m.id === you && m.connected));
  });

  it('wrong token does not take over', async () => {
    const a = await created(); const x = await client(); x.send({ t: 'resume', code: a.welcome.code, token: 'nope' });
    expect(await x.next('error')).toMatchObject({ code: 'TOKEN_UNKNOWN' });
    a.send({ t: 'ping' }); expect(await a.next('pong')).toBeTruthy();
    expect(a.ws.readyState).toBe(WebSocket.OPEN);
  });

  it('full game path: 2 players play 5 fast turns to results', async () => {
    const a = await created(fastApp);
    const b = await connect(fastApp); b.send({ t: 'join', code: a.welcome.code, nick: 'B' }); b.welcome = await b.next('welcome');
    a.send({ t: 'start' });
    const s = await waitSnap(a, x => x.phase === 'over', 8000);
    expect(s.game.turn).toBe(5); expect(s.game.results.length).toBe(2); expect(s.game.chosen).toEqual([]);
  });
});

async function waitSnap(c: Client, pred: (s: any) => boolean, ms = 3000): Promise<any> {   // eslint-disable-line @typescript-eslint/no-explicit-any
  const end = Date.now() + ms;
  for (;;) {
    const s = await c.next('snapshot', Math.max(1, end - Date.now()));
    if (pred(s)) return s;
  }
}
