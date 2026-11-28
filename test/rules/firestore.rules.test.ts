import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const DOMAIN = 'secret-santa.invalid';

let env: RulesTestEnvironment;

beforeAll(async () => {
    env = await initializeTestEnvironment({
        projectId: 'demo-secret-santa',
        firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8') },
    });
});

afterAll(() => env.cleanup());

const unsetPassword = { passwordSalt: null, passwordHash: null, passwordSetAt: null };

const link = (groupCode: string, overrides: Record<string, unknown> = {}) => ({
    groupCode,
    groupName: 'Natal',
    participantName: 'Ana',
    receiverName: 'Bia',
    wishId: 'wish-ana',
    receiverWishId: 'wish-bia',
    ...unsetPassword,
    viewedAt: null,
    ...overrides,
});

const wish = (groupCode: string) => ({ groupCode, text: '', updatedAt: null });

beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'groups/natal'), { name: 'Natal', participants: [] });
        await setDoc(doc(db, 'links/token-ana'), link('natal'));
        await setDoc(
            doc(db, 'links/token-caio'),
            link('natal', { participantName: 'Caio', passwordSalt: 'salt', passwordHash: 'hash', passwordSetAt: new Date() }),
        );
        await setDoc(doc(db, 'links/token-reset'), link('natal', { participantName: 'Davi', viewedAt: new Date() }));
        await setDoc(doc(db, 'wishes/wish-ana'), wish('natal'));
        await setDoc(doc(db, 'groups/outro'), { name: 'Outro', participants: [] });
        await setDoc(doc(db, 'links/token-outro'), link('outro'));
    });
});

const adminOf = (code: string) => env.authenticatedContext(`uid-${code}`, { email: `${code}@${DOMAIN}` }).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();

describe('groups', () => {
    it('can be created by the admin account of its code', async () => {
        await assertSucceeds(setDoc(doc(adminOf('ceia'), 'groups/ceia'), { name: 'Ceia', participants: [] }));
    });

    it('cannot be created under another code', async () => {
        await assertFails(setDoc(doc(adminOf('ceia'), 'groups/outra-ceia'), { name: 'Ceia', participants: [] }));
    });

    it('cannot be created by an account with the same code in another domain', async () => {
        const impostor = env.authenticatedContext('uid-x', { email: 'ceia@example.com' }).firestore();
        await assertFails(setDoc(doc(impostor, 'groups/ceia'), { name: 'Ceia', participants: [] }));
    });

    it('cannot be created anonymously', async () => {
        await assertFails(setDoc(doc(anonymous(), 'groups/ceia'), { name: 'Ceia', participants: [] }));
    });

    it('is read and updated by its admin only', async () => {
        await assertSucceeds(getDoc(doc(adminOf('natal'), 'groups/natal')));
        await assertSucceeds(updateDoc(doc(adminOf('natal'), 'groups/natal'), { name: 'Natal 2026' }));
        await assertFails(getDoc(doc(adminOf('outro'), 'groups/natal')));
        await assertFails(updateDoc(doc(adminOf('outro'), 'groups/natal'), { name: 'Hacked' }));
        await assertFails(getDoc(doc(anonymous(), 'groups/natal')));
    });
});

