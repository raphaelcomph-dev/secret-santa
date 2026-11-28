const BRAZIL = '55';

// Keeps the area code and the number only. A pasted "+55 81 99999-1234" loses the country code, which the app adds back
// when it opens WhatsApp.
export function normalizePhoneInput(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    const local = digits.length > 11 && digits.startsWith(BRAZIL) ? digits.slice(BRAZIL.length) : digits;
    return local.slice(0, 11);
}

export function isValidPhone(digits: string): boolean {
    return /^\d{10,11}$/.test(digits);
}

export function whatsAppNumber(digits: string): string {
    return BRAZIL + digits;
}

// Works on partial input too, so the field can format while the person types: "(81) 9999-1234" with 10 digits,
// "(81) 99999-1234" with 11.
export function formatPhone(raw: string): string {
    const digits = normalizePhoneInput(raw);
    if (digits.length <= 2) {
        return digits === '' ? '' : `(${digits}`;
    }
    const area = digits.slice(0, 2);
    const number = digits.slice(2);
    if (number.length <= 4) {
        return `(${area}) ${number}`;
    }
    const split = number.length > 8 ? 5 : 4;
    return `(${area}) ${number.slice(0, split)}-${number.slice(split)}`;
}
