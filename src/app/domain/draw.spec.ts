import { allowedReceivers, analyzeDraw, draw, MIN_PARTICIPANTS, type DrawParticipant } from './draw';

const all = (id: string): DrawParticipant => ({ id, rule: { kind: 'all' } });
const except = (id: string, ...ids: string[]): DrawParticipant => ({ id, rule: { kind: 'except', ids } });
const only = (id: string, ...ids: string[]): DrawParticipant => ({ id, rule: { kind: 'only', ids } });

// Deterministic PRNG (mulberry32), so a failing run can be reproduced.
function seeded(seed: number): () => number {
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function expectValidResult(participants: DrawParticipant[], result: Map<string, string>): void {
    const allowed = allowedReceivers(participants);
    expect(result.size).toBe(participants.length);
    expect(new Set(result.values()).size).toBe(participants.length);
    for (const [giver, receiver] of result) {
        expect(receiver).not.toBe(giver);
        expect(allowed.get(giver)).toContain(receiver);
    }
    expectSingleCircle(result);
}

// Following who each one drew from anyone must pass through everybody before coming back.
function expectSingleCircle(result: Map<string, string>): void {
    const start = [...result.keys()][0];
    const visited = new Set<string>();
    let current = start;
    do {
        visited.add(current);
        current = result.get(current) as string;
    } while (current !== start && visited.size <= result.size);
    expect(visited.size).toBe(result.size);
}

describe('allowedReceivers', () => {
    it('lets everyone draw anyone but themselves by default', () => {
        const allowed = allowedReceivers([all('ana'), all('bia'), all('caio')]);
        expect(allowed.get('ana')).toEqual(['bia', 'caio']);
        expect(allowed.get('caio')).toEqual(['ana', 'bia']);
    });

    it('removes the excluded people', () => {
        const allowed = allowedReceivers([except('ana', 'bia'), all('bia'), all('caio'), all('davi')]);
        expect(allowed.get('ana')).toEqual(['caio', 'davi']);
    });

    it('keeps only the chosen people', () => {
        const allowed = allowedReceivers([only('ana', 'caio', 'davi'), all('bia'), all('caio'), all('davi')]);
        expect(allowed.get('ana')).toEqual(['caio', 'davi']);
    });

    it('never allows drawing oneself, even when listed', () => {
        const allowed = allowedReceivers([only('ana', 'ana', 'bia'), all('bia'), all('caio')]);
        expect(allowed.get('ana')).toEqual(['bia']);
    });

    it('ignores people who are no longer in the group', () => {
        const allowed = allowedReceivers([only('ana', 'bia', 'gone'), except('bia', 'gone'), all('caio')]);
        expect(allowed.get('ana')).toEqual(['bia']);
        expect(allowed.get('bia')).toEqual(['ana', 'caio']);
    });
});

describe('analyzeDraw', () => {
    it(`needs at least ${MIN_PARTICIPANTS} people`, () => {
        expect(analyzeDraw([all('ana'), all('bia')])).toEqual({ status: 'too-few' });
    });

    it('is possible and free of forced results without restrictions', () => {
        expect(analyzeDraw([all('ana'), all('bia'), all('caio'), all('davi')])).toEqual({ status: 'ok', forced: [] });
    });

    it('is impossible when someone has nobody left to draw', () => {
        const analysis = analyzeDraw([except('ana', 'bia', 'caio'), all('bia'), all('caio')]);
        expect(analysis).toEqual({ status: 'impossible', withoutOptions: ['ana'], nobodyCanDraw: [] });
    });

    it('is impossible when two people can only draw the same person', () => {
        const analysis = analyzeDraw([only('ana', 'caio'), only('bia', 'caio'), all('caio'), all('davi')]);
        expect(analysis).toEqual({ status: 'impossible', withoutOptions: [], nobodyCanDraw: [] });
    });

    it('is impossible when nobody can draw someone', () => {
        const analysis = analyzeDraw([except('ana', 'caio'), except('bia', 'caio'), all('caio')]);
        expect(analysis).toEqual({ status: 'impossible', withoutOptions: [], nobodyCanDraw: ['caio'] });
    });

    it('is impossible when the rules only allow separate circles', () => {
        const analysis = analyzeDraw([only('ana', 'bia'), only('bia', 'ana'), only('caio', 'davi'), only('davi', 'caio')]);
        expect(analysis).toEqual({ status: 'impossible', withoutOptions: [], nobodyCanDraw: [] });
    });

    it('flags a result forced by an "only" with a single person', () => {
        const analysis = analyzeDraw([only('ana', 'bia'), all('bia'), all('caio'), all('davi')]);
        expect(analysis).toEqual({ status: 'ok', forced: [{ giverId: 'ana', receiverId: 'bia' }] });
    });

    it('flags results forced indirectly by the other rules', () => {
        // With three people, ana → bia leaves only bia → caio → ana.
        const analysis = analyzeDraw([except('ana', 'caio'), all('bia'), all('caio')]);
        expect(analysis).toEqual({
            status: 'ok',
            forced: [
                { giverId: 'ana', receiverId: 'bia' },
                { giverId: 'bia', receiverId: 'caio' },
                { giverId: 'caio', receiverId: 'ana' },
            ],
        });
    });

    it('answers quickly when families never draw each other back', () => {
        // Two families of 12 that only draw inside their own family, except one person who may draw into the other.
        const family = (prefix: string) => Array.from({ length: 12 }, (_, i) => `${prefix}${i}`);
        const [a, b] = [family('a'), family('b')];
        const participants = [...a.map((id, i) => only(id, ...a, ...(i === 0 ? [b[0]] : []))), ...b.map((id) => only(id, ...b))];
        const started = performance.now();
        expect(analyzeDraw(participants)).toEqual({ status: 'impossible', withoutOptions: [], nobodyCanDraw: [] });
        expect(performance.now() - started).toBeLessThan(500);
    });

    it('flags results forced by the single circle', () => {
        // bia → ana would close a circle of two, so bia must draw caio, and then caio → davi → ana.
        const analysis = analyzeDraw([only('ana', 'bia'), only('bia', 'caio', 'ana'), all('caio'), all('davi')]);
        expect(analysis).toEqual({
            status: 'ok',
            forced: [
                { giverId: 'ana', receiverId: 'bia' },
                { giverId: 'bia', receiverId: 'caio' },
                { giverId: 'caio', receiverId: 'davi' },
                { giverId: 'davi', receiverId: 'ana' },
            ],
        });
    });

    it('does not flag someone with few options as forced', () => {
        const analysis = analyzeDraw([all('ana'), all('bia'), all('caio'), all('davi'), except('eva', 'ana', 'bia')]);
        expect(analysis).toEqual({ status: 'ok', forced: [] });
    });
});

describe('draw', () => {
    it('gives everyone exactly one other person in a single circle, respecting the rules', () => {
        const participants = [except('ana', 'bia'), except('bia', 'ana'), only('caio', 'ana', 'davi'), all('davi'), all('eva')];
        for (let seed = 1; seed <= 200; seed++) {
            expectValidResult(participants, draw(participants, seeded(seed)));
        }
    });

    it('never splits the group into smaller circles', () => {
        const participants = ['ana', 'bia', 'caio', 'davi', 'eva', 'fabio', 'gil', 'hugo', 'iris', 'joao'].map(all);
        for (let seed = 1; seed <= 200; seed++) {
            expectValidResult(participants, draw(participants, seeded(seed)));
        }
    });

    it('stays fast for a big family with restrictions', () => {
        const ids = Array.from({ length: 30 }, (_, i) => `p${i}`);
        const participants = ids.map((id, i) => (i % 3 === 0 ? except(id, ids[(i + 1) % 30], ids[(i + 2) % 30]) : all(id)));
        const started = performance.now();
        expect(analyzeDraw(participants).status).toBe('ok');
        expectValidResult(participants, draw(participants, seeded(1)));
        expect(performance.now() - started).toBeLessThan(2000);
    });

    it('can produce every valid result', () => {
        // Four people in a single circle: (4 − 1)! = 6 circles.
        const participants = [all('ana'), all('bia'), all('caio'), all('davi')];
        const seen = new Set<string>();
        for (let seed = 1; seed <= 500; seed++) {
            const result = draw(participants, seeded(seed));
            seen.add(participants.map((p) => result.get(p.id)).join(','));
        }
        expect(seen.size).toBe(6);
    });

    it('follows forced results', () => {
        const participants = [except('ana', 'caio'), all('bia'), all('caio')];
        const result = draw(participants, seeded(7));
        expect(Object.fromEntries(result)).toEqual({ ana: 'bia', bia: 'caio', caio: 'ana' });
    });

    it('refuses an impossible draw', () => {
        expect(() => draw([only('ana', 'caio'), only('bia', 'caio'), all('caio'), all('davi')])).toThrow();
    });

    it('refuses a group that is too small', () => {
        expect(() => draw([all('ana'), all('bia')])).toThrow();
    });
});
