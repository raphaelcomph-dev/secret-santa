import { inject, Injectable, signal } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { adminEmail, codeFromAdminEmail } from '../domain/group-code';
import { AUTH } from './firebase';

export type CreateAccountResult = 'created' | 'code-in-use';
export type EnterResult = 'entered' | 'wrong-credentials' | 'too-many-attempts';

// Kept only for this tab, so the admin can still send or save the access while organizing; closing the tab or leaving
// the group drops it. Firebase Auth itself keeps only a hash, so this is the one place the app can show it from.
const PASSWORD_KEY = 'secret-santa.admin-password';

@Injectable({ providedIn: 'root' })
export class AdminSession {
    private readonly auth = inject(AUTH);

    // Code of the group whose admin is signed in on this device; null when nobody is, undefined until Firebase knows.
    readonly code = signal<string | null | undefined>(undefined);

    constructor() {
        onAuthStateChanged(this.auth, (user) => this.code.set(codeFromAdminEmail(user?.email)));
    }

    async signedInCode(): Promise<string | null> {
        await this.auth.authStateReady();
        return codeFromAdminEmail(this.auth.currentUser?.email);
    }

    async createAccount(code: string, password: string): Promise<CreateAccountResult> {
        try {
            await createUserWithEmailAndPassword(this.auth, adminEmail(code), password);
            keepPassword(code, password);
            return 'created';
        } catch (error) {
            if (error instanceof FirebaseError && error.code === 'auth/email-already-in-use') {
                return 'code-in-use';
            }
            throw error;
        }
    }

    async enter(code: string, password: string): Promise<EnterResult> {
        try {
            await signInWithEmailAndPassword(this.auth, adminEmail(code), password);
            keepPassword(code, password);
            return 'entered';
        } catch (error) {
            if (error instanceof FirebaseError) {
                if (error.code === 'auth/too-many-requests') {
                    return 'too-many-attempts';
                }
                if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(error.code)) {
                    return 'wrong-credentials';
                }
            }
            throw error;
        }
    }

    passwordFor(code: string): string | null {
        try {
            const kept: unknown = JSON.parse(sessionStorage.getItem(PASSWORD_KEY) ?? 'null');
            const { code: keptCode, password } = (kept ?? {}) as { code?: unknown; password?: unknown };
            return keptCode === code && typeof password === 'string' ? password : null;
        } catch {
            return null;
        }
    }

    leave(): Promise<void> {
        try {
            sessionStorage.removeItem(PASSWORD_KEY);
        } catch {
            // Nothing kept, or storage blocked: nothing to remove.
        }
        return signOut(this.auth);
    }
}

function keepPassword(code: string, password: string): void {
    try {
        sessionStorage.setItem(PASSWORD_KEY, JSON.stringify({ code, password }));
    } catch {
        // Storage blocked: the access panel just leaves the password out.
    }
}