describe('links', () => {
    it('can be read by anyone who has the token', async () => {
        await assertSucceeds(getDoc(doc(anonymous(), 'links/token-ana')));
    });

    it('cannot be listed anonymously', async () => {
        await assertFails(getDocs(query(collection(anonymous(), 'links'), where('groupCode', '==', 'natal'))));
    });

    it('can be listed by the admin, for their own group only', async () => {
        await assertSucceeds(getDocs(query(collection(adminOf('natal'), 'links'), where('groupCode', '==', 'natal'))));
        await assertFails(getDocs(query(collection(adminOf('outro'), 'links'), where('groupCode', '==', 'natal'))));
    });

    it('are created and deleted by the admin of the group', async () => {
        await assertSucceeds(setDoc(doc(adminOf('natal'), 'links/token-new'), link('natal')));
        await assertSucceeds(deleteDoc(doc(adminOf('natal'), 'links/token-ana')));
        await assertFails(setDoc(doc(adminOf('outro'), 'links/token-new2'), link('natal')));
        await assertFails(setDoc(doc(anonymous(), 'links/token-new3'), link('natal')));
        await assertFails(deleteDoc(doc(anonymous(), 'links/token-caio')));
    });

    describe('participant', () => {
        it('creates the password when there is none', async () => {
            await assertSucceeds(
                updateDoc(doc(anonymous(), 'links/token-ana'), { passwordSalt: 's', passwordHash: 'h', passwordSetAt: serverTimestamp() }),
            );
        });

        it('cannot replace an existing password', async () => {
            await assertFails(
                updateDoc(doc(anonymous(), 'links/token-caio'), { passwordSalt: 's', passwordHash: 'h', passwordSetAt: serverTimestamp() }),
            );
        });

        it('cannot clear the password', async () => {
            await assertFails(updateDoc(doc(anonymous(), 'links/token-caio'), unsetPassword));
        });

        it('marks the result as seen once the password exists', async () => {
            await assertSucceeds(updateDoc(doc(anonymous(), 'links/token-caio'), { viewedAt: serverTimestamp() }));
        });

        it('can create the password and mark it as seen in one write', async () => {
            await assertSucceeds(
                updateDoc(doc(anonymous(), 'links/token-ana'), {
                    passwordSalt: 's',
                    passwordHash: 'h',
                    passwordSetAt: serverTimestamp(),
                    viewedAt: serverTimestamp(),
                }),
            );
        });

        it('creates a new password after a reset, keeping the first view', async () => {
            await assertSucceeds(
                updateDoc(doc(anonymous(), 'links/token-reset'), {
                    passwordSalt: 's',
                    passwordHash: 'h',
                    passwordSetAt: serverTimestamp(),
                }),
            );
            await assertFails(updateDoc(doc(anonymous(), 'links/token-reset'), { viewedAt: serverTimestamp() }));
        });

        it('cannot mark as seen before creating the password', async () => {
            await assertFails(updateDoc(doc(anonymous(), 'links/token-ana'), { viewedAt: serverTimestamp() }));
        });

        it('cannot change who was drawn', async () => {
            await assertFails(updateDoc(doc(anonymous(), 'links/token-caio'), { receiverName: 'Davi' }));
        });
    });

    describe('admin', () => {
        it('asks for a new password by clearing it', async () => {
            await assertSucceeds(updateDoc(doc(adminOf('natal'), 'links/token-caio'), unsetPassword));
        });

        it('cannot clear the password of another group', async () => {
            await assertFails(updateDoc(doc(adminOf('outro'), 'links/token-caio'), unsetPassword));
        });

        it('cannot change who was drawn', async () => {
            await assertFails(updateDoc(doc(adminOf('natal'), 'links/token-caio'), { receiverName: 'Davi' }));
        });
    });
});

describe('wishes', () => {
    it('can be read and written by anyone who has the id', async () => {
        await assertSucceeds(getDoc(doc(anonymous(), 'wishes/wish-ana')));
        await assertSucceeds(updateDoc(doc(anonymous(), 'wishes/wish-ana'), { text: 'Um livro', updatedAt: serverTimestamp() }));
    });

    it('keep their group', async () => {
        await assertFails(updateDoc(doc(anonymous(), 'wishes/wish-ana'), { groupCode: 'outro', updatedAt: serverTimestamp() }));
    });

    it('stamp the server time on every change', async () => {
        await assertFails(updateDoc(doc(anonymous(), 'wishes/wish-ana'), { text: 'Um livro', updatedAt: new Date(2000, 0, 1) }));
    });

    it('accept up to 1000 characters', async () => {
        await assertSucceeds(updateDoc(doc(anonymous(), 'wishes/wish-ana'), { text: 'a'.repeat(1000), updatedAt: serverTimestamp() }));
        await assertFails(updateDoc(doc(anonymous(), 'wishes/wish-ana'), { text: 'a'.repeat(1001), updatedAt: serverTimestamp() }));
    });

    it('are created and listed by the admin of the group', async () => {
        await assertSucceeds(setDoc(doc(adminOf('natal'), 'wishes/wish-new'), wish('natal')));
        await assertSucceeds(getDocs(query(collection(adminOf('natal'), 'wishes'), where('groupCode', '==', 'natal'))));
        await assertFails(setDoc(doc(anonymous(), 'wishes/wish-new2'), wish('natal')));
        await assertFails(getDocs(query(collection(anonymous(), 'wishes'), where('groupCode', '==', 'natal'))));
    });
});

describe('anything else', () => {
    it('is closed', async () => {
        await assertFails(getDoc(doc(adminOf('natal'), 'other/x')));
        await assertFails(setDoc(doc(anonymous(), 'other/x'), { a: 1 }));
    });
});
