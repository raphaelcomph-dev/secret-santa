import { Injectable, signal } from '@angular/core';

export interface UnlockedLink {
    token: string;
    participantName: string;
    groupName: string;
    // Ties the unlock to the current password: after the admin asks for a new one, this device asks again.
    passwordHash: string;
}

const KEY = 'secret-santa.unlocked-links';

// Keeps no password, only what lets this device skip asking for it again. Storage may be blocked or wiped; then the
// link just asks for the password.
@Injectable({ providedIn: 'root' })
export class UnlockedLinks {
    readonly links = signal<UnlockedLink[]>(read());

    isUnlocked(token: string, passwordHash: string): boolean {
        return this.links().some((link) => link.token === token && link.passwordHash === passwordHash);
    }

    remember(link: UnlockedLink): void {
        this.save([link, ...this.links().filter((other) => other.token !== link.token)]);
    }

    forget(token: string): void {
        this.save(this.links().filter((link) => link.token !== token));
    }

    private save(links: UnlockedLink[]): void {
        this.links.set(links);
        try {
            localStorage.setItem(KEY, JSON.stringify(links));
        } catch {
            // Nothing to do: the device will ask for the password again after a reload.
        }
    }
}

function read(): UnlockedLink[] {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        return Array.isArray(parsed)
            ? parsed.filter((item): item is UnlockedLink => typeof item?.token === 'string' && typeof item?.passwordHash === 'string')
            : [];
    } catch {
        return [];
    }
}
