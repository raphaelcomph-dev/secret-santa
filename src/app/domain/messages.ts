import { whatsAppNumber } from './phone';

export interface LinkForMessage {
    name: string;
    url: string;
}

// Without a number, WhatsApp asks whom to send it to.
export function whatsAppUrl(phone: string | null | undefined, text: string): string {
    return `https://wa.me/${phone ? whatsAppNumber(phone) : ''}?text=${encodeURIComponent(text)}`;
}

export function whatsAppShareUrl(text: string): string {
    return whatsAppUrl(null, text);
}

// No emoji in these texts: opened through wa.me, WhatsApp showed the gift emoji as "�", so the messages stay plain text.
const FIRST_ACCESS = 'No primeiro acesso, é só criar uma senha para ver quem tirou e contar o que gostaria de ganhar.';

export function invitationMessage(groupName: string, links: readonly LinkForMessage[]): string {
    if (links.length === 1) {
        return [`Amigo secreto *${groupName}*`, '', `Link de *${links[0].name}*:`, links[0].url, '', FIRST_ACCESS].join('\n');
    }
    return [
        `Amigo secreto *${groupName}*`,
        '',
        'Cada link é de uma pessoa:',
        ...links.flatMap((link) => ['', `*${link.name}*:`, link.url]),
        '',
        FIRST_ACCESS,
    ].join('\n');
}

export type Pending = 'open' | 'wish';

export function reminderMessage(groupName: string, link: LinkForMessage, pending: Pending): string {
    const what =
        pending === 'open'
            ? `o link de *${link.name}* ainda não foi aberto. ${FIRST_ACCESS}`
            : `falta *${link.name}* contar o que gostaria de ganhar.`;
    return [`Amigo secreto *${groupName}*: ${what}`, '', link.url].join('\n');
}

export function newPasswordMessage(groupName: string, link: LinkForMessage): string {
    return [
        `Amigo secreto *${groupName}*: pedi uma senha nova para o link de *${link.name}*. Abra o link e crie outra.`,
        '',
        link.url,
    ].join('\n');
}

export interface AdminAccess {
    groupName: string;
    code: string;
    // Known only right after the group is created: Firebase Auth keeps just a hash of it.
    password: string | null;
    enterUrl: string;
}

export function adminAccessText(access: AdminAccess): string {
    return [
        `Amigo secreto ${access.groupName}: acesso de quem organiza`,
        '',
        `Código: ${access.code}`,
        `Senha: ${access.password ?? 'a que você criou ao montar o grupo'}`,
        '',
        `Para entrar: ${access.enterUrl}`,
    ].join('\n');
}
