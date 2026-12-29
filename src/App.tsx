/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense } from 'react';
import { AppShell } from './components/AppShell';
import { MatchONProvider, useMatchON } from './context/MatchONContext';

const SponsorsPage = lazy(() => import('./pages/SponsorsPage').then((m) => ({ default: m.SponsorsPage })));
const ModelsPage = lazy(() => import('./pages/ModelsPage').then((m) => ({ default: m.ModelsPage })));
const AthletesPage = lazy(() => import('./pages/AthletesPage').then((m) => ({ default: m.AthletesPage })));
const BracketsPage = lazy(() => import('./pages/BracketsPage').then((m) => ({ default: m.BracketsPage })));
const CourtsPage = lazy(() => import('./pages/CourtsPage').then((m) => ({ default: m.CourtsPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const LiveScorePage = lazy(() => import('./pages/LiveScorePage').then((m) => ({ default: m.LiveScorePage })));
const SchedulePage = lazy(() => import('./pages/SchedulePage').then((m) => ({ default: m.SchedulePage })));
const DbInfoPage = lazy(() => import('./pages/DbInfoPage').then((m) => ({ default: m.DbInfoPage })));
const PostersPage = lazy(() => import('./pages/PostersPage').then((m) => ({ default: m.PostersPage })));
const RankingPage = lazy(() => import('./pages/RankingPage').then((m) => ({ default: m.RankingPage })));
const SiteHomePage = lazy(() => import('./pages/SiteHomePage').then((m) => ({ default: m.SiteHomePage })));
const MePage = lazy(() => import('./pages/MePage').then((m) => ({ default: m.MePage })));
const TournamentHomePage = lazy(() => import('./pages/TournamentHomePage').then((m) => ({ default: m.TournamentHomePage })));
const TournamentsPage = lazy(() => import('./pages/TournamentsPage').then((m) => ({ default: m.TournamentsPage })));
const MyRegistrationsPage = lazy(() => import('./pages/MyRegistrationsPage').then((m) => ({ default: m.MyRegistrationsPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ReportsPage = lazy(() => import('./pages/SecondaryPages').then((m) => ({ default: m.ReportsPage })));
const ResultsPage = lazy(() => import('./pages/SecondaryPages').then((m) => ({ default: m.ResultsPage })));
const RulesStaffPage = lazy(() => import('./pages/SecondaryPages').then((m) => ({ default: m.RulesStaffPage })));
const SettingsPage = lazy(() => import('./pages/SecondaryPages').then((m) => ({ default: m.SettingsPage })));
const PermissionsPage = lazy(() => import('./pages/PermissionsPage').then((m) => ({ default: m.PermissionsPage })));
const StaffPage = lazy(() => import('./pages/SecondaryPages').then((m) => ({ default: m.StaffPage })));

// เริ่มดาวน์โหลดหน้าแรกคู่ขนานกับการโหลดข้อมูล (ไม่รอข้อมูลเสร็จก่อน) และหน้าอื่นตอนว่าง
void import('./pages/SiteHomePage');
void import('./pages/TournamentHomePage');
if (typeof window !== 'undefined') {
  const idle = (window as any).requestIdleCallback || ((f: () => void) => setTimeout(f, 1500));
  idle(() => {
    void import('./pages/TournamentsPage');
    void import('./pages/RegisterPage');
    void import('./pages/BracketsPage');
    void import('./pages/LiveScorePage');
  });
}

const Fallback = () => (
  <div role="status" className="space-y-3 p-4 motion-safe:animate-pulse">
    <span className="sr-only">กำลังโหลดข้อมูล…</span>
    <div className="h-5 w-2/5 rounded-lg bg-slate-200" />
    <div className="h-24 rounded-2xl bg-slate-100" />
  </div>
);

function RouteSwitch() {
  const { route, loading, loadFailed, reload, isAdmin, profile } = useMatchON();
  if (loadFailed && loading) return <div className="p-10 text-center text-sm">โหลดข้อมูลไม่สำเร็จ <button type="button" className="font-bold text-blue-700" onClick={() => void reload()}>ลองอีกครั้ง</button></div>;
  if (loading) return <Fallback />;

  switch (route) {
    case 'dashboard':
      return isAdmin ? <DashboardPage /> : <TournamentHomePage />;
    case 'tournaments':
      return <TournamentsPage key={`list:${profile?.id || 'guest'}`} />;
    case 'register':
      return <RegisterPage />;
    case 'my':
      return <MyRegistrationsPage />;
    case 'athletes':
      return <AthletesPage />;
    case 'sponsors':
      return <SponsorsPage />;
    case 'models':
      return <ModelsPage />;
    case 'brackets':
      return <BracketsPage />;
    case 'schedule':
      return <SchedulePage />;
    case 'courts':
      return <CourtsPage />;
    case 'live':
      return <LiveScorePage />;
    case 'staff':
      return <StaffPage />;
    case 'dbinfo':
      return <DbInfoPage />;
    case 'perms':
      return <PermissionsPage />;
    case 'rules':
      return <RulesStaffPage />;
    case 'results':
      return <ResultsPage />;
    case 'reports':
      return <ReportsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'mine':
      return <TournamentsPage key={route} mode="mine" />;
    case 'cats':
      return <TournamentsPage key={route} mode="cats" />;
    case 'info':
      return <TournamentsPage key={route} mode="info" />;
    case 'home':
      return <TournamentHomePage />;
    case 'me':
      return <MePage />;
    case 'ranking':
      return <RankingPage key={profile?.id} />;
    case 'posters':
      return <PostersPage key={profile?.id} />;
    case 'site':
      return <SiteHomePage />;
    case 'roster':
      return <AthletesPage />;
    default:
      return isAdmin ? <DashboardPage /> : <TournamentHomePage />;
  }
}

export default function App() {
  return (
    <MatchONProvider>
      <AppShell>
        <Suspense fallback={<Fallback />}>
          <RouteSwitch />
        </Suspense>
      </AppShell>
    </MatchONProvider>
  );
}
