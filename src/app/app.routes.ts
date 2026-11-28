import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AdminSession } from './data/admin-session';
import { CreateGroupPage } from './pages/create-group/create-group.page';
import { EnterGroupPage } from './pages/enter-group/enter-group.page';
import { GroupPage } from './pages/group/group.page';
import { HomePage } from './pages/home/home.page';
import { LinkPage } from './pages/link/link.page';

const signedInAsGroupAdmin: CanActivateFn = async (route) => {
    const session = inject(AdminSession);
    const router = inject(Router);
    const code = route.paramMap.get('code');
    return (await session.signedInCode()) === code ? true : router.createUrlTree(['/entrar'], { queryParams: { codigo: code } });
};

export const routes: Routes = [
    { path: '', component: HomePage },
    { path: 'criar', component: CreateGroupPage },
    { path: 'entrar', component: EnterGroupPage },
    { path: 'grupo/:code', component: GroupPage, canActivate: [signedInAsGroupAdmin] },
    { path: 'amigo/:token', component: LinkPage },
    { path: '**', redirectTo: '' },
];
