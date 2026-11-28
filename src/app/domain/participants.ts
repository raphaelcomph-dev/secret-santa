import { ParticipantRule } from './draw';

export interface Participant {
    id: string;
    name: string;
    // Area code and number; absent when the admin will pick the contact in WhatsApp or copy the link.
    phone?: string;
    // Receives the link on another participant's WhatsApp (the child on the mother's), even when that one has no number
    // yet: copying or sending a link then carries every link of that WhatsApp together.
    sameWhatsAppAs?: string;
    rule: ParticipantRule;
    wishId: string;
}

// Whoever was linked to the removed participant keeps reaching the same WhatsApp: through the removed one's number, or
// through whoever they were linked to.
export function withoutParticipant(participants: readonly Participant[], removedId: string): Participant[] {
    const removed = participants.find((participant) => participant.id === removedId);
    return participants
        .filter((participant) => participant.id !== removedId)
        .map((participant) => {
            const kept =
                participant.sameWhatsAppAs !== removedId
                    ? participant
                    : removed?.phone
                      ? withPhone(participant, removed.phone)
                      : withSameWhatsAppAs(participant, removed?.sameWhatsAppAs);
            return kept.rule.kind === 'all'
                ? kept
                : { ...kept, rule: { ...kept.rule, ids: kept.rule.ids.filter((id) => id !== removedId) } };
        });
}

export function describeRule(rule: ParticipantRule, participants: readonly Participant[]): string {
    if (rule.kind === 'all' || (rule.kind === 'except' && rule.ids.length === 0)) {
        return 'Pode tirar todos';
    }
    const names = participants.filter((participant) => rule.ids.includes(participant.id)).map((participant) => participant.name);
    const list = names.length === 0 ? 'ninguém' : names.join(', ');
    return rule.kind === 'except' ? `Todos, menos ${list}` : `Somente ${list}`;
}

export function isNameTaken(participants: readonly Participant[], name: string, exceptId?: string): boolean {
    const wanted = name.trim().toLocaleLowerCase();
    return participants.some((participant) => participant.id !== exceptId && participant.name.trim().toLocaleLowerCase() === wanted);
}

// Firestore rejects undefined fields, so a participant without a phone or a link has no such key at all. An own number
// replaces the link, and a link replaces the own number.
export function withPhone(participant: Participant, phone: string | undefined): Participant {
    const changed: Participant = { ...participant, phone };
    delete changed.sameWhatsAppAs;
    if (!phone) {
        delete changed.phone;
    }
    return changed;
}

export function withSameWhatsAppAs(participant: Participant, ownerId: string | undefined): Participant {
    const changed: Participant = { ...participant, sameWhatsAppAs: ownerId };
    delete changed.phone;
    if (!ownerId) {
        delete changed.sameWhatsAppAs;
    }
    return changed;
}

// The participants met following the links from this one, itself first and the WhatsApp owner last; a circular link
// stops where it repeats.
function linkChain(participants: readonly Participant[], participant: Participant): Participant[] {
    const byId = new Map(participants.map((other) => [other.id, other]));
    const chain = [participant];
    let next = participant.sameWhatsAppAs ? byId.get(participant.sameWhatsAppAs) : undefined;
    while (next && !chain.includes(next)) {
        chain.push(next);
        next = next.sameWhatsAppAs ? byId.get(next.sameWhatsAppAs) : undefined;
    }
    return chain;
}

function whatsAppOwner(participants: readonly Participant[], participant: Participant): Participant {
    return linkChain(participants, participant).at(-1) ?? participant;
}

export function whatsAppOf(participants: readonly Participant[], participant: Participant): string | undefined {
    return whatsAppOwner(participants, participant).phone;
}

function whatsAppKey(participants: readonly Participant[], participant: Participant): string {
    const owner = whatsAppOwner(participants, participant);
    return owner.phone ? `phone:${owner.phone}` : `owner:${owner.id}`;
}

// Everyone whose link goes to the same WhatsApp, in list order: linked to the same person, or with the same number.
export function sameWhatsApp(participants: readonly Participant[], participant: Participant): Participant[] {
    const key = whatsAppKey(participants, participant);
    return participants.filter((other) => whatsAppKey(participants, other) === key);
}

// Linking to someone who already receives through this participant would close a loop.
export function linkableTo(participants: readonly Participant[], participant: Participant): Participant[] {
    return participants.filter((other) => !linkChain(participants, other).some((linked) => linked.id === participant.id));
}
