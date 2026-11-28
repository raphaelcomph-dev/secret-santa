import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { ParticipantRule } from '../../domain/draw';
import { Participant } from '../../domain/participants';
import { formatPhone, isValidPhone, normalizePhoneInput } from '../../domain/phone';

type RuleKind = ParticipantRule['kind'];

// The WhatsApp and the restriction of one participant, opened under their row. Every change is saved right away.
@Component({
    selector: 'app-participant-details',
    templateUrl: './participant-details.html',
})
export class ParticipantDetails {
    readonly participant = input.required<Participant>();
    readonly participants = input.required<Participant[]>();
    readonly phoneChange = output<string | undefined>();
    readonly ruleChange = output<ParticipantRule>();
    readonly closed = output<void>();

    protected readonly phone = linkedSignal(() => formatPhone(this.participant().phone ?? ''));
    protected readonly phoneInvalid = linkedSignal(() => (this.participant(), false));

    protected readonly others = computed(() => this.participants().filter((other) => other.id !== this.participant().id));
    protected readonly othersWithPhone = computed(() => {
        const seen = new Set<string>([this.participant().phone ?? '']);
        return this.others().filter((other) => other.phone && !seen.has(other.phone) && seen.add(other.phone));
    });
    protected readonly ruleIds = computed(() => {
        const rule = this.participant().rule;
        return new Set(rule.kind === 'all' ? [] : rule.ids);
    });

    protected readonly ruleOptions: { kind: RuleKind; label: string }[] = [
        { kind: 'all', label: 'Pode tirar todos' },
        { kind: 'except', label: 'Todos, menos…' },
        { kind: 'only', label: 'Somente…' },
    ];

    protected onPhone(input: HTMLInputElement): void {
        const phone = formatPhone(input.value);
        input.value = phone;
        this.phone.set(phone);
        this.phoneInvalid.set(false);
    }

    protected commitPhone(): void {
        const digits = normalizePhoneInput(this.phone());
        if (digits !== '' && !isValidPhone(digits)) {
            this.phoneInvalid.set(true);
            return;
        }
        if (digits !== (this.participant().phone ?? '')) {
            this.phoneChange.emit(digits || undefined);
        }
    }

    protected copyPhone(select: HTMLSelectElement): void {
        const phone = this.others().find((other) => other.id === select.value)?.phone;
        select.value = '';
        if (phone) {
            this.phone.set(formatPhone(phone));
            this.phoneChange.emit(phone);
        }
    }

    protected setKind(kind: RuleKind): void {
        const ids = [...this.ruleIds()];
        this.ruleChange.emit(kind === 'all' ? { kind } : { kind, ids });
    }

    protected toggle(id: string, checked: boolean): void {
        const rule = this.participant().rule;
        if (rule.kind === 'all') {
            return;
        }
        const ids = checked ? [...rule.ids, id] : rule.ids.filter((other) => other !== id);
        this.ruleChange.emit({ kind: rule.kind, ids });
    }
}
