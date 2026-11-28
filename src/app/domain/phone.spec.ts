import { formatPhone, isValidPhone, normalizePhoneInput, whatsAppNumber } from './phone';

describe('normalizePhoneInput', () => {
    it('keeps only digits', () => {
        expect(normalizePhoneInput('(81) 99999-1234')).toBe('81999991234');
    });

    it('drops a pasted Brazilian country code', () => {
        expect(normalizePhoneInput('+55 81 99999-1234')).toBe('81999991234');
    });

    it('stops at 11 digits', () => {
        expect(normalizePhoneInput('81 99999-12345')).toBe('81999991234');
    });
});

describe('isValidPhone', () => {
    it.each([
        ['81999991234', true],
        ['8133331234', true],
        ['999991234', false],
        ['', false],
    ])('%s → %s', (digits, valid) => {
        expect(isValidPhone(digits)).toBe(valid);
    });
});

describe('whatsAppNumber', () => {
    it('adds the Brazilian country code', () => {
        expect(whatsAppNumber('81999991234')).toBe('5581999991234');
    });
});

describe('formatPhone', () => {
    it.each([
        ['', ''],
        ['8', '(8'],
        ['81', '(81'],
        ['819', '(81) 9'],
        ['819999', '(81) 9999'],
        ['8199991', '(81) 9999-1'],
        ['8133331234', '(81) 3333-1234'],
        ['81999991234', '(81) 99999-1234'],
        ['(81) 99999-1234', '(81) 99999-1234'],
        ['+55 81 99999-1234', '(81) 99999-1234'],
    ])('%s → %s', (typed, formatted) => {
        expect(formatPhone(typed)).toBe(formatted);
    });
});
