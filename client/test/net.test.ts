import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Net, type NetStatus } from '../src/net';
import { NET } from '../src/config';

class FakeWS {
  static OPEN = 1; static instances: FakeWS[] = [];
  readyState = 0; sent: string[] = [];
  onopen: (() => void) | null = null; onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null; onerror: (() => void) | null = null;
  constructor(public url: string) { FakeWS.instances.push(this); }
  send(d: string) { this.sent.push(d); }
  close() { this.readyState = 3; this.onclose?.({ code: 1000 }); }
  open() { this.readyState = 1; this.onopen?.(); }
  msg(m: object) { this.onmessage?.({ data: JSON.stringify(m) }); }
  serverClose(code: number) { this.readyState = 3; this.onclose?.({ code }); }
}

const urls = { http: 'http://h', ws: 'ws://h/ws' };
let statuses: NetStatus[]; let msgs: unknown[]; let fetchMock: ReturnType<typeof vi.fn>; let doc: Document;

function make(failures: number | 'always') {
  let n = 0;
  fetchMock = vi.fn(async () => { n++; if (failures === 'always' || n <= failures) throw new Error('down'); return { ok: true } as Response; });
  return new Net({
    urls, onMessage: m => msgs.push(m), onStatus: s => statuses.push(s),
    WS: FakeWS as unknown as typeof WebSocket, fetch: fetchMock as unknown as typeof fetch, doc,
  });
}
const flush = () => vi.advanceTimersByTimeAsync(0);
const last = () => FakeWS.instances[FakeWS.instances.length - 1]!;
async function connected(net: Net) { net.connect(); await flush(); last().open(); }
// advances time while the (fake) server keeps answering, so the silence watchdog stays quiet
async function runAlive(ms: number) {
  for (let t = 0; t < ms; t += NET.pingMs) { await vi.advanceTimersByTimeAsync(NET.pingMs); last().msg({ t: 'pong' }); }
}
function visible() {
  Object.defineProperty(doc, 'visibilityState', { value: 'visible', configurable: true });
  doc.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => { vi.useFakeTimers(); FakeWS.instances = []; statuses = []; msgs = []; doc = document.implementation.createHTMLDocument('t'); });
afterEach(() => { vi.useRealTimers(); });

it('waking: retries /health with backoff, then connects', async () => {
  const net = make(3);
  net.connect();
  await flush(); expect(fetchMock).toHaveBeenCalledTimes(1);                              // t=0
  await vi.advanceTimersByTimeAsync(1_000); expect(fetchMock).toHaveBeenCalledTimes(2);   // t=1s
  await vi.advanceTimersByTimeAsync(2_000); expect(fetchMock).toHaveBeenCalledTimes(3);   // t=3s
  await vi.advanceTimersByTimeAsync(3_999); expect(fetchMock).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(1); expect(fetchMock).toHaveBeenCalledTimes(4);       // t=7s, success
  expect(fetchMock).toHaveBeenCalledWith('http://h/health');
  expect(statuses).toEqual(['waking']);
  expect(FakeWS.instances).toHaveLength(1);
  expect(last().url).toBe('ws://h/ws');
  last().open();
  expect(statuses).toEqual(['waking', 'connected']);
  net.close();
});

it('gives up after 90 s -> failed; retry() starts again', async () => {
  const net = make('always');
  net.connect();
  await vi.advanceTimersByTimeAsync(89_999); expect(statuses).toEqual(['waking']);
  await vi.advanceTimersByTimeAsync(1); expect(statuses).toEqual(['waking', 'failed']);
  const calls = fetchMock.mock.calls.length;
  await vi.advanceTimersByTimeAsync(60_000); expect(fetchMock.mock.calls.length).toBe(calls);
  net.retry();
  await flush(); expect(fetchMock.mock.calls.length).toBe(calls + 1);
  expect(statuses.slice(-1)).toEqual(['waking']);
  net.close();
});

it('pings every 10 s while connected', async () => {
  const net = make(0); await connected(net);
  await vi.advanceTimersByTimeAsync(NET.pingMs);
  expect(last().sent).toEqual([JSON.stringify({ t: 'ping' })]);
  net.close();
});

