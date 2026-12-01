import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    loadComponent: () => import('./pages/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'acesso-negado',
    loadComponent: () =>
      import('./pages/acesso-negado.component').then((m) => m.AcessoNegadoComponent)
  },
  {
    path: 'verificar-poc',
    loadComponent: () =>
      import('./pages/verificar-poc.component').then((m) => m.VerificarPocComponent)
  },
  {
    path: 'verificar-poc/:codigo',
    loadComponent: () =>
      import('./pages/verificar-poc.component').then((m) => m.VerificarPocComponent)
  },
  {
    path: 'startup/dashboard',
    loadComponent: () =>
      import('./pages/dashboard-startup.component').then((m) => m.DashboardStartupComponent),
    canActivate: [roleGuard(['STARTUP'])]
  },
  {
    path: 'startup/proposta/:desafioId',
    loadComponent: () =>
      import('./pages/proposta-poc.component').then((m) => m.PropostaPocComponent),
    canActivate: [roleGuard(['STARTUP'])]
  },
  {
    path: 'pocs',
    loadComponent: () =>
      import('./pages/pocs-trajetoria.component').then((m) => m.PocsTrajetoriaComponent),
    canActivate: [authGuard]
  },
  {
    path: 'perfil',
    loadComponent: () => import('./pages/perfil.component').then((m) => m.PerfilComponent),
    canActivate: [authGuard]
  },
  {
    path: 'ambiente/dashboard',
    loadComponent: () =>
      import('./pages/dashboard-ambiente.component').then((m) => m.DashboardAmbienteComponent),
    canActivate: [roleGuard(['AMBIENTE_VALIDACAO'])]
  },
  {
    path: 'admin',
    loadComponent: () => import('./pages/admin.component').then((m) => m.AdminComponent),
    canActivate: [roleGuard(['ADMIN'])]
  },
  { path: '**', redirectTo: 'login' }
];
