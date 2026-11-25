import type { Dir } from '@snake/shared';

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

function firstGrapheme(s: string): string {
  const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s.trim())[Symbol.iterator]().next();
  return seg.done ? '' : seg.value.segment;
}

/** Inicjał na głowie: pierwszy grafem pseudonimu; gdy dwa się powtarzają — numery 1..n wg kolejności dla wszystkich. */
export function headLabels(players: { id: string; nick: string }[]): Record<string, string> {
  const initials = players.map(p => firstGrapheme(p.nick).toLocaleUpperCase());
  const clash = new Set(initials).size !== initials.length;
  return Object.fromEntries(players.map((p, i) => [p.id, clash ? String(i + 1) : initials[i]!]));
}

/** Wybór pokazywany przy głowie: przeciwny do kierunku jazdy zostanie wykonany jako „prosto”. */
export function shownChoice(choice: Dir | null, currentDir: Dir): Dir {
  return choice === null || choice === OPPOSITE[currentDir] ? currentDir : choice;
}
