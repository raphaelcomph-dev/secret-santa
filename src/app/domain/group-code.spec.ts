import {
    adminEmail,
    codeFromAdminEmail,
    GROUP_CODE_MAX_LENGTH,
    isValidGroupCode,
    nextGroupCodeCandidate,
    normalizeGroupCodeInput,
    suggestGroupCode,
} from './group-code';

describe('suggestGroupCode', () => {
    it('lowercases, strips accents and joins words with hyphens', () => {
        expect(suggestGroupCode('Natal Família Soares')).toBe('natal-familia-soares');
    });

    it('collapses spaces and punctuation and trims the edges', () => {
        expect(suggestGroupCode('  Amigo   Secreto 2026!! ')).toBe('amigo-secreto-2026');
    });

    it('turns cedilla and tilde into plain letters', () => {
        expect(suggestGroupCode('Confraternização')).toBe('confraternizacao');
    });

    it('cuts long names at the maximum length without a trailing hyphen', () => {
        const code = suggestGroupCode('Amigo secreto da família inteira reunida em Natal na casa da vó');
        expect(code.length).toBeLessThanOrEqual(GROUP_CODE_MAX_LENGTH);
        expect(code.endsWith('-')).toBe(false);
        expect(code.startsWith('amigo-secreto-da-familia-inteira')).toBe(true);
    });

    it('returns an empty code when the name has no letters or digits', () => {
        expect(suggestGroupCode('🎄🎁')).toBe('');
    });
});

describe('normalizeGroupCodeInput', () => {
    it('fixes what is typed instead of rejecting it', () => {
        expect(normalizeGroupCodeInput('Natal Fa')).toBe('natal-fa');
        expect(normalizeGroupCodeInput('NATAL')).toBe('natal');
        expect(normalizeGroupCodeInput('ção')).toBe('cao');
    });

    it('keeps a trailing hyphen so the next word can be typed', () => {
        expect(normalizeGroupCodeInput('natal-')).toBe('natal-');
        expect(normalizeGroupCodeInput('natal ')).toBe('natal-');
    });

    it('drops leading and repeated hyphens', () => {
        expect(normalizeGroupCodeInput('-natal')).toBe('natal');
        expect(normalizeGroupCodeInput('natal--2026')).toBe('natal-2026');
        expect(normalizeGroupCodeInput('natal / 2026')).toBe('natal-2026');
    });

    it('stops at the maximum length', () => {
        expect(normalizeGroupCodeInput('a'.repeat(50))).toHaveLength(GROUP_CODE_MAX_LENGTH);
    });
});

describe('isValidGroupCode', () => {
    it.each(['abc', 'natal-2026', 'natal-familia-soares', 'a'.repeat(40)])('accepts %s', (code) => {
        expect(isValidGroupCode(code)).toBe(true);
    });

    it.each(['', 'ab', '-abc', 'abc-', 'a--b', 'Abc', 'ab c', 'açaí', 'a'.repeat(41)])('rejects "%s"', (code) => {
        expect(isValidGroupCode(code)).toBe(false);
    });
});

describe('nextGroupCodeCandidate', () => {
    it('appends the attempt number', () => {
        expect(nextGroupCodeCandidate('natal-familia', 2)).toBe('natal-familia-2');
        expect(nextGroupCodeCandidate('natal-familia', 10)).toBe('natal-familia-10');
    });

    it('shortens the code so the result stays valid', () => {
        const long = 'amigo-secreto-da-familia-inteira-reunida';
        expect(long).toHaveLength(40);
        const candidate = nextGroupCodeCandidate(long, 2);
        expect(candidate).toBe('amigo-secreto-da-familia-inteira-reuni-2');
        expect(isValidGroupCode(candidate)).toBe(true);
    });

    it('does not leave a hyphen before the suffix when the cut lands on one', () => {
        const candidate = nextGroupCodeCandidate('amigo-secreto-da-familia-inteira-reun-xy', 2);
        expect(isValidGroupCode(candidate)).toBe(true);
        expect(candidate).toBe('amigo-secreto-da-familia-inteira-reun-2');
    });
});

describe('admin e-mail', () => {
    it('is built from the code and read back from it', () => {
        expect(adminEmail('natal-familia')).toBe('natal-familia@secret-santa.invalid');
        expect(codeFromAdminEmail('natal-familia@secret-santa.invalid')).toBe('natal-familia');
    });

    it('is not recognized in another domain or when missing', () => {
        expect(codeFromAdminEmail('natal@example.com')).toBeNull();
        expect(codeFromAdminEmail(null)).toBeNull();
    });
});
