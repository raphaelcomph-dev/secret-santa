import { adminAccessText, invitationMessage, newPasswordMessage, reminderMessage, whatsAppShareUrl, whatsAppUrl } from './messages';

const ana = { name: 'Ana', url: 'https://x.web.app/amigo/t-ana' };
const vo = { name: 'Vó Lia', url: 'https://x.web.app/amigo/t-vo' };

describe('whatsAppUrl', () => {
    it('sends to the number with country code and encodes the text', () => {
        expect(whatsAppUrl('81999991234', 'Oi & tchau')).toBe('https://wa.me/5581999991234?text=Oi%20%26%20tchau');
    });

    it('lets WhatsApp ask for the chat when there is no number', () => {
        expect(whatsAppShareUrl('Oi')).toBe('https://wa.me/?text=Oi');
        expect(whatsAppUrl(undefined, 'Oi')).toBe('https://wa.me/?text=Oi');
    });
});

describe('invitationMessage', () => {
    it('names the person whose link it is', () => {
        const text = invitationMessage('Natal', [ana]);
        expect(text).toContain('Link de *Ana*:\nhttps://x.web.app/amigo/t-ana');
    });

    it('lists every link of a shared phone, each with its name', () => {
        const text = invitationMessage('Natal', [vo, ana]);
        expect(text).toContain('*Vó Lia*:\nhttps://x.web.app/amigo/t-vo');
        expect(text).toContain('*Ana*:\nhttps://x.web.app/amigo/t-ana');
        expect(text).toContain('Cada link é de uma pessoa');
    });
});

describe('reminderMessage', () => {
    it('asks to open the link when the password was not created', () => {
        expect(reminderMessage('Natal', ana, 'open')).toContain('o link de *Ana* ainda não foi aberto');
    });

    it('asks for the wish otherwise', () => {
        expect(reminderMessage('Natal', ana, 'wish')).toContain('falta *Ana* contar o que gostaria de ganhar');
    });

    it('ends with the link', () => {
        expect(reminderMessage('Natal', ana, 'wish').endsWith(ana.url)).toBe(true);
    });
});

describe('newPasswordMessage', () => {
    it('explains that a new password is needed on the same link', () => {
        const text = newPasswordMessage('Natal', ana);
        expect(text).toContain('senha nova para o link de *Ana*');
        expect(text.endsWith(ana.url)).toBe(true);
    });
});

describe('adminAccessText', () => {
    const access = { groupName: 'Natal', code: 'natal', enterUrl: 'https://x.web.app/entrar?codigo=natal' };

    it('carries the code, the password and where to enter', () => {
        const text = adminAccessText({ ...access, password: 'segredo1' });
        expect(text).toContain('Código: natal');
        expect(text).toContain('Senha: segredo1');
        expect(text.endsWith('Para entrar: https://x.web.app/entrar?codigo=natal')).toBe(true);
    });

    it('reminds which password when the app no longer knows it', () => {
        expect(adminAccessText({ ...access, password: null })).toContain('Senha: a que você criou ao montar o grupo');
    });
});

describe('every message', () => {
    // Characters outside the Basic Multilingual Plane (most emoji) came out as "�" in WhatsApp through wa.me.
    const outsideBmp = /[\u{10000}-\u{10FFFF}]/u;

    it.each([
        ['invitation', invitationMessage('Natal', [ana])],
        ['shared invitation', invitationMessage('Natal', [vo, ana])],
        ['reminder to open', reminderMessage('Natal', ana, 'open')],
        ['reminder for the wish', reminderMessage('Natal', ana, 'wish')],
        ['new password', newPasswordMessage('Natal', ana)],
        ['admin access', adminAccessText({ groupName: 'Natal', code: 'natal', password: 'x', enterUrl: 'https://x' })],
    ])('%s has no emoji', (_name, text) => {
        expect(outsideBmp.test(text)).toBe(false);
    });
});
