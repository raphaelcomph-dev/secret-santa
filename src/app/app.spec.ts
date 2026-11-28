import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AdminSession } from './data/admin-session';

describe('App', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [App],
            providers: [provideRouter(routes), { provide: AdminSession, useValue: { code: signal(null), leave: async () => undefined } }],
        }).compileComponents();
    });

    it('renders the router outlet', () => {
        const fixture = TestBed.createComponent(App);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('router-outlet')).toBeTruthy();
    });
});
