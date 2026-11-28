import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { Participant } from '../../domain/participants';
import { formatPhone, isValidPhone, normalizePhoneInput } from '../../domain/phone';

// The WhatsApp that receives one participant's link: typed with a mask or copied from someone else, saved on leaving the
// field. Used before the draw and after it, since the phone is not part of the result.
@Component({
    selector: 'app-phone-field',
    templateUrl: './phone-field.html',
})
export class PhoneField {
    readonly participant = input.required<Participant>();
    readonly participants = input.required<Participant[]>();
    readonly phoneChange = output<string | undefined>();
    // The person is done with the number: Enter on a valid one, or a phone copied from someone else.
    readonly finished = output<void>();

    protected readonly phone = linkedSignal(() => formatPhone(this.participant().phone ?? ''));
    protected readonly invalid = linkedSignal(() => (this.participant(), false));

    protected readonly othersWithPhone = computed(() => {
        const seen = new Set<string>([this.participant().phone ?? '']);
        return this.participants().filter(
            (other) => other.id !== this.participant().id && other.phone && !seen.has(other.phone) && seen.add(other.phone),
        );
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

    protected copyFrom(select: HTMLSelectElement): void {
        const phone = this.participants().find((other) => other.id === select.value)?.phone;
        select.value = '';
        if (phone) {
            this.phone.set(formatPhone(phone));
            this.phoneChange.emit(phone);
            this.finished.emit();
        }
    }
}
