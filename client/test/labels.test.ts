import { expect, it } from 'vitest';
import { headLabels, shownChoice } from '../src/labels';

it('headLabels: emoji grapheme; duplicates → numbers', () => {
  expect(headLabels([{ id: 'a', nick: '👨‍👩‍👧 Ola' }, { id: 'b', nick: 'Kuba' }])).toEqual({ a: '👨‍👩‍👧', b: 'K' });
  expect(headLabels([{ id: 'a', nick: 'Ola' }, { id: 'b', nick: 'Olek' }, { id: 'c', nick: 'Kuba' }])).toEqual({ a: '1', b: '2', c: '3' });
});
it('shownChoice: opposite shows straight', () => { expect(shownChoice('left', 'right')).toBe('right'); expect(shownChoice('up', 'right')).toBe('up'); expect(shownChoice(null, 'down')).toBe('down'); });
