import {
    describeRule,
    isNameTaken,
    linkableTo,
    Participant,
    sameWhatsApp,
    whatsAppOf,
    withoutParticipant,
    withPhone,
    withSameWhatsAppAs,
} from './participants';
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

const linked = (id: string, ownerId: string): Participant => ({ ...person(id, null), sameWhatsAppAs: ownerId });

describe('whatsAppOf', () => {
    it('is the participant own number', () => {
        expect(whatsAppOf([person('ana', '1')], person('ana', '1'))).toBe('1');
    });

    it('follows the link to whoever receives on their behalf, even through several links', () => {
        const people = [person('mae', '9'), linked('filha', 'mae'), linked('neta', 'filha')];
        expect(whatsAppOf(people, people[2])).toBe('9');
    });

    it('is undefined when the person they are linked to has no number either', () => {
        const people = [person('mae', null), linked('filho', 'mae')];
        expect(whatsAppOf(people, people[1])).toBeUndefined();
    });

    it('does not loop on a circular link', () => {
        const people = [linked('ana', 'bia'), linked('bia', 'ana')];
        expect(whatsAppOf(people, people[0])).toBeUndefined();
    });
});

describe('sameWhatsApp', () => {
    it('joins everyone linked to the same person, with or without a number', () => {
        const people = [person('mae', null), person('tio', null), linked('filho', 'mae'), linked('filha', 'mae')];
        expect(sameWhatsApp(people, people[2]).map((p) => p.id)).toEqual(['mae', 'filho', 'filha']);
        expect(sameWhatsApp(people, people[1]).map((p) => p.id)).toEqual(['tio']);
    });

    it('also joins people who typed the same number', () => {
        const people = [person('ana', '1'), person('bia', '1'), linked('caio', 'bia'), person('davi', '2')];
        expect(sameWhatsApp(people, people[0]).map((p) => p.id)).toEqual(['ana', 'bia', 'caio']);
    });
});

describe('linkableTo', () => {
    it('offers everyone except the person and whoever already receives through them', () => {
        const people = [person('mae', null), linked('filho', 'mae'), linked('neto', 'filho'), person('tio', '1')];
        expect(linkableTo(people, people[0]).map((p) => p.id)).toEqual(['tio']);
        expect(linkableTo(people, people[1]).map((p) => p.id)).toEqual(['mae', 'tio']);
    });
});

describe('withSameWhatsAppAs', () => {
    it('links to the other participant and drops the own number', () => {
        const changed = withSameWhatsAppAs(person('filho', '1'), 'mae');
        expect(changed.sameWhatsAppAs).toBe('mae');
        expect('phone' in changed).toBe(false);
    });

    it('unlinks without leaving an undefined field', () => {
        expect('sameWhatsAppAs' in withSameWhatsAppAs(linked('filho', 'mae'), undefined)).toBe(false);
    });
});

describe('withPhone and links', () => {
    it('typing an own number undoes the link', () => {
        expect('sameWhatsAppAs' in withPhone(linked('filho', 'mae'), '81999990001')).toBe(false);
    });
});

describe('withoutParticipant and links', () => {
    it('keeps the dependents reaching the same WhatsApp', () => {
        const people = [person('vo', null), person('mae', '9'), linked('filho', 'mae'), linked('neto', 'vo')];
        const withoutMae = withoutParticipant(people, 'mae');
        expect(withoutMae.find((p) => p.id === 'filho')).toEqual(person('filho', '9'));
        const chained = [person('mae', '9'), linked('filha', 'mae'), linked('neta', 'filha')];
        expect(withoutParticipant(chained, 'filha').find((p) => p.id === 'neta')?.sameWhatsAppAs).toBe('mae');
        expect(withoutParticipant(people, 'vo').find((p) => p.id === 'neto')).toEqual(person('neto', null));
    });
});
