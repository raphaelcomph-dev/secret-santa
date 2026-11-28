import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminSession } from '../../data/admin-session';
import { isValidGroupCode, normalizeGroupCodeInput } from '../../domain/group-code';

@Component({
    selector: 'app-enter-group-page',
    imports: [FormsModule],
    templateUrl: './enter-group.page.html',
})
export class EnterGroupPage {
    private readonly session = inject(AdminSession);
    private readonly router = inject(Router);

    readonly codigo = input<string>();

    protected readonly code = linkedSignal(() => normalizeGroupCodeInput(this.codigo() ?? ''));
    protected readonly password = signal('');
    protected readonly showPassword = signal(false);
    protected readonly busy = signal(false);
    protected readonly error = signal<string | null>(null);

    protected onCode(input: HTMLInputElement): void {
        const code = normalizeGroupCodeInput(input.value);
        input.value = code;
        this.code.set(code);
    }

    protected async enter(): Promise<void> {
        this.error.set(null);
        if (!isValidGroupCode(this.code()) || this.password() === '') {
            this.error.set('Preencha o código e a senha.');
            return;
        }
        this.busy.set(true);
        try {
            const result = await this.session.enter(this.code(), this.password());
            if (result === 'entered') {
                await this.router.navigate(['/grupo', this.code()], { replaceUrl: true });
            } else if (result === 'too-many-attempts') {
                this.error.set('Muitas tentativas. Espere alguns minutos e tente de novo.');
            } else {
                this.error.set('Código ou senha incorretos.');
            }
        } catch (error) {
            console.error(error);
            this.error.set('Não foi possível entrar. Confira a internet e tente de novo.');
        } finally {
            this.busy.set(false);
        }
    }
}
