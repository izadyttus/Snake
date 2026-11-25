import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG, createRng, normalizeCode } from '@snake/shared';
import type { ServerMsg } from '@snake/shared';
import { Room } from '../src/room';
import { RoomRegistry } from '../src/rooms';
import { DEFAULT_SERVER_CONFIG } from '../src/serverConfig';

type Snap = Extract<ServerMsg, { t: 'snapshot' }>;
let sent: Map<string, ServerMsg[]>;
let disposed: boolean;
const transport = { send: (id: string, msg: ServerMsg) => { (sent.get(id) ?? sent.set(id, []).get(id)!).push(msg); } };
const sentTo = (id: string) => sent.get(id) ?? [];
const lastSnapshot = (id: string): Snap => [...sentTo(id)].reverse().find((m): m is Snap => m.t === 'snapshot')!;
const mk = () => new Room('ABCD', { cfg: DEFAULT_CONFIG, scfg: DEFAULT_SERVER_CONFIG, rng: createRng(1), transport, onDispose: () => { disposed = true; } });
const mkRegistry = () => new RoomRegistry({ cfg: DEFAULT_CONFIG, scfg: DEFAULT_SERVER_CONFIG, rng: createRng(2), transport });
const id = (r: ReturnType<Room['addMember']>): string => { if (!r.ok) throw new Error(r.code); return r.member.id; };

beforeEach(() => { vi.useFakeTimers(); sent = new Map(); disposed = false; });
afterEach(() => { vi.useRealTimers(); });

describe('Room', () => {
  it('caps at 3 members', () => { const r = mk(); ['a','b','c'].forEach(n => r.addMember(n)); expect(r.addMember('d')).toEqual({ ok: false, code: 'ROOM_FULL' }); });
  it('rejects bad nick', () => expect(mk().addMember('  ')).toEqual({ ok: false, code: 'BAD_NICK' }));
  it('dedupes nicks and assigns colors in order', () => { const r = mk(); const a = r.addMember('Ola'), b = r.addMember('Ola');
    expect([a, b].map(x => x.ok && [x.member.nick, x.member.color])).toEqual([['Ola',0],['Ola 2',1]]); });
  it('host = first connected by join order; passes on detach; none when all gone', () => {
    const r = mk(); const a = id(r.addMember('A')), b = id(r.addMember('B'));
    expect(r.hostId()).toBe(a); r.detach(a); expect(r.hostId()).toBe(b); r.detach(b); expect(r.hostId()).toBeNull(); r.attach(a); expect(r.hostId()).toBe(a);
  });
  it('start: only host, needs ≥2 connected', () => {
    const r = mk(); const a = id(r.addMember('A')); r.start(a); expect(r.phase()).toBe('lobby');
    const b = id(r.addMember('B')); r.start(b); expect(r.phase()).toBe('lobby'); r.start(a); expect(r.phase()).toBe('countdown');
  });
  it('double start creates one game', () => {
    const r = mk(); const a = id(r.addMember('A')); id(r.addMember('B')); r.start(a); r.start(a);
    vi.advanceTimersByTime(3000); const g = lastSnapshot(a).game!; expect(g.turn).toBe(0);
    expect(r.phase()).toBe('playing');
    expect(new Set(sentTo(a).filter((m): m is Snap => m.t === 'snapshot' && !!m.game).map(m => m.game!.gameId)).size).toBe(1);
  });
  it('leave frees the slot', () => { const r = mk(); const ids = ['a','b','c'].map(n => id(r.addMember(n))); r.leave(ids[0]!); expect(r.addMember('d').ok).toBe(true); });
  it('new member gets the smallest free color', () => {
    const r = mk(); const [a, b] = ['A','B','C'].map(n => id(r.addMember(n))) as [string, string, string]; r.leave(a);
    const d = r.addMember('D'); expect(d.ok && d.member.color).toBe(0);
    expect(new Set(lastSnapshot(b).members.map(m => m.color)).size).toBe(3);
  });
  it('drops member disconnected 2 min in lobby', () => { const r = mk(); const a = id(r.addMember('A')); const b = id(r.addMember('B'));
    r.detach(b); vi.advanceTimersByTime(130_000); expect(lastSnapshot(a).members.map(m => m.id)).toEqual([a]); });
  it('disposes after 5 min with nobody connected; reconnect before that keeps it', () => {
    const r = mk(); const a = id(r.addMember('A')); r.detach(a); vi.advanceTimersByTime(200_000); r.attach(a);
    vi.advanceTimersByTime(200_000); expect(disposed).toBe(false); r.detach(a); vi.advanceTimersByTime(310_000); expect(disposed).toBe(true);
  });
  it('a lone disconnected member is not dropped before the room TTL', () => {
    const r = mk(); const a = id(r.addMember('A')); r.detach(a); vi.advanceTimersByTime(200_000);
    const before = sentTo(a).length; r.attach(a);
    expect(sentTo(a).length).toBe(before + 1); expect(lastSnapshot(a).members.map(m => m.id)).toEqual([a]);
  });
  it('members are not dropped during countdown or playing', () => {
    const r = mk(); const a = id(r.addMember('A')), b = id(r.addMember('B')); r.start(a); r.detach(b);
    vi.advanceTimersByTime(2_000); expect(r.phase()).toBe('countdown');
    vi.advanceTimersByTime(150_000); expect(r.phase()).toBe('playing');
    expect(lastSnapshot(a).members.map(m => m.id)).toEqual([a, b]);
  });
  it('disposes 5 min after the last connected member leaves while others are only disconnected', () => {
    const r = mk(); const a = id(r.addMember('A')), b = id(r.addMember('B')); r.detach(b); r.leave(a);
    vi.advanceTimersByTime(290_000); expect(disposed).toBe(false);
    vi.advanceTimersByTime(20_000); expect(disposed).toBe(true);
  });
  it('dispose clears all timers', () => { const r = mk(); const a = id(r.addMember('A')); id(r.addMember('B')); r.start(a); r.dispose(); expect(vi.getTimerCount()).toBe(0); });
});

describe('RoomRegistry', () => {
  it('makes unique codes', () => { const reg = mkRegistry(); const codes = new Set(Array.from({ length: 200 }, () => reg.create().code)); expect(codes.size).toBe(200);
    codes.forEach(c => expect(normalizeCode(c)).toBe(c)); expect(reg.size()).toBe(200); });
});
