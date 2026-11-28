import { Component, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { AdminSession } from '../../data/admin-session';
import { Group, Groups, LinkState } from '../../data/groups';
import { RememberedGroups } from '../../data/remembered-groups';
import { AccessPanel } from './access-panel';
import { DraftSection } from './draft-section';
import { DrawnSection } from './drawn-section';

@Component({
    selector: 'app-group-page',
    imports: [AccessPanel, DraftSection, DrawnSection],
    templateUrl: './group.page.html',
})
export class GroupPage implements OnInit {
    private readonly groups = inject(Groups);
    private readonly session = inject(AdminSession);
    private readonly remembered = inject(RememberedGroups);
    private readonly destroyRef = inject(DestroyRef);

    readonly code = input.required<string>();

    protected readonly group = signal<Group | null | undefined>(undefined);
    protected readonly links = signal<Map<string, LinkState> | null>(null);
    protected readonly wishes = signal<Map<string, boolean> | null>(null);
    protected readonly error = signal(false);
    protected readonly adminPassword = signal<string | null>(null);
    protected readonly accessOpen = signal(false);

    ngOnInit(): void {
        this.adminPassword.set(this.session.passwordFor(this.code()));
        this.openAccessIfJustCreated();
        const onError = (error: Error) => {
            console.error(error);
            this.error.set(true);
        };
        const unsubscribes = [
            this.groups.watch(
                this.code(),
                (group) => {
                    this.group.set(group);
                    if (group) {
                        this.remembered.remember({ code: this.code(), name: group.name });
                    }
                },
                onError,
            ),
            this.groups.watchLinks(this.code(), (links) => this.links.set(links), onError),
            this.groups.watchWishes(this.code(), (wishes) => this.wishes.set(wishes), onError),
        ];
        this.destroyRef.onDestroy(() => unsubscribes.forEach((unsubscribe) => unsubscribe()));
    }

    // Right after creating the group, the access panel opens by itself, once: the flag is removed from the history
    // entry so a reload or going back does not open it again.
    private openAccessIfJustCreated(): void {
        const state: unknown = history.state;
        if ((state as { justCreated?: unknown } | null)?.justCreated === true) {
            this.accessOpen.set(true);
            history.replaceState({ ...(state as object), justCreated: undefined }, '');
        }
    }
}
