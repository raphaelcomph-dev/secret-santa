import { TestBed } from '@angular/core/testing';
import { Confirm } from './confirm';

describe('Confirm', () => {
    let confirm: Confirm;

    beforeEach(() => {
        confirm = TestBed.inject(Confirm);
    });

    it('shows the question and resolves with the answer', async () => {
        const answer = confirm.ask({ title: 'Sortear agora?', message: 'Depois trava.', confirmLabel: 'Sortear' });
        expect(confirm.request()?.title).toBe('Sortear agora?');
        confirm.answer(true);
        expect(await answer).toBe(true);
        expect(confirm.request()).toBeNull();
    });

    it('answers no to a question left open when another one comes', async () => {
        const first = confirm.ask({ title: 'Primeira', message: '', confirmLabel: 'Sim' });
        const second = confirm.ask({ title: 'Segunda', message: '', confirmLabel: 'Sim' });
        expect(await first).toBe(false);
        expect(confirm.request()?.title).toBe('Segunda');
        confirm.answer(false);
        expect(await second).toBe(false);
    });
});
