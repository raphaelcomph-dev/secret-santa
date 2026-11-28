import { Injectable, signal } from '@angular/core';

export interface RememberedGroup {
    code: string;
    name: string;
}

const KEY = 'secret-santa.admin-groups';

// Only a convenience to fill in the code; storage may be blocked or wiped, and the app works without it.
@Injectable({ providedIn: 'root' })
export class RememberedGroups {
    readonly groups = signal<RememberedGroup[]>(read());

    remember(group: RememberedGroup): void {
        this.save([group, ...this.groups().filter((other) => other.code !== group.code)]);
    }

    forget(code: string): void {
        this.save(this.groups().filter((group) => group.code !== code));
    }

    private save(groups: RememberedGroup[]): void {
        this.groups.set(groups);
        try {
            localStorage.setItem(KEY, JSON.stringify(groups));
        } catch {
            // Nothing to do: the list just will not survive a reload.
        }
    }
}

function read(): RememberedGroup[] {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        return Array.isArray(parsed) ? parsed.filter((item): item is RememberedGroup => typeof item?.code === 'string') : [];
    } catch {
        return [];
    }
}
