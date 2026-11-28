// The group code becomes the local part of the admin's Firebase Auth e-mail, so it must stay within what an e-mail
// accepts (local part up to 64 characters, RFC 5321); 40 leaves room and is still easy to type.
export const GROUP_CODE_MIN_LENGTH = 3;
export const GROUP_CODE_MAX_LENGTH = 40;

const VALID_CODE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function toPlainLowercase(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function trimHyphens(text: string): string {
    return text.replace(/^-+|-+$/g, '');
}

export function suggestGroupCode(name: string): string {
    const slug = trimHyphens(toPlainLowercase(name).replace(/[^a-z0-9]+/g, '-'));
    return trimHyphens(slug.slice(0, GROUP_CODE_MAX_LENGTH));
}

export function normalizeGroupCodeInput(raw: string): string {
    return toPlainLowercase(raw)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+/, '')
        .slice(0, GROUP_CODE_MAX_LENGTH);
}

export function isValidGroupCode(code: string): boolean {
    return code.length >= GROUP_CODE_MIN_LENGTH && code.length <= GROUP_CODE_MAX_LENGTH && VALID_CODE.test(code);
}

export function nextGroupCodeCandidate(code: string, attempt: number): string {
    const suffix = `-${attempt}`;
    return `${trimHyphens(code.slice(0, GROUP_CODE_MAX_LENGTH - suffix.length))}${suffix}`;
}

// Reserved TLD (RFC 2606): the address never receives mail, and the admin never sees it.
const ADMIN_EMAIL_DOMAIN = '@secret-santa.invalid';

export function adminEmail(code: string): string {
    return code + ADMIN_EMAIL_DOMAIN;
}

export function codeFromAdminEmail(email: string | null | undefined): string | null {
    return email?.endsWith(ADMIN_EMAIL_DOMAIN) ? email.slice(0, -ADMIN_EMAIL_DOMAIN.length) : null;
}
