import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Links, ParticipantLink, WISH_MAX_LENGTH } from '../../data/links';
import { UnlockedLinks } from '../../data/unlocked-links';
import { checkPassword, hashPassword, PARTICIPANT_PASSWORD_MIN_LENGTH } from '../../domain/participant-password';

type Phase = 'loading' | 'not-found' | 'load-error' | 'create' | 'enter' | 'unlocked';

@Component({
    selector: 'app-link-page',
    imports: [FormsModule, RouterLink],
    templateUrl: './link.page.html',
})
export class LinkPage implements OnInit {
    private readonly links = inject(Links);
    private readonly unlocked = inject(UnlockedLinks);
    private readonly destroyRef = inject(DestroyRef);

    readonly token = input.required<string>();

    protected readonly passwordMinLength = PARTICIPANT_PASSWORD_MIN_LENGTH;
    protected readonly wishMaxLength = WISH_MAX_LENGTH;
    protected readonly phase = signal<Phase>('loading');
    protected readonly link = signal<ParticipantLink | null>(null);
    protected readonly password = signal('');
    protected readonly showPassword = signal(false);
    protected readonly busy = signal(false);
    protected readonly error = signal<string | null>(null);

    // Hidden until tapped, every time the page opens: the phone may be shared, as with the daughter who keeps her
    // mother's link.
    protected readonly revealed = signal(false);
    protected readonly receiverWish = signal<string | null>(null);
    protected readonly wish = signal('');
    protected readonly savedWish = signal('');
    protected readonly wishState = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
    protected readonly wishChanged = computed(() => this.wish().trim() !== this.savedWish().trim());

    private stopWatchingReceiverWish?: () => void;

    async ngOnInit(): Promise<void> {
        this.destroyRef.onDestroy(() => this.stopWatchingReceiverWish?.());
        try {
            const link = await this.links.get(this.token());
            this.link.set(link);
            if (!link) {
                this.phase.set('not-found');
            } else if (!link.password) {
                this.phase.set('create');
            } else if (this.unlocked.isUnlocked(link.token, link.password.hash)) {
                await this.unlock(link);
            } else {
                this.phase.set('enter');
            }
        } catch (error) {
            console.error(error);
            this.phase.set('load-error');
        }
    }

    protected async createPassword(): Promise<void> {
        const link = this.link();
        this.error.set(null);
        if (!link || this.busy()) {
            return;
        }
        if (this.password().length < PARTICIPANT_PASSWORD_MIN_LENGTH) {
            this.error.set(`A senha precisa ter pelo menos ${PARTICIPANT_PASSWORD_MIN_LENGTH} caracteres.`);
            return;
        }
        this.busy.set(true);
        try {
            const password = await hashPassword(this.password());
            await this.links.createPassword(link, password);
            await this.unlock({ ...link, password, viewed: true });
        } catch (error) {
            console.error(error);
            this.error.set('Não foi possível criar a senha. Recarregue a página e tente de novo.');
        } finally {
            this.busy.set(false);
        }
    }

    protected async enter(): Promise<void> {
        const link = this.link();
        this.error.set(null);
        if (!link?.password || this.busy()) {
            return;
        }
        this.busy.set(true);
        try {
            if (await checkPassword(this.password(), link.password)) {
                await this.unlock(link);
            } else {
                this.error.set('Senha incorreta.');
            }
        } finally {
            this.busy.set(false);
        }
    }

    protected async saveWish(): Promise<void> {
        const link = this.link();
        if (!link) {
            return;
        }
        const text = this.wish().trim();
        this.wishState.set('saving');
        try {
            await this.links.saveWish(link.wishId, text);
            this.savedWish.set(text);
            this.wish.set(text);
            this.wishState.set('saved');
        } catch (error) {
            console.error(error);
            this.wishState.set('error');
        }
    }

    protected onWishInput(text: string): void {
        this.wish.set(text);
        if (this.wishState() !== 'saving') {
            this.wishState.set('idle');
        }
    }

    protected forgetOnThisDevice(): void {
        this.unlocked.forget(this.token());
        this.stopWatchingReceiverWish?.();
        this.password.set('');
        this.phase.set('enter');
    }

    private async unlock(link: ParticipantLink): Promise<void> {
        if (!link.password) {
            return;
        }
        this.link.set(link);
        this.unlocked.remember({
            token: link.token,
            participantName: link.participantName,
            groupName: link.groupName,
            passwordHash: link.password.hash,
        });
        if (!link.viewed) {
            this.links.markViewed(link).catch((error) => console.error(error));
        }
        const wish = await this.links.getWish(link.wishId);
        this.wish.set(wish);
        this.savedWish.set(wish);
        this.stopWatchingReceiverWish = this.links.watchWish(
            link.receiverWishId,
            (text) => this.receiverWish.set(text.trim()),
            (error) => console.error(error),
        );
        this.password.set('');
        this.phase.set('unlocked');
    }
}
