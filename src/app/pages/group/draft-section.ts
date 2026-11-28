import { afterNextRender, Component, computed, Directive, ElementRef, inject, input, signal } from '@angular/core';
import { Group, Groups } from '../../data/groups';
import { analyzeDraw, draw, ParticipantRule } from '../../domain/draw';
import {
    describeRule,
    isNameTaken,
    Participant,
    whatsAppOf,
    withoutParticipant,
    withPhone,
    withSameWhatsAppAs,
} from '../../domain/participants';
import { formatPhone } from '../../domain/phone';
import { randomId } from '../../domain/random-id';
import { Confirm } from '../../ui/confirm';
import { ParticipantDetails } from './participant-details';

@Directive({ selector: '[appFocusOnCreate]' })
export class FocusOnCreate {
    constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        afterNextRender(() => element.focus());
    }
}

const NEW_ROW = 'new';

@Component({
    selector: 'app-draft-section',
    imports: [ParticipantDetails, FocusOnCreate],
    templateUrl: './draft-section.html',
})
export class DraftSection {
    private readonly groups = inject(Groups);
    private readonly confirm = inject(Confirm);

    readonly code = input.required<string>();
    readonly group = input.required<Group>();

    protected readonly newRowOpen = signal(false);
    protected readonly expanded = signal<string | null>(null);
    // Name errors by participant id, or by NEW_ROW for the row being added.
    protected readonly nameErrors = signal<Record<string, string>>({});
    protected readonly busy = signal(false);
    protected readonly error = signal<string | null>(null);
    protected readonly newRow = NEW_ROW;

    protected readonly participants = computed(() => this.group().participants);
    protected readonly analysis = computed(() => analyzeDraw(this.participants()));
    protected readonly withoutOptions = computed(() => {
        const analysis = this.analysis();
        return analysis.status === 'impossible' ? analysis.withoutOptions : [];
    });
    protected readonly nobodyCanDraw = computed(() => {
        const analysis = this.analysis();
        return analysis.status === 'impossible' ? analysis.nobodyCanDraw : [];
    });
    protected readonly forced = computed(() => {
        const analysis = this.analysis();
        return analysis.status === 'ok' ? analysis.forced : [];
    });
    protected readonly nameOf = computed(() => {
        const names = new Map(this.participants().map((participant) => [participant.id, participant.name]));
        return (id: string) => names.get(id) ?? '?';
    });
    protected readonly describeRule = describeRule;
    protected readonly whatsAppOf = whatsAppOf;
    protected readonly whatsAppLabel = computed(() => {
        const participants = this.participants();
        const byId = new Map(participants.map((participant) => [participant.id, participant]));
        return (participant: Participant): string => {
            const phone = whatsAppOf(participants, participant);
            const owner = participant.sameWhatsAppAs ? byId.get(participant.sameWhatsAppAs) : undefined;
            if (owner) {
                return phone ? `${formatPhone(phone)}, de ${owner.name}` : `WhatsApp de ${owner.name}`;
            }
            return phone ? formatPhone(phone) : 'Sem WhatsApp';
        };
    });

    protected openNewRow(): void {
        this.expanded.set(null);
        this.newRowOpen.set(true);
    }

    protected toggleDetails(id: string): void {
        this.expanded.update((current) => (current === id ? null : id));
    }

    // Enter keeps the row open for the next name, as in a list you type down; leaving the row empty closes it.
    protected async addFromNewRow(input: HTMLInputElement, keepOpen: boolean): Promise<void> {
        const name = input.value.trim();
        if (name === '') {
            if (!keepOpen) {
                this.newRowOpen.set(false);
                this.setNameError(NEW_ROW, null);
            }
            return;
        }
        if (isNameTaken(this.participants(), name)) {
            this.setNameError(NEW_ROW, 'Já existe alguém com esse nome. Diferencie, por exemplo, com o sobrenome.');
            return;
        }
        this.setNameError(NEW_ROW, null);
        input.value = '';
        const participant: Participant = { id: crypto.randomUUID(), name, rule: { kind: 'all' }, wishId: randomId() };
        const saved = await this.run(() => this.groups.addParticipant(this.code(), [...this.participants(), participant], participant));
        if (!saved) {
            input.value = name;
        } else if (!keepOpen) {
            this.newRowOpen.set(false);
        }
    }

    protected async rename(participant: Participant, input: HTMLInputElement): Promise<void> {
        const name = input.value.trim();
        if (name === participant.name) {
            this.setNameError(participant.id, null);
            return;
        }
        if (name === '') {
            input.value = participant.name;
            this.setNameError(participant.id, null);
            return;
        }
        if (isNameTaken(this.participants(), name, participant.id)) {
            this.setNameError(participant.id, 'Já existe alguém com esse nome.');
            return;
        }
        this.setNameError(participant.id, null);
        await this.update(participant.id, { name });
    }

    protected changePhone(participant: Participant, phone: string | undefined): Promise<void> {
        return this.replace(withPhone(participant, phone));
    }

    protected changeLink(participant: Participant, ownerId: string | undefined): Promise<void> {
        return this.replace(withSameWhatsAppAs(participant, ownerId));
    }

    protected changeRule(participant: Participant, rule: ParticipantRule): Promise<void> {
        return this.update(participant.id, { rule });
    }

    protected async remove(participant: Participant): Promise<void> {
        if (this.expanded() === participant.id) {
            this.expanded.set(null);
        }
        await this.run(() =>
            this.groups.removeParticipant(this.code(), withoutParticipant(this.participants(), participant.id), participant),
        );
    }

    protected async runDraw(): Promise<void> {
        const confirmed = await this.confirm.ask({
            title: 'Sortear agora?',
            message:
                'Depois do sorteio, os participantes e as restrições ficam travados. Para mudar algo, é preciso desfazer o sorteio, ' +
                'e todos recebem links novos.',
            confirmLabel: 'Sortear',
            icon: 'bi-shuffle',
            tone: 'primary',
        });
        if (!confirmed) {
            return;
        }
        await this.run(() => this.groups.draw(this.code(), this.group(), draw(this.participants())));
    }

    private update(id: string, changes: Partial<Participant>): Promise<void> {
        const participant = this.participants().find((other) => other.id === id);
        return participant ? this.replace({ ...participant, ...changes }) : Promise.resolve();
    }

    private async replace(participant: Participant): Promise<void> {
        await this.run(() =>
            this.groups.updateParticipants(
                this.code(),
                this.participants().map((other) => (other.id === participant.id ? participant : other)),
            ),
        );
    }

    private setNameError(key: string, message: string | null): void {
        this.nameErrors.update((errors) => {
            const next = { ...errors };
            if (message) {
                next[key] = message;
            } else {
                delete next[key];
            }
            return next;
        });
    }

    private async run(action: () => Promise<void>): Promise<boolean> {
        this.busy.set(true);
        this.error.set(null);
        try {
            await action();
            return true;
        } catch (error) {
            console.error(error);
            this.error.set('Não foi possível salvar. Confira a internet e tente de novo.');
            return false;
        } finally {
            this.busy.set(false);
        }
    }
}
