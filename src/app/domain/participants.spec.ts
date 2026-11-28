import { describeRule, isNameTaken, Participant, withoutParticipant, withPhone } from './participants';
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

describe('withPhone', () => {
    it('sets a new phone', () => {
        expect(withPhone(person('ana', '1'), '81999990001').phone).toBe('81999990001');
    });

    it('drops the key when the phone is removed, since Firestore rejects undefined fields', () => {
        expect('phone' in withPhone(person('ana', '1'), undefined)).toBe(false);
    });
});
