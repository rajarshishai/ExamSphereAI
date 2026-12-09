import { Routes, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './core/services/auth.service/auth.service';
import { authGuard, guestGuard, adminGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Public Landing / Discovery Routes
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    title: 'Dashboard | ExamSphere AI',
    loadComponent: () => import('./src/component/dashboard/dashboard').then(m => m.Dashboard)
  },
  {
    path: 'explore-exams',
    title: 'Explore Exams | ExamSphere AI',
    loadComponent: () => import('./src/Pages/explore-exams/explore-exams').then(m => m.ExploreExams)
  },
  {
    path: 'about',
    title: 'About Us | ExamSphere AI',
    loadComponent: () => import('./src/component/about/about').then(m => m.About)
  },
  {
    path: 'contact',
    title: 'Contact Support | ExamSphere AI',
    loadComponent: () => import('./src/component/contact/contact').then(m => m.Contact)
  },
  {
    path: 'features',
    title: 'Platform Features | ExamSphere AI',
    loadComponent: () => import('./src/component/features/features').then(m => m.Features)
  },
  {
    path: 'resources',
    title: 'Study Resources | ExamSphere AI',
    loadComponent: () => import('./src/component/resources/resources').then(m => m.Resources)
  },
  {
    path: 'social-impact',
    title: 'Social Impact & Community | ExamSphere AI',
    loadComponent: () => import('./src/Pages/social-impact/social-impact').then(m => m.SocialImpact)
  },

  // Interactive Learning Tools (Public Preview & Practice)
  {
    path: 'ai-mentor',
    title: 'AI Mentor | ExamSphere AI',
    loadComponent: () => import('./src/Pages/ai-mentor/ai-mentor').then(m => m.AiMentor)
  },
  {
    path: 'mock-tests',
    title: 'Mock Tests | ExamSphere AI',
    loadComponent: () => import('./src/Pages/mock-tests/mock-tests').then(m => m.MockTests)
  },
  {
    path: 'pyq-bank',
    title: 'PYQ Question Bank | ExamSphere AI',
    loadComponent: () => import('./src/Pages/pyq-bank/pyq-bank').then(m => m.PyqBank)
  },

  // Protected Student Preparation Workspace (Requires Authentication)
  {
    path: 'preparation',
    title: 'Preparation Workspace | ExamSphere AI',
    canActivate: [authGuard],
    loadComponent: () => import('./src/Pages/preparation/preparation').then(m => m.Preparation)
  },
  {
    path: 'preparation/:slug',
    title: 'Preparation Workspace | ExamSphere AI',
    canActivate: [authGuard],
    loadComponent: () => import('./src/Pages/preparation/preparation').then(m => m.Preparation)
  },
  {
    path: 'study-planner',
    title: 'Study Planner | ExamSphere AI',
    canActivate: [authGuard],
    loadComponent: () => import('./src/Pages/study-planner/study-planner').then(m => m.StudyPlanner)
  },
  {
    path: 'profile',
    title: 'My Profile | ExamSphere AI',
    canActivate: [authGuard],
    loadComponent: () => import('./src/Pages/profile/profile').then(m => m.Profile)
  },
  {
    path: 'activities',
    title: 'My Activities | ExamSphere AI',
    canActivate: [authGuard],
    loadComponent: () => import('./src/Pages/activities/activities').then(m => m.Activities)
  },
  {
    path: 'performance',
    title: 'My Performance Heatmap | ExamSphere AI',
    canActivate: [authGuard],
    loadComponent: () => import('./src/Pages/performance/performance').then(m => m.Performance)
  },

  // Administrator Management Portal
  {
    path: 'admin',
    title: 'Admin Command Center | ExamSphere AI',
    canActivate: [adminGuard],
    loadComponent: () => import('./src/Pages/admin/admin').then(m => m.AdminComponent)
  },

  // Authentication Routes (Guest Only)
  {
    path: 'auth',
    title: 'Sign In / Register | ExamSphere AI',
    canActivate: [guestGuard],
    loadComponent: () => import('./src/Pages/auth/auth').then(m => m.Auth)
  },
  {
    path: 'login',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'register',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'auth/verify-otp',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'auth/forgot-password',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'auth/reset-password',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'auth/complete-profile',
    redirectTo: 'profile',
    pathMatch: 'full'
  },
  {
    path: 'auth/account-locked',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'unauthorized',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'session-expired',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: 'logout',
    canActivate: [() => {
      const auth = inject(AuthService);
      const router = inject(Router);
      auth.logout();
      return router.createUrlTree(['/auth']);
    }],
    loadComponent: () => import('./src/Pages/auth/auth').then(m => m.Auth)
  },
  {
    path: 'terms',
    loadComponent: () => import('./src/component/about/about').then(m => m.About)
  },
  {
    path: 'privacy-policy',
    loadComponent: () => import('./src/component/about/about').then(m => m.About)
  },

  // Lazy-loaded Feature Modules
  {
    path: 'syllabus',
    loadChildren: () =>
      import('./features/syllabus/syllabus.routes').then(m => m.SYLLABUS_ROUTES)
  },

  // Fallback Wildcard
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
