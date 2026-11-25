import { CODE_ALPHABET, INPUT_LIMITS } from '@snake/shared';
import type { GameConfig, Rng } from '@snake/shared';
import { Room } from './room';
import type { Transport } from './room';
import type { ServerConfig } from './serverConfig';

const MAX_CODE_ATTEMPTS = 100;
const LETTERS = Array.from(CODE_ALPHABET);

export class RoomRegistry {
  private rooms = new Map<string, Room>();
  constructor(private deps: { cfg: GameConfig; scfg: ServerConfig; rng: Rng; transport: Transport }) {}

  create(): Room {
    for (let i = 0; i < MAX_CODE_ATTEMPTS; i++) {
      const code = Array.from({ length: INPUT_LIMITS.codeLength }, () => this.deps.rng.pick(LETTERS)).join('');
      if (this.rooms.has(code)) continue;
      const room = new Room(code, { ...this.deps, onDispose: c => { this.rooms.delete(c); } });
      this.rooms.set(code, room);
      return room;
    }
    throw new Error('could not allocate a unique room code');
  }

  get(code: string): Room | undefined { return this.rooms.get(code); }
  disposeAll(): void { for (const room of [...this.rooms.values()]) room.dispose(); }
  size(): number { return this.rooms.size; }
}
