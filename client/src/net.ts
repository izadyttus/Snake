import type { ClientMsg, ServerMsg } from '@snake/shared';
import { NET } from './config';

export type NetStatus = 'waking' | 'connected' | 'reconnecting' | 'failed' | 'replaced';

interface NetOptions {
  urls: { http: string; ws: string };
  onMessage(m: ServerMsg): void;
  onStatus(s: NetStatus): void;
  WS?: typeof WebSocket;
  fetch?: typeof fetch;
  doc?: Document;
}

type Timer = ReturnType<typeof setTimeout>;

export class Net {
  private readonly WSImpl: typeof WebSocket;
  private readonly fetchImpl: typeof fetch;
  private readonly doc: Document | undefined;
  private ws: WebSocket | null = null;
  private gen = 0;              // unieważnia spóźnione wywołania po zamknięciu / ponowieniu
  private closed = true;
  private status: NetStatus | null = null;
  private attemptTimer: Timer | null = null;
  private budgetTimer: Timer | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private silenceTimer: Timer | null = null;
  private stableTimer: Timer | null = null;
  private nextDelay = 0;       // pauza przed kolejną próbą po krótkotrwałym połączeniu
  private keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private readonly onVisibility = () => {
    if (this.doc?.visibilityState !== 'visible' || this.closed) return;
    if (this.status === 'replaced') return;
    if (this.ws && this.ws.readyState === this.WSImpl.OPEN) return;
    this.begin(this.status === 'waking' || this.status === 'failed' || this.status === null ? 'waking' : 'reconnecting');
  };

  constructor(private readonly o: NetOptions) {
    this.WSImpl = o.WS ?? WebSocket;
    this.fetchImpl = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
    this.doc = o.doc ?? (typeof document === 'undefined' ? undefined : document);
  }

  connect(): void {
    this.closed = false;
    this.doc?.addEventListener('visibilitychange', this.onVisibility);
    this.begin('waking');
  }

  retry(): void {
    if (this.status === 'failed') this.begin('waking');
  }

  send(m: ClientMsg): boolean {
    if (!this.ws || this.ws.readyState !== this.WSImpl.OPEN) return false;
    this.ws.send(JSON.stringify(m));
    return true;
  }

  close(): void {
    this.closed = true;
    this.gen++;
    this.doc?.removeEventListener('visibilitychange', this.onVisibility);
    this.teardown();
  }

  private setStatus(s: NetStatus): void {
    this.status = s;
    this.o.onStatus(s);
  }

  private clearTimers(): void {
    if (this.attemptTimer) clearTimeout(this.attemptTimer);
    if (this.budgetTimer) clearTimeout(this.budgetTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    if (this.keepAliveTimer) clearInterval(this.keepAliveTimer);
    if (this.stableTimer) clearTimeout(this.stableTimer);
    this.stableTimer = null;
    this.attemptTimer = this.budgetTimer = this.silenceTimer = null;
    this.pingTimer = this.keepAliveTimer = null;
  }

  private teardown(): void {
    this.clearTimers();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      try { ws.close(); } catch { /* ignorujemy */ }
    }
  }

  /** Zaczyna pętlę /health (budzenie serwera) od zera, potem otwiera WS. */
  private begin(status: 'waking' | 'reconnecting'): void {
    this.teardown();
    const gen = ++this.gen;
    if (this.status !== status) this.setStatus(status);
    const start = Date.now();
    this.budgetTimer = setTimeout(() => {
      if (gen !== this.gen) return;
      this.gen++;
      this.teardown();
      this.setStatus('failed');
    }, NET.wakeBudgetMs);
    this.attempt(gen, start, NET.backoffStartMs);
  }

  private attempt(gen: number, start: number, backoff: number): void {
    this.fetchImpl(`${this.o.urls.http}/health`).then(
      () => {
        if (gen !== this.gen) return;
        this.openSocket(gen);
      },
      () => {
        if (gen !== this.gen) return;
        const remaining = NET.wakeBudgetMs - (Date.now() - start);
        if (remaining <= 0) return; // zatrzyma to budgetTimer
        this.attemptTimer = setTimeout(
          () => this.attempt(gen, start, Math.min(backoff * 2, NET.backoffMaxMs)),
          Math.min(backoff, remaining),
        );
      },
    );
  }

  private openSocket(gen: number): void {
    const ws = new this.WSImpl(this.o.urls.ws);
    this.ws = ws;
    ws.onopen = () => {
      if (gen !== this.gen) return;
      if (this.budgetTimer) clearTimeout(this.budgetTimer);
      this.budgetTimer = null;
      this.setStatus('connected');
      this.stableTimer = setTimeout(() => { this.nextDelay = 0; }, NET.stableConnectionMs);
      this.armSilence(gen);
      this.pingTimer = setInterval(() => this.send({ t: 'ping' }), NET.pingMs);
      this.keepAliveTimer = setInterval(() => { this.fetchImpl(`${this.o.urls.http}/health`).catch(() => {}); }, NET.keepAliveMs);
    };
    ws.onmessage = (e: MessageEvent) => {
      if (gen !== this.gen) return;
      this.armSilence(gen);
      let m: ServerMsg;
      try { m = JSON.parse(String(e.data)) as ServerMsg; } catch { return; }
      this.o.onMessage(m);
    };
    ws.onclose = (e: CloseEvent) => {
      if (gen !== this.gen) return;
      if (e.code === NET.replacedCloseCode) {
        this.gen++;
        this.teardown();
        this.setStatus('replaced');
        return;
      }
      this.scheduleReconnect(gen);
    };
  }

  private armSilence(gen: number): void {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.silenceTimer = setTimeout(() => {
      if (gen === this.gen) this.scheduleReconnect(gen);
    }, NET.silenceMs);
  }

  /** Po zerwaniu: odczekaj bieżący backoff (rośnie, dopóki połączenie nie utrzyma się stabilnie), potem /health od nowa. */
  private scheduleReconnect(gen: number): void {
    const delay = this.nextDelay;
    this.nextDelay = Math.min(Math.max(delay * 2, NET.backoffStartMs), NET.backoffMaxMs);
    this.teardown();
    this.setStatus('reconnecting');
    if (delay === 0) { this.begin('reconnecting'); return; }
    this.attemptTimer = setTimeout(() => { if (gen === this.gen) this.begin('reconnecting'); }, delay);
  }
}
