import { describeRule, groupByPhone, isNameTaken, Participant, withoutParticipant } from './participants';
import { ParticipantRule } from './draw';

const person = (id: string, phone: string | null, rule: ParticipantRule = { kind: 'all' }): Participant => ({
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    ...(phone ? { phone } : {}),
    rule,
    wishId: `wish-${id}`,
});

describe('withoutParticipant', () => {
    it('removes the participant and every mention of them in the others rules', () => {
        const people = [
            person('ana', '1'),
            person('bia', '2', { kind: 'except', ids: ['ana', 'caio'] }),
            person('caio', '3', { kind: 'only', ids: ['ana'] }),
        ];
        expect(withoutParticipant(people, 'ana')).toEqual([
            person('bia', '2', { kind: 'except', ids: ['caio'] }),
            person('caio', '3', { kind: 'only', ids: [] }),
        ]);
    });
});

describe('describeRule', () => {
    const people = [person('ana', '1'), person('bia', '2'), person('caio', '3')];

    it.each<[ParticipantRule, string]>([
        [{ kind: 'all' }, 'Pode tirar todos'],
        [{ kind: 'except', ids: ['bia', 'caio'] }, 'Todos, menos Bia, Caio'],
        [{ kind: 'only', ids: ['ana'] }, 'Somente Ana'],
        [{ kind: 'only', ids: [] }, 'Somente ninguém'],
        [{ kind: 'except', ids: [] }, 'Pode tirar todos'],
    ])('%o → %s', (rule, text) => {
        expect(describeRule(rule, people)).toBe(text);
    });
});

describe('groupByPhone', () => {
    it('joins participants who share a phone, in the order they were added', () => {
        const groups = groupByPhone([person('ana', '1'), person('vo', '2'), person('bia', '2')]);
        expect(groups.map((group) => [group.phone, group.participants.map((p) => p.id)])).toEqual([
            ['1', ['ana']],
            ['2', ['vo', 'bia']],
        ]);
    });

    it('gives each participant without a phone a message of their own', () => {
        const groups = groupByPhone([person('ana', null), person('bia', null), person('caio', '1')]);
        expect(groups.map((group) => [group.phone, group.participants.map((p) => p.id)])).toEqual([
            [null, ['ana']],
            [null, ['bia']],
            ['1', ['caio']],
        ]);
    });
});

describe('isNameTaken', () => {
    const people = [person('ana', '1'), person('bia', '2')];

    it('ignores case and surrounding spaces', () => {
        expect(isNameTaken(people, '  ANA ')).toBe(true);
        expect(isNameTaken(people, 'Caio')).toBe(false);
    });

    it('does not count the participant being renamed', () => {
        expect(isNameTaken(people, 'Ana', 'ana')).toBe(false);
    });
});
