import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AdminSession } from './data/admin-session';
import { ConfirmDialog } from './ui/confirm-dialog';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, RouterLink, ConfirmDialog],
    templateUrl: './app.html',
})
export class App {
    private readonly session = inject(AdminSession);
    private readonly router = inject(Router);

    protected readonly adminCode = this.session.code;

    protected async leave(): Promise<void> {
        await this.session.leave();
        await this.router.navigate(['/']);
    }
}
