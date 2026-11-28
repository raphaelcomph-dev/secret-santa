import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminSession } from '../../data/admin-session';
import { Groups } from '../../data/groups';
import { RememberedGroups } from '../../data/remembered-groups';
import { isValidGroupCode, nextGroupCodeCandidate, normalizeGroupCodeInput, suggestGroupCode } from '../../domain/group-code';

export const ADMIN_PASSWORD_MIN_LENGTH = 6;

@Component({
    selector: 'app-create-group-page',
    imports: [FormsModule],
    templateUrl: './create-group.page.html',
})
export class CreateGroupPage {
    private readonly session = inject(AdminSession);
    private readonly groups = inject(Groups);
    private readonly remembered = inject(RememberedGroups);
    private readonly router = inject(Router);

    protected readonly passwordMinLength = ADMIN_PASSWORD_MIN_LENGTH;
    protected readonly name = signal('');
    protected readonly code = signal('');
    protected readonly password = signal('');
    protected readonly showPassword = signal(false);
    protected readonly submitted = signal(false);
    protected readonly busy = signal(false);
    protected readonly error = signal<string | null>(null);
    protected readonly codeInUse = signal<{ code: string; suggestion: string } | null>(null);
    // Set once the account exists; the group document may still need a retry.
    protected readonly accountCreated = signal(false);

    private codeEdited = false;
    private suggestionAttempt = 2;
    private suggestionBase = '';

    protected readonly nameValid = computed(() => this.name().trim() !== '');
    protected readonly codeValid = computed(() => isValidGroupCode(this.code()));
    protected readonly passwordValid = computed(() => this.password().length >= ADMIN_PASSWORD_MIN_LENGTH);

    protected onName(name: string): void {
        this.name.set(name);
        if (!this.codeEdited) {
            this.code.set(suggestGroupCode(name));
        }
    }

    protected onCode(input: HTMLInputElement): void {
        const code = normalizeGroupCodeInput(input.value);
        input.value = code;
        this.code.set(code);
        this.codeEdited = true;
        this.codeInUse.set(null);
    }

    protected useSuggestion(code: string): void {
        this.code.set(code);
        this.codeEdited = true;
        this.codeInUse.set(null);
    }

    protected async create(): Promise<void> {
        this.submitted.set(true);
        this.error.set(null);
        if (!this.nameValid() || !this.codeValid() || !this.passwordValid() || this.busy()) {
            return;
        }
        this.busy.set(true);
        try {
            if (!this.accountCreated()) {
                const result = await this.session.createAccount(this.code(), this.password());
                if (result === 'code-in-use') {
                    this.suggestNextCode();
                    return;
                }
                this.accountCreated.set(true);
            }
            await this.groups.create(this.code(), this.name().trim());
            this.remembered.remember({ code: this.code(), name: this.name().trim() });
            // The group page opens the access panel right away, once, to keep the code and password.
            await this.router.navigate(['/grupo', this.code()], { state: { justCreated: true } });
        } catch (error) {
            console.error(error);
            this.error.set('Não foi possível criar o grupo. Confira a internet e tente de novo.');
        } finally {
            this.busy.set(false);
        }
    }

    private suggestNextCode(): void {
        const code = this.code();
        if (code !== this.codeInUse()?.suggestion) {
            this.suggestionBase = code;
            this.suggestionAttempt = 2;
        } else {
            this.suggestionAttempt++;
        }
        this.codeInUse.set({ code, suggestion: nextGroupCodeCandidate(this.suggestionBase, this.suggestionAttempt) });
    }
}
