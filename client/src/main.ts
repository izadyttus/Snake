import './style.css';
import { DEFAULT_CONFIG, normalizeCode, sanitizeNick } from '@snake/shared';
import type { ClientMsg, Dir, ServerMsg } from '@snake/shared';
import { UI } from './config';
import { serverUrls } from './env';
import { bindInput } from './input';
import { Net, type NetStatus } from './net';
import { safeStorage, tokenKey } from './storage';
import { applySnapshot, type View } from './store';
import { Ui } from './ui';

type Session = { t: 'create'; nick: string } | { t: 'join'; code: string; nick: string } | { t: 'resume'; code: string };
type Screen = { t: 'start' } | { t: 'join'; code: string };

const ERROR_TEXT: Record<string, string> = {
  ROOM_FULL: 'Pokój pełny',
  NO_ROOM: 'Nie ma takiego pokoju',
  ROOM_EXPIRED: 'Pokój wygasł',
  BAD_NICK: 'Nieprawidłowy pseudonim',
};

const cfg = DEFAULT_CONFIG;
let session: Session | null = null;     // co wysłać po każdym 'connected'
let back: Screen = { t: 'start' };      // bieżący ekran wejścia — tu wracamy po błędzie
let status: NetStatus | null = null;
let view: View | null = null;
let animStart = 0;
let lastDir: { gameId: string; turn: number; dir: Dir } | null = null;

const net = new Net({ urls: serverUrls(), onMessage, onStatus });
const ui = new Ui(document.getElementById('app')!, {
  onCreate(nick) {
    const n = sanitizeNick(nick);
    if (n === null) return showBack(back, ERROR_TEXT.BAD_NICK);
    begin({ t: 'create', nick: n });
  },
  onJoin(rawCode, nick) {
    const code = normalizeCode(rawCode);
    if (code === null) return showBack(back, ERROR_TEXT.NO_ROOM);
    const n = sanitizeNick(nick);
    if (n === null) return showBack(back, ERROR_TEXT.BAD_NICK);
    begin({ t: 'join', code, nick: n });
  },
  onRetry: () => net.retry(),
  onStart: () => { net.send({ t: 'start' }); },
  onLeave,
  linkFor: code => roomUrl(code).href,
}, cfg);

bindInput({ onDir, root: document.body, buttons: ui.controls });

function roomUrl(code: string | null): URL {
  const u = new URL(location.href);
  if (code) u.searchParams.set('room', code); else u.searchParams.delete('room');
  return u;
}

function setUrlRoom(code: string | null): void {
  history.replaceState(null, '', roomUrl(code).href);
}

function sessionMsg(s: Session): ClientMsg | null {
  if (s.t !== 'resume') return s;
  const token = safeStorage.get(tokenKey(s.code));
  return token ? { t: 'resume', code: s.code, token } : null;
}

/** Ustawia sesję i wysyła ją od razu, jeśli połączenie jest otwarte; inaczej po 'connected'. */
function begin(s: Session): void {
  session = s;
  if (status === 'failed') net.retry();
  const msg = sessionMsg(s);
  if (msg && status === 'connected' && net.send(msg)) return;
  if (status !== 'connected') showStatus();
}

function showBack(screen: Screen, notice?: string): void {
  session = null;
  view = null;
  back = screen;
  ui.overlay(null);
  if (screen.t === 'join') ui.join(screen.code, notice); else ui.start(notice);
}

function onLeave(): void {
  if (session?.t === 'resume') safeStorage.remove(tokenKey(session.code));
  net.send({ t: 'leave' });
  setUrlRoom(null);
  lastDir = null;
  showBack({ t: 'start' });
}

/** Ekran zależny od stanu połączenia, gdy czekamy na wejście do pokoju lub je utraciliśmy. */
function showStatus(): void {
  if (status === 'replaced') { ui.overlay(null); return ui.message('Gra otwarta w innej karcie'); }
  if (!session) return;
  if (status === 'failed') {
    ui.overlay(null);
    return ui.message('Nie udało się połączyć', { action: { label: 'Spróbuj ponownie', run: () => net.retry() } });
  }
  if (status === 'connected') return ui.overlay(null);
  if (view) return ui.overlay('Łączę ponownie…');
  ui.message(status === 'reconnecting' ? 'Łączę ponownie…' : 'Budzę serwer…', { busy: true });
}

function onStatus(s: NetStatus): void {
  status = s;
  if (s === 'connected' && session) {
    const msg = sessionMsg(session);
    if (msg) net.send(msg);
    else return showBack({ t: 'start' });
  }
  showStatus();
}

function onMessage(m: ServerMsg): void {
  if (m.t === 'welcome') {
    safeStorage.set(tokenKey(m.code), m.token);
    session = { t: 'resume', code: m.code };
    setUrlRoom(m.code);
  } else if (m.t === 'snapshot') {
    if (!session || session.t !== 'resume' || session.code !== m.code) return;
    const now = performance.now();
    const prev = view;
    const next = applySnapshot(prev, m, now);
    const sameTurn = !!prev?.snap.game && !!m.game && prev.snap.game.gameId === m.game.gameId && prev.snap.game.turn === m.game.turn;
    // Ten sam stan tury (np. ktoś wybrał) nie przerywa trwającej animacji.
    if (sameTurn) next.animate = prev!.animate; else animStart = now;
    view = next;
    ui.overlay(null);
    ui.room(view, now);
  } else if (m.t === 'error') {
    onError(m.code);
  }
}

function onError(code: Extract<ServerMsg, { t: 'error' }>['code']): void {
  const roomCode = session && session.t !== 'create' ? session.code : null;
  if (code === 'REPLACED') { session = null; view = null; ui.overlay(null); return ui.message('Gra otwarta w innej karcie'); }
  if (code === 'TOKEN_UNKNOWN' && roomCode) {
    safeStorage.remove(tokenKey(roomCode));
    return showBack({ t: 'join', code: roomCode });
  }
  if (code === 'ROOM_EXPIRED' || code === 'NO_ROOM' || code === 'ROOM_FULL') {
    if (roomCode) safeStorage.remove(tokenKey(roomCode));
    setUrlRoom(null);
    return showBack({ t: 'start' }, ERROR_TEXT[code]);
  }
  showBack(back, ERROR_TEXT[code]);
}

function onDir(dir: Dir): void {
  const game = view?.snap.game;
  if (!view || !game || (view.snap.phase !== 'countdown' && view.snap.phase !== 'playing')) return;
  if (!game.snakes.some(s => s.id === view!.snap.you && s.alive)) return;
  const turn = game.turn + 1;
  if (lastDir && lastDir.gameId === game.gameId && lastDir.turn === turn && lastDir.dir === dir) return;
  if (net.send({ t: 'dir', gameId: game.gameId, turn, dir })) lastDir = { gameId: game.gameId, turn, dir };
}

function loop(): void {
  if (view && ui.inGame) {
    const now = performance.now();
    const t = view.animate ? Math.min(1, (now - animStart) / UI.boardAnimMs) : 1;
    ui.frame(view, t, now);
  }
  requestAnimationFrame(loop);
}

function boot(): void {
  const raw = new URLSearchParams(location.search).get('room');
  const code = raw ? normalizeCode(raw) : null;
  if (raw && !code) setUrlRoom(null);
  if (code && safeStorage.get(tokenKey(code))) {
    session = { t: 'resume', code };
    showStatus();
  } else if (code) {
    showBack({ t: 'join', code });
  } else {
    showBack({ t: 'start' });
  }
  net.connect();
  requestAnimationFrame(loop);
}

boot();
