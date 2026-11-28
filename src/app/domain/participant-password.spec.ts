import { checkPassword, hashPassword } from './participant-password';

describe('participant password', () => {
    it('accepts the password it was created with', async () => {
        const stored = await hashPassword('1234');
        expect(await checkPassword('1234', stored)).toBe(true);
    });

    it('rejects another password', async () => {
        const stored = await hashPassword('1234');
        expect(await checkPassword('12345', stored)).toBe(false);
    });

    it('uses a new salt each time, so equal passwords get different hashes', async () => {
        const first = await hashPassword('natal');
        const second = await hashPassword('natal');
        expect(first.salt).not.toBe(second.salt);
        expect(first.hash).not.toBe(second.hash);
    });

    it('fits the sizes the Firestore rules accept', async () => {
        const stored = await hashPassword('uma senha bem comprida com acentuação');
        expect(stored.salt.length).toBeLessThanOrEqual(100);
        expect(stored.hash.length).toBeLessThanOrEqual(200);
    });
});
