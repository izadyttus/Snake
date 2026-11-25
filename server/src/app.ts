import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { createRng } from '@snake/shared';
import type { GameConfig } from '@snake/shared';
import { Hub, handleConnection } from './connection';
import { RoomRegistry } from './rooms';
import type { ServerConfig } from './serverConfig';

const WS_PATH = '/ws';
const HEALTH_PATH = '/health';
const SEED_RANGE = 2 ** 31;

function pathOf(url: string | undefined): string {
  try { return new URL(url ?? '/', 'http://localhost').pathname; } catch { return ''; }   // unparsable target: matches no route
}

export async function createApp(opts: { cfg: GameConfig; scfg: ServerConfig; seed?: number; port?: number }):
  Promise<{ port: number; close(): Promise<void> }> {
  const { cfg, scfg } = opts;
  const hub = new Hub();
  const registry = new RoomRegistry({ cfg, scfg, rng: createRng(opts.seed ?? randomInt(SEED_RANGE)), transport: hub });
  const wss = new WebSocketServer({ noServer: true, maxPayload: scfg.maxPayload });
  wss.on('connection', ws => handleConnection(ws, { registry, hub, scfg }));

  const server = createServer((req, res) => {
    if (req.method === 'GET' && pathOf(req.url) === HEALTH_PATH) {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
      res.end('ok');
    } else {
      res.writeHead(404).end();
    }
  });
  server.on('upgrade', (req, socket, head) => {
    if (pathOf(req.url) !== WS_PATH) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port ?? 0, resolve);
  });
  return {
    port: (server.address() as AddressInfo).port,
    close: async () => {
      registry.disposeAll();
      for (const c of wss.clients) c.terminate();
      wss.close();
      await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
    },
  };
}
