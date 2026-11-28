import { Component, computed, input, output, signal } from '@angular/core';
import { adminAccessText, whatsAppShareUrl } from '../../domain/messages';

@Component({
    selector: 'app-access-panel',
    templateUrl: './access-panel.html',
})
export class AccessPanel {
    readonly groupName = input.required<string>();
    readonly code = input.required<string>();
    readonly password = input<string | null>(null);
    readonly closed = output<void>();

    protected readonly showPassword = signal(false);
    protected readonly text = computed(() =>
        adminAccessText({
            groupName: this.groupName(),
            code: this.code(),
            password: this.password(),
            enterUrl: `${location.origin}/entrar?codigo=${this.code()}`,
        }),
    );
    protected readonly whatsAppUrl = computed(() => whatsAppShareUrl(this.text()));

    protected download(): void {
        const url = URL.createObjectURL(new Blob([this.text() + '\n'], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `amigo-secreto-${this.code()}.txt`;
        link.click();
        URL.revokeObjectURL(url);
    }
}
