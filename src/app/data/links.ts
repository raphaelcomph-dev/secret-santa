import { inject, Injectable } from '@angular/core';
import { doc, getDoc, onSnapshot, serverTimestamp, Unsubscribe, updateDoc } from 'firebase/firestore';
import { PasswordHash } from '../domain/participant-password';
import { FIRESTORE } from './firebase';

export interface ParticipantLink {
    token: string;
    groupName: string;
    participantName: string;
    receiverName: string;
    wishId: string;
    receiverWishId: string;
    password: PasswordHash | null;
    viewed: boolean;
}

export const WISH_MAX_LENGTH = 1000;

@Injectable({ providedIn: 'root' })
export class Links {
    private readonly db = inject(FIRESTORE);

    async get(token: string): Promise<ParticipantLink | null> {
        const snapshot = await getDoc(doc(this.db, 'links', token));
        if (!snapshot.exists()) {
            return null;
        }
        const salt = snapshot.get('passwordSalt');
        const hash = snapshot.get('passwordHash');
        return {
            token,
            groupName: snapshot.get('groupName'),
            participantName: snapshot.get('participantName'),
            receiverName: snapshot.get('receiverName'),
            wishId: snapshot.get('wishId'),
            receiverWishId: snapshot.get('receiverWishId'),
            password: typeof salt === 'string' && typeof hash === 'string' ? { salt, hash } : null,
            viewed: snapshot.get('viewedAt') != null,
        };
    }

    // The rules let the result be marked as seen only once, so a link opened again after a reset keeps the first date.
    createPassword(link: ParticipantLink, password: PasswordHash): Promise<void> {
        return updateDoc(doc(this.db, 'links', link.token), {
            passwordSalt: password.salt,
            passwordHash: password.hash,
            passwordSetAt: serverTimestamp(),
            ...(link.viewed ? {} : { viewedAt: serverTimestamp() }),
        });
    }

    markViewed(link: ParticipantLink): Promise<void> {
        return updateDoc(doc(this.db, 'links', link.token), { viewedAt: serverTimestamp() });
    }

    async getWish(wishId: string): Promise<string> {
        const snapshot = await getDoc(doc(this.db, 'wishes', wishId));
        return String(snapshot.get('text') ?? '');
    }

    watchWish(wishId: string, next: (text: string) => void, error: (error: Error) => void): Unsubscribe {
        return onSnapshot(doc(this.db, 'wishes', wishId), (snapshot) => next(String(snapshot.get('text') ?? '')), error);
    }

    saveWish(wishId: string, text: string): Promise<void> {
        return updateDoc(doc(this.db, 'wishes', wishId), { text, updatedAt: serverTimestamp() });
    }
}
