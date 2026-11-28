import { InjectionToken, Provider } from '@angular/core';
import { FirebaseApp, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, Firestore, getFirestore } from 'firebase/firestore';
import { environment } from '../../environments/environment';

const FIREBASE_APP = new InjectionToken<FirebaseApp>('Firebase app');
export const AUTH = new InjectionToken<Auth>('Firebase Auth');
export const FIRESTORE = new InjectionToken<Firestore>('Firestore');

// The emulator host follows the page, so a phone on the same network can open the dev server.
export function provideFirebase(): Provider[] {
    return [
        { provide: FIREBASE_APP, useFactory: () => initializeApp(environment.firebase) },
        {
            provide: AUTH,
            deps: [FIREBASE_APP],
            useFactory: (app: FirebaseApp) => {
                const auth = getAuth(app);
                if (environment.useEmulators) {
                    connectAuthEmulator(auth, `http://${location.hostname}:9199`, { disableWarnings: true });
                }
                return auth;
            },
        },
        {
            provide: FIRESTORE,
            deps: [FIREBASE_APP],
            useFactory: (app: FirebaseApp) => {
                const db = getFirestore(app, environment.firestoreDatabase);
                if (environment.useEmulators) {
                    connectFirestoreEmulator(db, location.hostname, 8180);
                }
                return db;
            },
        },
    ];
}
