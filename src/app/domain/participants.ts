import { ParticipantRule } from './draw';

export interface Participant {
    id: string;
    name: string;
    // Area code and number; absent when the admin will pick the contact in WhatsApp or copy the link.
    phone?: string;
    rule: ParticipantRule;
    wishId: string;
}

export function withoutParticipant(participants: readonly Participant[], removedId: string): Participant[] {
    return participants
        .filter((participant) => participant.id !== removedId)
        .map((participant) =>
            participant.rule.kind === 'all'
                ? participant
                : { ...participant, rule: { ...participant.rule, ids: participant.rule.ids.filter((id) => id !== removedId) } },
        );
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

// Firestore rejects undefined fields, so a participant without a phone has no phone key at all.
export function withPhone(participant: Participant, phone: string | undefined): Participant {
    const changed: Participant = { ...participant, phone };
    if (!phone) {
        delete changed.phone;
    }
    return changed;
}
