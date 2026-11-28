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

export interface PhoneGroup {
    phone: string | null;
    participants: Participant[];
}

// One WhatsApp message per phone: the daughter who keeps her mother's link gets both links together. Without a phone
// there is nothing to group by, so each participant gets their own message.
export function groupByPhone(participants: readonly Participant[]): PhoneGroup[] {
    const groups = new Map<string, PhoneGroup>();
    for (const participant of participants) {
        const key = participant.phone ? `phone:${participant.phone}` : `participant:${participant.id}`;
        const group = groups.get(key) ?? { phone: participant.phone ?? null, participants: [] };
        group.participants.push(participant);
        groups.set(key, group);
    }
    return [...groups.values()];
}

export function isNameTaken(participants: readonly Participant[], name: string, exceptId?: string): boolean {
    const wanted = name.trim().toLocaleLowerCase();
    return participants.some((participant) => participant.id !== exceptId && participant.name.trim().toLocaleLowerCase() === wanted);
}
