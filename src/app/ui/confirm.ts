import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
    title: string;
    message: string;
    confirmLabel: string;
    icon?: string;
    tone?: 'primary' | 'danger';
}

interface ConfirmRequest extends ConfirmOptions {
    resolve: (confirmed: boolean) => void;
}

// Asks a yes/no question in the app's own dialog (ConfirmDialog, placed once in the app shell) instead of the
// browser's confirm().
@Injectable({ providedIn: 'root' })
export class Confirm {
    readonly request = signal<ConfirmRequest | null>(null);

    ask(options: ConfirmOptions): Promise<boolean> {
        this.answer(false);
        return new Promise((resolve) => this.request.set({ ...options, resolve }));
    }

    answer(confirmed: boolean): void {
        const request = this.request();
        if (request) {
            this.request.set(null);
            request.resolve(confirmed);
        }
    }
}
