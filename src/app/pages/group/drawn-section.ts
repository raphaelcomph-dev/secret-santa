import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Group, Groups, LinkState, participantLinkUrl } from '../../data/groups';
import { invitationMessage, newPasswordMessage, Pending, reminderMessage, whatsAppUrl } from '../../domain/messages';
import { groupByPhone, Participant } from '../../domain/participants';
import { formatPhone } from '../../domain/phone';
import { Confirm } from '../../ui/confirm';
import { copyText } from './copy-text';

interface Row {
    participant: Participant;
    token: string;
    url: string;
    link: LinkState | undefined;
    hasWish: boolean;
    pending: Pending | null;
}

@Component({
    selector: 'app-drawn-section',
    imports: [NgTemplateOutlet],
    templateUrl: './drawn-section.html',
})
export class DrawnSection {
    private readonly groups = inject(Groups);
    private readonly confirm = inject(Confirm);

    readonly code = input.required<string>();
    readonly group = input.required<Group>();
    readonly links = input.required<Map<string, LinkState> | null>();
    readonly wishes = input.required<Map<string, boolean> | null>();

    protected readonly busy = signal(false);
    protected readonly error = signal<string | null>(null);
    // Participant whose password was just cleared, to offer telling them on WhatsApp.
    protected readonly passwordCleared = signal<string | null>(null);
    protected readonly formatPhone = formatPhone;
    // Key of the invitation whose links were just copied, to confirm it next to the button.
    protected readonly copied = signal<string | null>(null);

    protected readonly rows = computed<Row[]>(() =>
        this.group().participants.map((participant) => {
            const token = this.group().links[participant.id];
            const link = this.links()?.get(token);
            const hasWish = this.wishes()?.get(participant.wishId) ?? false;
            return {
                participant,
                token,
                url: participantLinkUrl(token),
                link,
                hasWish,
                pending: !link?.hasPassword ? 'open' : hasWish ? null : 'wish',
            };
        }),
    );

    protected readonly viewedCount = computed(() => this.rows().filter((row) => row.link?.viewed).length);
    protected readonly wishCount = computed(() => this.rows().filter((row) => row.hasWish).length);

    protected readonly invitations = computed(() => {
        const urls = new Map(this.rows().map((row) => [row.participant.id, row.url]));
        return groupByPhone(this.group().participants).map(({ phone, participants }) => {
            const links = participants.map((participant) => ({ name: participant.name, url: urls.get(participant.id) ?? '' }));
            return {
                key: participants[0].id,
                phone,
                names: participants.map((participant) => participant.name).join(', '),
                url: whatsAppUrl(phone, invitationMessage(this.group().name, links)),
                copyText: links.length === 1 ? links[0].url : links.map((link) => `${link.name}: ${link.url}`).join('\n'),
                plural: links.length > 1,
            };
        });
    });

    protected async copy(key: string, text: string): Promise<void> {
        if (await copyText(text)) {
            this.copied.set(key);
            setTimeout(() => this.copied.update((current) => (current === key ? null : current)), 2500);
        }
    }

    protected reminderUrl(row: Row): string {
        return whatsAppUrl(
            row.participant.phone,
            reminderMessage(this.group().name, { name: row.participant.name, url: row.url }, row.pending ?? 'wish'),
        );
    }

    protected newPasswordUrl(row: Row): string {
        return whatsAppUrl(row.participant.phone, newPasswordMessage(this.group().name, { name: row.participant.name, url: row.url }));
    }

    protected async askForNewPassword(row: Row): Promise<void> {
        const confirmed = await this.confirm.ask({
            title: `Pedir uma senha nova para ${row.participant.name}?`,
            message: `A senha atual deixa de valer, e ${row.participant.name} cria outra no mesmo link. O sorteio continua o mesmo.`,
            confirmLabel: 'Pedir nova senha',
            icon: 'bi-key-fill',
            tone: 'primary',
        });
        if (!confirmed) {
            return;
        }
        await this.run(() => this.groups.askForNewPassword(row.token));
        this.passwordCleared.set(row.participant.id);
    }

    protected async undoDraw(): Promise<void> {
        const confirmed = await this.confirm.ask({
            title: 'Desfazer o sorteio?',
            message:
                'Os links atuais deixam de funcionar e as senhas criadas se perdem. O que cada um pediu de presente fica guardado. ' +
                'Depois, sorteie de novo e envie os links novos.',
            confirmLabel: 'Desfazer o sorteio',
            icon: 'bi-arrow-counterclockwise',
            tone: 'danger',
        });
        if (!confirmed) {
            return;
        }
        await this.run(() => this.groups.undoDraw(this.code(), this.group()));
    }

    private async run(action: () => Promise<void>): Promise<void> {
        this.busy.set(true);
        this.error.set(null);
        try {
            await action();
        } catch (error) {
            console.error(error);
            this.error.set('Não foi possível salvar. Confira a internet e tente de novo.');
        } finally {
            this.busy.set(false);
        }
    }
}
