import type { Dir, GameConfig, Point } from '@snake/shared';
import { UI } from '../config';
import { headLabels, shownChoice } from '../labels';
import type { View } from '../store';

const STEP: Record<Dir, Point> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** Rozmiar pola w pikselach CSS; płótno w pikselach urządzenia (ostry obraz przy devicePixelRatio > 1). */
export function fitCanvas(canvas: HTMLCanvasElement, container: HTMLElement, cfg: GameConfig): number {
  const cell = Math.max(1, Math.floor(Math.min(container.clientWidth / cfg.width, container.clientHeight / cfg.height)));
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${cell * cfg.width}px`;
  canvas.style.height = `${cell * cfg.height}px`;
  canvas.width = Math.round(cell * cfg.width * dpr);
  canvas.height = Math.round(cell * cfg.height * dpr);
  return cell;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Prosta plansza: kwadraty w kolorach graczy, inicjał na głowie, strzałka własnego wyboru, jabłka jako koła.
 * t (0..1) — postęp animacji; gdy view.animate, każdy segment jedzie liniowo z miejsca segmentu przed nim
 * (ogon zostaje na swoim polu), inaczej stan rysowany od razu.
 */
export function drawBoard(ctx: CanvasRenderingContext2D, view: View, cfg: GameConfig, t: number): void {
  const cell = ctx.canvas.width / cfg.width;
  const { snap } = view;
  const game = snap.game;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = UI.background;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  ctx.strokeStyle = UI.grid;
  ctx.lineWidth = UI.gridLineWidth;
  ctx.beginPath();
  for (let x = 0; x <= cfg.width; x++) { ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, cfg.height * cell); }
  for (let y = 0; y <= cfg.height; y++) { ctx.moveTo(0, y * cell); ctx.lineTo(cfg.width * cell, y * cell); }
  ctx.stroke();
  if (!game) return;

  ctx.fillStyle = UI.apple;
  for (const a of game.apples) {
    ctx.beginPath();
    ctx.arc((a.x + 0.5) * cell, (a.y + 0.5) * cell, cell * UI.appleRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  const byId = new Map(snap.members.map(m => [m.id, m]));
  const labels = headLabels(game.snakes.map(s => ({ id: s.id, nick: byId.get(s.id)?.nick ?? '?' })));
  const respawned = new Set(game.events.filter(e => e.type === 'respawned').map(e => e.snakeId));
  const p = Math.min(1, Math.max(0, t));
  const inset = cell * UI.segmentInset;

  for (const s of game.snakes) {
    if (!s.alive || s.body.length === 0) continue;
    const slide = view.animate && !respawned.has(s.id);
    const color = UI.colors[(byId.get(s.id)?.color ?? 0) % UI.colors.length]!;
    const pos = s.body.map((cur, i) => {
      const from = slide ? (s.body[i + 1] ?? cur) : cur;
      return { x: lerp(from.x, cur.x, p), y: lerp(from.y, cur.y, p) };
    });
    ctx.fillStyle = color;
    for (let i = pos.length - 1; i >= 0; i--) {
      const q = pos[i]!;
      ctx.fillRect(q.x * cell + inset, q.y * cell + inset, cell - 2 * inset, cell - 2 * inset);
    }
    const head = pos[0]!;
    const cx = (head.x + 0.5) * cell;
    const cy = (head.y + 0.5) * cell;
    ctx.fillStyle = UI.headText;
    ctx.font = `bold ${Math.round(cell * UI.headFont)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[s.id] ?? '', cx, cy);

    if (s.id === snap.you && (snap.phase === 'countdown' || snap.phase === 'playing')) {
      const d = STEP[shownChoice(game.myChoice, s.dir)];
      const len = cell * UI.arrowLength;
      const tipX = cx + d.x * (cell / 2 + len);
      const tipY = cy + d.y * (cell / 2 + len);
      const baseX = cx + d.x * cell / 2;
      const baseY = cy + d.y * cell / 2;
      ctx.strokeStyle = UI.arrow;
      ctx.lineWidth = cell * UI.arrowWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(tipX, tipY);
      // grot: dwie krótkie kreski cofnięte od czubka, rozchylone prostopadle
      const back = len / 2;
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - d.x * back + d.y * back, tipY - d.y * back + d.x * back);
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - d.x * back - d.y * back, tipY - d.y * back - d.x * back);
      ctx.stroke();
    }
  }
}
