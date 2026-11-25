import { describe, it, expect } from 'vitest';
import { step, opposite, key, freeCells } from '../src/grid';
import { DEFAULT_CONFIG } from '../src/config';
import { p, makeState, testConfig } from './helpers';

describe('grid', () => {
  it('step/opposite', () => { expect(step(p(3,3),'up')).toEqual(p(3,2)); expect(opposite('left')).toBe('right'); });
  it('freeCells excludes snakes and apples', () => {
    const s = makeState({ snakes: [{ id: 'a', body: [[3,3],[2,3],[1,3]], dir: 'right' }], apples: [[5,5]] });
    const free = freeCells(s, testConfig).map(key);
    expect(free).toHaveLength(15*15 - 4);
    expect(free).not.toContain('3,3'); expect(free).not.toContain('5,5');
  });
  it('DEFAULT_CONFIG matches spec', () => {
    expect(DEFAULT_CONFIG).toMatchObject({ width: 15, height: 15, maxTurns: 100, turnMs: 10_000, apples: 2, minLength: 3, penaltyPercent: 10, respawnDelayTurns: 2, respawnClear: 3 });
  });
});
