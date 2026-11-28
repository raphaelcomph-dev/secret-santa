import { inject, Injectable } from '@angular/core';
import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, Unsubscribe, updateDoc, where, writeBatch } from 'firebase/firestore';
import { Participant } from '../domain/participants';
import { randomId } from '../domain/random-id';
import { FIRESTORE } from './firebase';

export interface Group {
    name: string;
    participants: Participant[];
    status: 'draft' | 'drawn';
    // participant id → link token; empty while the group is a draft.
    links: Record<string, string>;
}

export interface LinkState {
    hasPassword: boolean;
    viewed: boolean;
}

const NO_PASSWORD = { passwordSalt: null, passwordHash: null, passwordSetAt: null };

@Injectable({ providedIn: 'root' })
export class Groups {
    private readonly db = inject(FIRESTORE);

    create(code: string, name: string): Promise<void> {
        return setDoc(doc(this.db, 'groups', code), { name, participants: [], status: 'draft', links: {}, createdAt: serverTimestamp() });
    }

    watch(code: string, next: (group: Group | null) => void, error: (error: Error) => void): Unsubscribe {
        return onSnapshot(doc(this.db, 'groups', code), (snapshot) => next(snapshot.exists() ? (snapshot.data() as Group) : null), error);
    }

    watchLinks(code: string, next: (links: Map<string, LinkState>) => void, error: (error: Error) => void): Unsubscribe {
        return onSnapshot(
            query(collection(this.db, 'links'), where('groupCode', '==', code)),
            (snapshot) =>
                next(
                    new Map(
                        snapshot.docs.map((link) => [
                            link.id,
                            { hasPassword: link.get('passwordHash') != null, viewed: link.get('viewedAt') != null },
                        ]),
                    ),
                ),
            error,
        );
    }

    // wish id → whether the person already said what they would like.
    watchWishes(code: string, next: (wishes: Map<string, boolean>) => void, error: (error: Error) => void): Unsubscribe {
        return onSnapshot(
            query(collection(this.db, 'wishes'), where('groupCode', '==', code)),
            (snapshot) => next(new Map(snapshot.docs.map((wish) => [wish.id, String(wish.get('text') ?? '').trim() !== '']))),
            error,
        );
    }

    // The wish lives from the moment the person joins, so a new draw keeps what they already wrote.
    addParticipant(code: string, participants: Participant[], added: Participant): Promise<void> {
        const batch = writeBatch(this.db);
        batch.update(doc(this.db, 'groups', code), { participants });
        batch.set(doc(this.db, 'wishes', added.wishId), { groupCode: code, text: '', updatedAt: null });
        return batch.commit();
    }

    updateParticipants(code: string, participants: Participant[]): Promise<void> {
        return updateDoc(doc(this.db, 'groups', code), { participants });
    }

    removeParticipant(code: string, participants: Participant[], removed: Participant): Promise<void> {
        const batch = writeBatch(this.db);
        batch.update(doc(this.db, 'groups', code), { participants });
        batch.delete(doc(this.db, 'wishes', removed.wishId));
        return batch.commit();
    }

    draw(code: string, group: Group, result: ReadonlyMap<string, string>): Promise<void> {
        const byId = new Map(group.participants.map((participant) => [participant.id, participant]));
        const links: Record<string, string> = {};
        const batch = writeBatch(this.db);
        for (const participant of group.participants) {
            const receiver = byId.get(result.get(participant.id) ?? '');
            if (!receiver) {
                throw new Error(`The draw has no receiver for ${participant.id}.`);
            }
            const token = randomId();
            links[participant.id] = token;
            batch.set(doc(this.db, 'links', token), {
                groupCode: code,
                groupName: group.name,
                participantName: participant.name,
                receiverName: receiver.name,
                wishId: participant.wishId,
                receiverWishId: receiver.wishId,
                ...NO_PASSWORD,
                viewedAt: null,
            });
        }
        batch.update(doc(this.db, 'groups', code), { status: 'drawn', links, drawnAt: serverTimestamp() });
        return batch.commit();
    }

    undoDraw(code: string, group: Group): Promise<void> {
        const batch = writeBatch(this.db);
        for (const token of Object.values(group.links)) {
            batch.delete(doc(this.db, 'links', token));
        }
        batch.update(doc(this.db, 'groups', code), { status: 'draft', links: {}, drawnAt: null });
        return batch.commit();
    }

    askForNewPassword(token: string): Promise<void> {
        return updateDoc(doc(this.db, 'links', token), NO_PASSWORD);
    }
}

export function participantLinkUrl(token: string): string {
    return `${location.origin}/amigo/${token}`;
}
