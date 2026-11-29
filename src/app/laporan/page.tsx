import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getRealLetters } from '@/lib/letters';
import SipasdApp from '@/components/SipasdApp';
import { demoUsers } from '@/data/users';

export const dynamic = 'force-dynamic';

export default async function LaporanRoute() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  // Otorisasi Laporan Eksekutif: Developer, Administrator IT, dan Pimpinan (Kadispora)
  const canAccessReports =
    session.username === 'developer' ||
    session.username === 'admin' ||
    session.role === 'PIMPINAN';
  if (!canAccessReports) {
    redirect('/dashboard');
  }

  const letters = await getRealLetters();
  const user = demoUsers.find((u) => u.username === session.username) || {
    username: session.username,
    name: session.namaLengkap,
    role: session.jabatan,
    label: session.role,
    initials: session.namaLengkap.slice(0, 2).toUpperCase(),
  };

  return (
    <SipasdApp
      initialLetters={letters}
      initialUser={user}
      initialPage="reports"
      isAuthenticated={true}
      allowDemoLogin={process.env.ALLOW_DEMO_LOGIN === 'true'}
    />
  );
}
