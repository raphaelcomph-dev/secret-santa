import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RememberedGroups } from '../../data/remembered-groups';
import { UnlockedLinks } from '../../data/unlocked-links';

@Component({
    selector: 'app-home-page',
    imports: [RouterLink],
    templateUrl: './home.page.html',
})
export class HomePage {
    protected readonly remembered = inject(RememberedGroups).groups;
    protected readonly unlocked = inject(UnlockedLinks).links;
}
