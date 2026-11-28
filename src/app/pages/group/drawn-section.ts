import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Group, Groups, LinkState, participantLinkUrl } from '../../data/groups';
import { invitationMessage, newPasswordMessage, reminderMessage, whatsAppUrl } from '../../domain/messages';
import { Participant, sameWhatsApp, whatsAppOf, withPhone, withSameWhatsAppAs } from '../../domain/participants';
import { formatPhone } from '../../domain/phone';
import { Confirm } from '../../ui/confirm';
import { copyText } from './copy-text';
import { PhoneField } from './phone-field';

interface Row {
    participant: Participant;
    token: string;
    url: string;
    link: LinkState | undefined;
    hasWish: boolean;
    // The WhatsApp the link goes to: own number or the one of whoever they are linked to.
    phone: string | undefined;
    // Others who receive their link on the same WhatsApp: sending or copying carries all their links together.
    sharedWith: string[];
    inviteUrl: string;
    copyText: string;
    // A nudge about what is still missing: opening the link, then telling the wish; null once both are done.
    reminderUrl: string | null;
}

@Component({
    selector: 'app-drawn-section',
    imports: [NgTemplateOutlet, PhoneField],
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
    protected readonly formatPhone = formatPhone;
    // Participant whose password was just cleared, to offer telling them on WhatsApp.
    protected readonly passwordCleared = signal<string | null>(null);
    // Participant whose WhatsApp is open for editing; the draw does not depend on it, so it can change any time.
    protected readonly editingPhone = signal<string | null>(null);
    protected readonly copied = signal<string | null>(null);

    protected readonly rows = computed<Row[]>(() => {
        const group = this.group();
        const urlOf = (participant: Participant) => participantLinkUrl(group.links[participant.id]);
        return group.participants.map((participant) => {
            const token = group.links[participant.id];
            const link = this.links()?.get(token);
            const hasWish = this.wishes()?.get(participant.wishId) ?? false;
            const phone = whatsAppOf(group.participants, participant);
            const together = sameWhatsApp(group.participants, participant);
            const own = { name: participant.name, url: urlOf(participant) };
            const invitation = invitationMessage(
                group.name,
                together.map((other) => ({ name: other.name, url: urlOf(other) })),
            );
            return {
                participant,
                token,
                url: own.url,
                link,
                hasWish,
                phone,
                sharedWith: together.filter((other) => other.id !== participant.id).map((other) => other.name),
                inviteUrl: whatsAppUrl(phone, invitation),
                // Alone, the link is enough; together, the message says which link is whose.
                copyText: together.length === 1 ? own.url : invitation,
                reminderUrl: !link?.hasPassword
                    ? whatsAppUrl(phone, reminderMessage(group.name, own, 'open'))
                    : hasWish
                      ? null
                      : whatsAppUrl(phone, reminderMessage(group.name, own, 'wish')),
            };
        });
    });

    protected readonly viewedCount = computed(() => this.rows().filter((row) => row.link?.viewed).length);
    protected readonly wishCount = computed(() => this.rows().filter((row) => row.hasWish).length);

    protected async copy(row: Row): Promise<void> {
        if (await copyText(row.copyText)) {
            this.copied.set(row.participant.id);
            setTimeout(() => this.copied.update((current) => (current === row.participant.id ? null : current)), 2500);
        }
    }

    protected newPasswordUrl(row: Row): string {
        return whatsAppUrl(row.phone, newPasswordMessage(this.group().name, { name: row.participant.name, url: row.url }));
    }

    protected toggleEditingPhone(id: string): void {
        this.editingPhone.update((current) => (current === id ? null : id));
    }

    protected changePhone(participant: Participant, phone: string | undefined): Promise<void> {
        return this.replaceParticipant(withPhone(participant, phone));
    }

    protected changeLink(participant: Participant, ownerId: string | undefined): Promise<void> {
        return this.replaceParticipant(withSameWhatsAppAs(participant, ownerId));
    }

    private replaceParticipant(changed: Participant): Promise<void> {
        const participants = this.group().participants.map((other) => (other.id === changed.id ? changed : other));
        return this.run(() => this.groups.updateParticipants(this.code(), participants));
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
