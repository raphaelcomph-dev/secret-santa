import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { linkableTo, Participant, whatsAppOf } from '../../domain/participants';
import { formatPhone, isValidPhone, normalizePhoneInput } from '../../domain/phone';

// Where one participant's link goes: an own number, typed with a mask and saved on leaving the field, or the WhatsApp of
// another participant. Used before the draw and after it, since none of this is part of the result.
@Component({
    selector: 'app-phone-field',
    templateUrl: './phone-field.html',
})
export class PhoneField {
    readonly participant = input.required<Participant>();
    readonly participants = input.required<Participant[]>();
    readonly phoneChange = output<string | undefined>();
    readonly linkChange = output<string | undefined>();
    // The person is done: Enter on a valid number, or a link to someone else's WhatsApp.
    readonly finished = output<void>();

    protected readonly phone = linkedSignal(() => formatPhone(this.participant().phone ?? ''));
    protected readonly invalid = linkedSignal(() => (this.participant(), false));

    protected readonly linkable = computed(() => linkableTo(this.participants(), this.participant()));
    protected readonly linkedTo = computed(() => {
        const ownerId = this.participant().sameWhatsAppAs;
        return this.participants().find((other) => other.id === ownerId) ?? null;
    });
    protected readonly linkedPhone = computed(() => {
        const phone = whatsAppOf(this.participants(), this.participant());
        return phone ? formatPhone(phone) : null;
    });

    protected onInput(input: HTMLInputElement): void {
        const phone = formatPhone(input.value);
        input.value = phone;
        this.phone.set(phone);
        this.invalid.set(false);
    }

    protected commit(): boolean {
        const digits = normalizePhoneInput(this.phone());
        if (digits !== '' && !isValidPhone(digits)) {
            this.invalid.set(true);
            return false;
        }
        if (digits !== (this.participant().phone ?? '')) {
            this.phoneChange.emit(digits || undefined);
        }
        return true;
    }

    protected commitAndFinish(): void {
        if (this.commit()) {
            this.finished.emit();
        }
    }

    protected onLink(select: HTMLSelectElement): void {
        const ownerId = select.value || undefined;
        this.linkChange.emit(ownerId);
        if (ownerId) {
            this.finished.emit();
        }
    }
}