it('silence 25 s -> reconnecting, via /health again', async () => {
  const net = make(0); await connected(net);
  const ws = last();
  await vi.advanceTimersByTimeAsync(20_000); ws.msg({ t: 'pong' });
  await vi.advanceTimersByTimeAsync(24_999); expect(statuses).toEqual(['waking', 'connected']);
  await vi.advanceTimersByTimeAsync(1);
  expect(statuses).toEqual(['waking', 'connected', 'reconnecting']);
  expect(ws.readyState).toBe(3);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(FakeWS.instances).toHaveLength(2);
  net.close();
});

it('forwards parsed messages', async () => {
  const net = make(0); await connected(net);
  last().msg({ t: 'pong' }); expect(msgs).toEqual([{ t: 'pong' }]);
  net.close();
});

it('send returns false when not open, true when open', async () => {
  const net = make(0);
  expect(net.send({ t: 'ping' })).toBe(false);
  await connected(net);
  expect(net.send({ t: 'start' })).toBe(true);
  expect(last().sent).toContain(JSON.stringify({ t: 'start' }));
  net.close();
});

it('close 4001 -> replaced, no reconnect', async () => {
  const net = make(0); await connected(net);
  last().serverClose(4001);
  expect(statuses.slice(-1)).toEqual(['replaced']);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(FakeWS.instances).toHaveLength(1);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  net.close();
});

it('abnormal close -> reconnecting with new socket', async () => {
  const net = make(0); await connected(net);
  last().serverClose(1006);
  expect(statuses.slice(-1)).toEqual(['reconnecting']);
  await flush(); expect(FakeWS.instances).toHaveLength(2);
  net.close();
});

it('keep-alive: /health every 5 min while connected, stops after close()', async () => {
  const net = make(0); await connected(net);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await runAlive(300_000); expect(fetchMock).toHaveBeenCalledTimes(2);
  await runAlive(300_000); expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(FakeWS.instances).toHaveLength(1);
  net.close();
  await vi.advanceTimersByTimeAsync(600_000); expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('keep-alive failure is ignored', async () => {
  const net = make(0); await connected(net);
  fetchMock.mockRejectedValue(new Error('x'));
  await runAlive(300_000);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(statuses.slice(-1)).toEqual(['connected']);
  net.close();
});

it('visibility visible while waiting in backoff retries immediately', async () => {
  const net = make(1); net.connect(); await flush();   // first attempt failed, 1 s wait pending
  expect(fetchMock).toHaveBeenCalledTimes(1);
  visible();
  await flush(); expect(fetchMock).toHaveBeenCalledTimes(2);
  net.close();
});

it('visibility visible with an open socket does nothing', async () => {
  const net = make(0); await connected(net);
  visible();
  await flush(); expect(fetchMock).toHaveBeenCalledTimes(1); expect(FakeWS.instances).toHaveLength(1);
  net.close();
});

it('rapid close loop after successful /health backs off with growing gaps', async () => {
  const net = make(0); net.connect(); await flush();
  const times: number[] = [];
  let seen = 0;
  for (let t = 0; t < 60_000; t += 100) {
    while (seen < FakeWS.instances.length) { times.push(t); const w = FakeWS.instances[seen++]!; w.open(); w.serverClose(1008); }
    await vi.advanceTimersByTimeAsync(100);
  }
  expect(times.length).toBeLessThan(12);
  const gaps = times.slice(1).map((v, i) => v - times[i]!);
  expect(gaps[1]!).toBeGreaterThan(gaps[0]!);
  expect(gaps[gaps.length - 1]!).toBeGreaterThanOrEqual(7_900);
  net.close();
});

it('backoff resets after a stable connection', async () => {
  const net = make(0); await connected(net);
  last().serverClose(1006);              // short-lived: next delay 0 first
  await flush(); last().open();
  last().serverClose(1006);              // second short-lived: waits 1 s
  await flush(); expect(FakeWS.instances).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(1_000); expect(FakeWS.instances).toHaveLength(3);
  last().open(); await runAlive(NET.stableConnectionMs + NET.pingMs);
  last().serverClose(1006);
  await flush(); expect(FakeWS.instances).toHaveLength(4);   // immediate again
  net.close();
});

it('socket stuck CONNECTING -> failed at 90 s', async () => {
  const net = make(0); net.connect(); await flush();
  expect(FakeWS.instances).toHaveLength(1);                  // never opens
  await vi.advanceTimersByTimeAsync(89_999); expect(statuses).toEqual(['waking']);
  await vi.advanceTimersByTimeAsync(1); expect(statuses).toEqual(['waking', 'failed']);
  expect(FakeWS.instances[0]!.readyState).toBe(3);
  net.close();
});
