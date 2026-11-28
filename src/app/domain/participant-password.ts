export const PARTICIPANT_PASSWORD_MIN_LENGTH = 4;

// The hash sits in a document anyone with the link can read, so it only slows down a curious relative; the family
// accepted that trade for being able to reset passwords without a server.
const ITERATIONS = 100_000;

export interface PasswordHash {
    salt: string;
    hash: string;
}

export async function hashPassword(password: string, salt = randomSalt()): Promise<PasswordHash> {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations: ITERATIONS },
        key,
        256,
    );
    return { salt, hash: toBase64(new Uint8Array(bits)) };
}

export async function checkPassword(password: string, stored: PasswordHash): Promise<boolean> {
    return (await hashPassword(password, stored.salt)).hash === stored.hash;
}

function randomSalt(): string {
    return toBase64(crypto.getRandomValues(new Uint8Array(16)));
}

function toBase64(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes));
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}
