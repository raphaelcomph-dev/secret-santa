import { ParticipantRule } from './draw';
import { describeRule, isNameTaken, linkableTo, Participant, sameWhatsApp, withoutParticipant, withSameWhatsAppAs } from './participants';

const person = (id: string, rule: ParticipantRule = { kind: 'all' }): Participant => ({
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    rule,
    wishId: `wish-${id}`,
});

const linked = (id: string, ownerId: string): Participant => ({ ...person(id), sameWhatsAppAs: ownerId });

describe('withoutParticipant', () => {
    it('removes the participant and every mention of them in the others rules', () => {
        const people = [
            person('ana'),
            person('bia', { kind: 'except', ids: ['ana', 'caio'] }),
            person('caio', { kind: 'only', ids: ['ana'] }),
        ];
        expect(withoutParticipant(people, 'ana')).toEqual([
            person('bia', { kind: 'except', ids: ['caio'] }),
            person('caio', { kind: 'only', ids: [] }),
        ]);
    });

    it('keeps the dependents on the same WhatsApp, through whoever the removed one was linked to', () => {
        const chained = [person('mae'), linked('filha', 'mae'), linked('neta', 'filha')];
        expect(withoutParticipant(chained, 'filha').find((p) => p.id === 'neta')?.sameWhatsAppAs).toBe('mae');
        expect(withoutParticipant(chained, 'mae').find((p) => p.id === 'filha')).toEqual(person('filha'));
    });
});

describe('describeRule', () => {
    const people = [person('ana'), person('bia'), person('caio')];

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
    const people = [person('ana'), person('bia')];

    it('ignores case and surrounding spaces', () => {
        expect(isNameTaken(people, '  ANA ')).toBe(true);
        expect(isNameTaken(people, 'Caio')).toBe(false);
    });

    it('does not count the participant being renamed', () => {
        expect(isNameTaken(people, 'Ana', 'ana')).toBe(false);
    });
});

describe('sameWhatsApp', () => {
    it('joins everyone linked to the same person, through several links, in list order', () => {
        const people = [person('mae'), person('tio'), linked('filho', 'mae'), linked('neto', 'filho')];
        expect(sameWhatsApp(people, people[3]).map((p) => p.id)).toEqual(['mae', 'filho', 'neto']);
        expect(sameWhatsApp(people, people[1]).map((p) => p.id)).toEqual(['tio']);
    });

    it('does not loop on a circular link', () => {
        const people = [linked('ana', 'bia'), linked('bia', 'ana'), person('caio')];
        expect(sameWhatsApp(people, people[2]).map((p) => p.id)).toEqual(['caio']);
    });
});

describe('linkableTo', () => {
    it('offers everyone except the person and whoever already receives through them', () => {
        const people = [person('mae'), linked('filho', 'mae'), linked('neto', 'filho'), person('tio')];
        expect(linkableTo(people, people[0]).map((p) => p.id)).toEqual(['tio']);
        expect(linkableTo(people, people[1]).map((p) => p.id)).toEqual(['mae', 'tio']);
    });
});

describe('withSameWhatsAppAs', () => {
    it('links to the other participant', () => {
        expect(withSameWhatsAppAs(person('filho'), 'mae').sameWhatsAppAs).toBe('mae');
    });

    it('unlinks without leaving an undefined field, which Firestore rejects', () => {
        expect('sameWhatsAppAs' in withSameWhatsAppAs(linked('filho', 'mae'), undefined)).toBe(false);
    });
});
