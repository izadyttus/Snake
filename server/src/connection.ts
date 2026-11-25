import type { WebSocket, RawData } from 'ws';
import { normalizeCode, parseClientMsg, sanitizeNick } from '@snake/shared';
import type { ClientMsg, ServerMsg } from '@snake/shared';
import type { Member, Room, Transport } from './room';
import type { RoomRegistry } from './rooms';
import type { ServerConfig } from './serverConfig';

export const CLOSE_REPLACED = 4001;
export const CLOSE_POLICY = 1008;
const WS_OPEN = 1;

function sendTo(ws: WebSocket, msg: ServerMsg): void {
  if (ws.readyState === WS_OPEN) ws.send(JSON.stringify(msg));
}

/** Maps member ids to their live sockets; this is the Transport the rooms send through. */
export class Hub implements Transport {
  private sockets = new Map<string, WebSocket>();

  send(memberId: string, msg: ServerMsg): void {
    const ws = this.sockets.get(memberId);
    if (ws) sendTo(ws, msg);
  }
  bind(memberId: string, ws: WebSocket): void { this.sockets.set(memberId, ws); }
  socketOf(memberId: string): WebSocket | undefined { return this.sockets.get(memberId); }
  /** True only if `ws` was still the member's socket (a replaced socket no longer is). */
  unbind(memberId: string, ws: WebSocket): boolean {
    if (this.sockets.get(memberId) !== ws) return false;
    this.sockets.delete(memberId);
    return true;
  }
}

interface Bound { room: Room; member: Member }

/** One socket's lifetime: rate limiting, heartbeat, authentication and message dispatch. */
export function handleConnection(ws: WebSocket, deps: { registry: RoomRegistry; hub: Hub; scfg: ServerConfig }): void {
  const { registry, hub, scfg } = deps;
  let bound: Bound | null = null;
  let windowStart = Date.now();
  let windowCount = 0;
  let lastPong = Date.now();

  const heartbeat = setInterval(() => {
    if (Date.now() - lastPong >= scfg.heartbeatTimeoutMs) { ws.terminate(); return; }
    if (ws.readyState === WS_OPEN) ws.ping();
  }, scfg.heartbeatMs);
  ws.on('pong', () => { lastPong = Date.now(); });

  /** welcome always precedes the first snapshot, so the socket is bound to the hub only after it. */
  const bind = (room: Room, member: Member): void => {
    bound = { room, member };
    sendTo(ws, { t: 'welcome', code: room.code, token: member.token, you: member.id });
    hub.bind(member.id, ws);
  };

  const onAuth = (msg: ClientMsg): void => {
    if (msg.t === 'create') {
      if (sanitizeNick(msg.nick) === null) return sendTo(ws, { t: 'error', code: 'BAD_NICK' });
      const room = registry.create();
      const res = room.addMember(msg.nick);
      if (!res.ok) { room.dispose(); return sendTo(ws, { t: 'error', code: res.code }); }
      bind(room, res.member);
      room.sendSnapshot(res.member.id);
    } else if (msg.t === 'join') {
      const code = normalizeCode(msg.code);
      const room = code ? registry.get(code) : undefined;
      if (!room) return sendTo(ws, { t: 'error', code: 'NO_ROOM' });
      const res = room.addMember(msg.nick);
      if (!res.ok) return sendTo(ws, { t: 'error', code: res.code });
      bind(room, res.member);
      room.sendSnapshot(res.member.id);
    } else if (msg.t === 'resume') {
      const code = normalizeCode(msg.code);
      const room = code ? registry.get(code) : undefined;
      if (!room) return sendTo(ws, { t: 'error', code: 'ROOM_EXPIRED' });
      const member = room.byToken(msg.token);
      if (!member) return sendTo(ws, { t: 'error', code: 'TOKEN_UNKNOWN' });
      const old = hub.socketOf(member.id);
      if (old && old !== ws) {
        hub.unbind(member.id, old);
        sendTo(old, { t: 'error', code: 'REPLACED' });
        old.close(CLOSE_REPLACED);
      }
      bind(room, member);
      room.attach(member.id);
      room.sendSnapshot(member.id);
    }
  };

  const onBound = (msg: ClientMsg, { room, member }: Bound): void => {
    // A replaced socket may still deliver messages while it closes; it must not act as the member any more.
    if (hub.socketOf(member.id) !== ws) return;
    // Identity is always the bound member, never anything the message claims.
    if (msg.t === 'start') room.start(member.id);
    else if (msg.t === 'dir') room.choose(member.id, msg.gameId, msg.turn, msg.dir);
    else if (msg.t === 'leave') {
      hub.unbind(member.id, ws);
      bound = null;
      room.leave(member.id);
    }
  };

  ws.on('message', (data: RawData, isBinary: boolean) => {
    try {
      const now = Date.now();
      if (now - windowStart >= scfg.rateWindowMs) { windowStart = now; windowCount = 0; }
      windowCount++;
      if (windowCount > scfg.msgsPerSecKill) { ws.close(CLOSE_POLICY); return; }
      if (windowCount > scfg.msgsPerSecDrop || isBinary) return;
      const msg = parseClientMsg(data.toString());
      if (!msg) return;
      if (msg.t === 'ping') { sendTo(ws, { t: 'pong' }); return; }
      if (bound) onBound(msg, bound); else onAuth(msg);
    } catch (err) {
      console.error('message handling failed:', err);
    }
  });

  ws.on('close', () => {
    clearInterval(heartbeat);
    try {
      if (bound && hub.unbind(bound.member.id, ws)) bound.room.detach(bound.member.id);
    } catch (err) { console.error('detach failed:', err); }
  });
  ws.on('error', err => console.error('socket error:', err));
}
