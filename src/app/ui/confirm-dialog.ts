import { afterNextRender, Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { Confirm } from './confirm';

@Component({
    selector: 'app-confirm-dialog',
    templateUrl: './confirm-dialog.html',
})
export class ConfirmDialog {
    protected readonly confirm = inject(Confirm);
    private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

    constructor() {
        // Clicking the backdrop dismisses, as Esc does; the click lands on the dialog element itself, outside its content.
        // Listened to here rather than in the template because Esc is already the keyboard way to do the same.
        afterNextRender(() => {
            const dialog = this.dialog().nativeElement;
            dialog.addEventListener('click', (event) => {
                if (event.target === dialog) {
                    this.confirm.answer(false);
                }
            });
        });
        effect(() => {
            const dialog = this.dialog().nativeElement;
            if (this.confirm.request() && !dialog.open) {
                dialog.showModal();
            } else if (!this.confirm.request() && dialog.open) {
                dialog.close();
            }
        });
    }
}
