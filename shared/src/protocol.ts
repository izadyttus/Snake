import { z } from 'zod';
import { INPUT_LIMITS } from './config';
import type { Dir, Point, Result, Snake, TurnEvent } from './types';

const nick = z.string().max(INPUT_LIMITS.nickMaxWire);
const code = z.string().max(INPUT_LIMITS.codeMaxWire);
const token = z.string().max(INPUT_LIMITS.tokenMaxWire);

const clientMsgSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('create'), nick }).strict(),
  z.object({ t: z.literal('join'), code, nick }).strict(),
  z.object({ t: z.literal('resume'), code, token }).strict(),
  z.object({ t: z.literal('start') }).strict(),
  z.object({ t: z.literal('leave') }).strict(),
  z.object({ t: z.literal('ping') }).strict(),
  z.object({
    t: z.literal('dir'),
    gameId: z.string().max(INPUT_LIMITS.tokenMaxWire),
    turn: z.number().int(),
    dir: z.enum(['up', 'down', 'left', 'right']),
  }).strict(),
]);

export type ClientMsg =
  | { t: 'create'; nick: string } | { t: 'join'; code: string; nick: string }
  | { t: 'resume'; code: string; token: string } | { t: 'start' } | { t: 'leave' } | { t: 'ping' }
  | { t: 'dir'; gameId: string; turn: number; dir: Dir };

export function parseClientMsg(raw: string): ClientMsg | null {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return null; }
  const res = clientMsgSchema.safeParse(data);
  return res.success ? res.data : null;
}

export type Phase = 'lobby' | 'countdown' | 'playing' | 'over';
export interface PublicMember { id: string; nick: string; color: number; connected: boolean; inGame: boolean }
export interface PublicGame {
  gameId: string; turn: number; maxTurns: number; remainingMs: number;
  snakes: (Snake & { length: number })[]; apples: Point[]; chosen: string[]; myChoice: Dir | null;
  events: TurnEvent[]; results: Result[] | null;
}
export type ServerMsg =
  | { t: 'welcome'; code: string; token: string; you: string }
  | { t: 'snapshot'; code: string; you: string; hostId: string | null; phase: Phase; members: PublicMember[]; game: PublicGame | null }
  // ROOM_EXPIRED: resume do nieistniejącego pokoju; TOKEN_UNKNOWN: pokój istnieje, tokenu w nim nie ma (kod użyty ponownie)
  | { t: 'error'; code: 'ROOM_FULL' | 'NO_ROOM' | 'ROOM_EXPIRED' | 'TOKEN_UNKNOWN' | 'BAD_NICK' | 'REPLACED' }
  | { t: 'pong' };
