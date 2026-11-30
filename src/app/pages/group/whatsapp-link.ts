import { Component, computed, input, output } from '@angular/core';
import { linkableTo, Participant } from '../../domain/participants';

// Whose WhatsApp receives this participant's link, so the links go together in one message. Used before the draw and
// after it, since it is not part of the result.
@Component({
    selector: 'app-whatsapp-link',
    templateUrl: './whatsapp-link.html',
})
export class WhatsAppLink {
    readonly participant = input.required<Participant>();
    readonly participants = input.required<Participant[]>();
    readonly linkChange = output<string | undefined>();

    protected readonly linkable = computed(() => linkableTo(this.participants(), this.participant()));

    protected onChange(select: HTMLSelectElement): void {
        this.linkChange.emit(select.value || undefined);
    }
}
