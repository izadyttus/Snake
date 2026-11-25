import { describe, it, expect } from 'vitest';
import { parseClientMsg } from '../src/protocol';

describe('parseClientMsg', () => {
  it('rejects garbage', () => ['', '{', 'null', '[]', '{"t":"nope"}', '{"t":"dir","gameId":"g","turn":1,"dir":"foo"}',
    '{"t":"dir","gameId":"g","turn":"1","dir":"up"}', '{"t":"start","x":1}'].forEach(s => expect(parseClientMsg(s)).toBeNull()));
  it('accepts dir', () => expect(parseClientMsg('{"t":"dir","gameId":"g","turn":3,"dir":"up"}')).toEqual({ t: 'dir', gameId: 'g', turn: 3, dir: 'up' }));
  it('accepts simple messages', () => {
    expect(parseClientMsg('{"t":"ping"}')).toEqual({ t: 'ping' });
    expect(parseClientMsg('{"t":"join","code":"ABCD","nick":"Ola"}')).toEqual({ t: 'join', code: 'ABCD', nick: 'Ola' });
  });
  it('enforces length limits', () => {
    expect(parseClientMsg(JSON.stringify({ t: 'create', nick: 'a'.repeat(65) }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ t: 'resume', code: 'ABCDEFGHI', token: 'x' }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ t: 'resume', code: 'ABCD', token: 'x'.repeat(65) }))).toBeNull();
  });
});
