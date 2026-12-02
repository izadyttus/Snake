import type { Dir, GameConfig, Point, PublicGame } from '@snake/shared';
import { UI } from '../config';
import { headLabels, shownChoice } from '../labels';
import type { View } from '../store';
import { easeOut, prefersReducedMotion, segmentPositions } from './anim';
import { Particles } from './particles';

const STEP: Record<Dir, Point> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const HALF = 0.5; // środek pola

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

/** Kolor gracza wg PublicMember.color. */
export function colorOf(view: View, snakeId: string): string {
  const m = view.snap.members.find(x => x.id === snakeId);
  return UI.colors[(m?.color ?? 0) % UI.colors.length]!;
}

function tracePath(ctx: CanvasRenderingContext2D, path: Point[], cell: number): void {
  ctx.beginPath();
  path.forEach((q, i) => {
    const x = (q.x + HALF) * cell;
    const y = (q.y + HALF) * cell;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
}

/**
 * Plansza w stylu neonowym: tło z siatką (z pamięci podręcznej), świecące jabłka i węże (poświata raz
 * na węża, nie na segment), inicjał na głowie, strzałka własnego wyboru oraz efekty tury.
 * Każdy nowy stan tury zaczyna przesunięcie od stanu poprzedniego (view.from); trwająca animacja
 * kończy się wtedy od razu (zaległe rozbłyski odpalają się natychmiast).
 */
export class BoardRenderer {
  private readonly particles = new Particles();
  private key: string | null = null;          // gameId:turn rysowanego stanu
  private gameId: string | null = null;
  private startedAt = 0;
  private pendingAte: { at: Point; color: string }[] = [];
  private lastNow: number | null = null;
  private grid: HTMLCanvasElement | null = null;
  private labels: { snap: View['snap']; map: Record<string, string> } | null = null;

  constructor(private readonly cfg: GameConfig) {}

  draw(ctx: CanvasRenderingContext2D, view: View, now: number): void {
    const reduced = prefersReducedMotion();
    const dt = this.lastNow === null ? 0 : now - this.lastNow;
    this.lastNow = now;
    const game = view.snap.game;
    if (game) this.enter(view, game, now, reduced);
    const raw = view.animate && !reduced ? (now - this.startedAt) / UI.boardAnimMs : 1;
    if (raw >= 1) this.flushAte();
    const t = easeOut(raw);
    this.particles.update(dt);

    const cell = ctx.canvas.width / this.cfg.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.drawImage(this.gridFor(ctx.canvas), 0, 0);
    if (!game) return;

    this.drawApples(ctx, game.apples, cell);
    const respawned = new Set(game.events.filter(e => e.type === 'respawned').map(e => e.snakeId));
    const labels = this.labelsFor(view);
    for (const s of game.snakes) {
      if (!s.alive || s.body.length === 0) continue;
      const appearing = view.animate && respawned.has(s.id);
      const prev = view.animate && !appearing ? view.from?.snakes.find(x => x.id === s.id)?.body ?? [] : [];
      const pos = prev.length > 0 ? segmentPositions(prev, s.body, t) : s.body;
      // ścieżka przez środki pól: głowa w drodze, pola ciała z nowego stanu, ogon w drodze (zakręty bez ścinania)
      const path = prev.length > 0 ? [pos[0]!, ...s.body.slice(1), pos[pos.length - 1]!] : s.body;
      const connected = view.snap.members.find(m => m.id === s.id)?.connected ?? false;
      const scale = appearing ? UI.respawnScaleFrom + (1 - UI.respawnScaleFrom) * t : 1;
      const alpha = (connected ? 1 : UI.offlineAlpha) * (appearing ? t : 1);
      const head = pos[0]!;
      this.drawSnake(ctx, path, head, colorOf(view, s.id), labels[s.id] ?? '', cell, scale, alpha);
      if (s.id === view.snap.you && (view.snap.phase === 'countdown' || view.snap.phase === 'playing')) {
        this.drawArrow(ctx, head, STEP[shownChoice(game.myChoice, s.dir)], cell);
      }
    }
    if (!reduced) this.particles.draw(ctx, cell);
  }

  /** Pierwsze narysowanie nowego stanu tury: start przesunięcia i efekty zdarzeń. */
  private enter(view: View, game: PublicGame, now: number, reduced: boolean): void {
    const key = `${game.gameId}:${game.turn}`;
    if (key === this.key) return;
    this.flushAte();
    this.key = key;
    this.startedAt = now;
    if (game.gameId !== this.gameId) { this.gameId = game.gameId; this.particles.clear(); }
    if (reduced) { this.particles.clear(); return; }
    const from = view.animate ? view.from : null;
    if (!from) return; // skok o kilka tur / powrót karty z tła: bez zaległych efektów
    const P = UI.particles;
    for (const e of game.events) {
      const color = colorOf(view, e.snakeId);
      if (e.type === 'died') {
        for (const seg of from.snakes.find(x => x.id === e.snakeId)?.body ?? []) this.particles.burst(seg, color, P.diedPerSegment);
      } else if (e.type === 'ate') {
        this.pendingAte.push({ at: e.at, color });
      } else {
        const head = game.snakes.find(x => x.id === e.snakeId)?.body[0];
        if (head) this.particles.burst(head, color, P.respawn);
      }
    }
  }

  /** Rozbłysk przy zjedzeniu — gdy głowa dojedzie do jabłka (albo od razu, gdy przyszła nowa tura). */
  private flushAte(): void {
    const P = UI.particles;
    for (const a of this.pendingAte) {
      this.particles.burst(a.at, UI.apple, P.ateApple);
      this.particles.burst(a.at, a.color, P.ateSnake);
    }
    this.pendingAte = [];
  }

  private labelsFor(view: View): Record<string, string> {
    if (this.labels?.snap !== view.snap) {
      const nick = new Map(view.snap.members.map(m => [m.id, m.nick]));
      const snakes = view.snap.game?.snakes ?? [];
      this.labels = { snap: view.snap, map: headLabels(snakes.map(s => ({ id: s.id, nick: nick.get(s.id) ?? '?' }))) };
    }
    return this.labels.map;
  }

  /** Tło z siatką i kropkami na przecięciach — rysowane raz na rozmiar płótna. */
  private gridFor(canvas: HTMLCanvasElement): HTMLCanvasElement {
    if (this.grid && this.grid.width === canvas.width && this.grid.height === canvas.height) return this.grid;
    const g = this.grid ?? document.createElement('canvas');
    g.width = canvas.width;
    g.height = canvas.height;
    this.grid = g;
    const ctx = g.getContext('2d');
    if (!ctx) return g;
    const { width: w, height: h } = this.cfg;
    const cell = canvas.width / w;
    ctx.fillStyle = UI.background;
    ctx.fillRect(0, 0, g.width, g.height);
    ctx.strokeStyle = UI.grid;
    ctx.lineWidth = Math.max(1, cell * UI.gridLineWidth);
    ctx.beginPath();
    for (let x = 1; x < w; x++) { ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, h * cell); }
    for (let y = 1; y < h; y++) { ctx.moveTo(0, y * cell); ctx.lineTo(w * cell, y * cell); }
    ctx.stroke();
    const r = cell * UI.gridDotRadius;
    ctx.fillStyle = UI.gridDot;
    ctx.beginPath();
    for (let x = 1; x < w; x++) {
      for (let y = 1; y < h; y++) {
        ctx.moveTo(x * cell + r, y * cell);
        ctx.arc(x * cell, y * cell, r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    return g;
  }

  private drawApples(ctx: CanvasRenderingContext2D, apples: Point[], cell: number): void {
    const circles = (r: number): void => {
      ctx.beginPath();
      for (const a of apples) {
        ctx.moveTo((a.x + HALF) * cell + r, (a.y + HALF) * cell);
        ctx.arc((a.x + HALF) * cell, (a.y + HALF) * cell, r, 0, Math.PI * 2);
      }
      ctx.fill();
    };
    ctx.save();
    ctx.shadowColor = UI.apple;
    ctx.shadowBlur = cell * UI.glowBlur;
    ctx.fillStyle = UI.apple;
    circles(cell * UI.appleRadius);
    ctx.shadowBlur = 0;
    ctx.fillStyle = UI.appleCore;
    circles(cell * UI.appleCoreRadius);
    ctx.restore();
  }

  private drawSnake(ctx: CanvasRenderingContext2D, path: Point[], head: Point, color: string, label: string, cell: number, scale: number, alpha: number): void {
    const cx = (head.x + HALF) * cell;
    const cy = (head.y + HALF) * cell;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // ciało: jedna kreska z poświatą
    tracePath(ctx, path, cell);
    ctx.globalAlpha = alpha * UI.bodyAlpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = cell * UI.bodyWidth * scale;
    ctx.shadowColor = color;
    ctx.shadowBlur = cell * UI.glowBlur;
    ctx.stroke();
    // głowa (też z poświatą)
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * UI.headRadius * scale, 0, Math.PI * 2);
    ctx.fill();
    // jasny rdzeń ciała i inicjał — bez poświaty
    ctx.shadowBlur = 0;
    tracePath(ctx, path, cell);
    ctx.globalAlpha = alpha * UI.coreAlpha;
    ctx.strokeStyle = UI.core;
    ctx.lineWidth = cell * UI.coreWidth * scale;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = UI.headText;
    ctx.font = `800 ${Math.round(cell * UI.headFont * scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + cell * UI.headTextNudge);
    ctx.restore();
  }

  private drawArrow(ctx: CanvasRenderingContext2D, head: Point, d: Point, cell: number): void {
    const baseX = (head.x + HALF + d.x * HALF) * cell;
    const baseY = (head.y + HALF + d.y * HALF) * cell;
    const tipX = baseX + d.x * cell * UI.arrowLength;
    const tipY = baseY + d.y * cell * UI.arrowLength;
    const back = cell * UI.arrowHead;
    ctx.save();
    ctx.strokeStyle = UI.arrow;
    ctx.shadowColor = UI.arrow;
    ctx.shadowBlur = cell * UI.glowBlur;
    ctx.lineWidth = cell * UI.arrowWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(tipX, tipY);
    // grot: dwie krótkie kreski cofnięte od czubka, rozchylone prostopadle
    ctx.moveTo(tipX - d.x * back + d.y * back, tipY - d.y * back + d.x * back);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX - d.x * back - d.y * back, tipY - d.y * back - d.x * back);
    ctx.stroke();
    ctx.restore();
  }
}
