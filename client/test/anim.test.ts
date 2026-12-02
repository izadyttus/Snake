import { expect, it } from 'vitest';
import type { Point } from '@snake/shared';
import { easeOut, segmentPositions } from '../src/render/anim';
import { Particles } from '../src/render/particles';

const p = (x: number, y: number): Point => ({ x, y });

it('moves each segment one cell', () => expect(segmentPositions([p(3,3),p(2,3),p(1,3)], [p(4,3),p(3,3),p(2,3)], 0.5)).toEqual([{x:3.5,y:3},{x:2.5,y:3},{x:1.5,y:3}]));
it('growing: tail stays', () => expect(segmentPositions([p(3,3),p(2,3)], [p(4,3),p(3,3),p(2,3)], 0.5).at(-1)).toEqual({ x: 2, y: 3 }));
it('t=1 equals next', () => expect(segmentPositions([p(3,3)], [p(3,2)], 1)).toEqual([{ x: 3, y: 2 }]));
it('no previous body: drawn at next', () => expect(segmentPositions([], [p(1,1)], 0)).toEqual([{ x: 1, y: 1 }]));
it('particles are capped', () => { const ps = new Particles(); for (let i = 0; i < 100; i++) ps.burst(p(1,1), '#0ff', 20); expect(ps.count()).toBeLessThanOrEqual(300); });
it('particles expire', () => { const ps = new Particles(); ps.burst(p(1,1), '#0ff', 5); ps.update(50); expect(ps.count()).toBe(5); for (let i = 0; i < 100; i++) ps.update(50); expect(ps.count()).toBe(0); });

it('easeOut: ends fixed, ahead of linear in the middle', () => {
  expect(easeOut(0)).toBe(0);
  expect(easeOut(1)).toBe(1);
  expect(easeOut(0.5)).toBeGreaterThan(0.5);
  expect(easeOut(2)).toBe(1);
});
