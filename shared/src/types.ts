export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Point { x: number; y: number }
export interface Snake {
  id: string;
  body: Point[]; // head first; [] when dead
  dir: Dir;
  alive: boolean;
  respawnTurn: number | null;
  pendingLength: number;
  apples: number;
  deaths: number;
}
export interface GameState {
  turn: number; // last resolved turn, 0 at start
  snakes: Snake[]; // join order
  apples: Point[];
  over: boolean;
}
export type DeathCause = 'wall' | 'body' | 'head' | 'swap';
export type TurnEvent =
  | { type: 'ate'; snakeId: string; at: Point }
  | { type: 'died'; snakeId: string; cause: DeathCause; at: Point }
  | { type: 'respawned'; snakeId: string };
export interface Result { snakeId: string; length: number; apples: number; deaths: number; winner: boolean }
