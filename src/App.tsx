import { useCallback, useState } from 'react';
import {
  CreditCard,
  Home,
  Route as RouteIcon,
  Settings as SettingsIcon,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './store/AppContext';
import { Spinner, cn } from './components/ui';
import { LoginScreen } from './screens/LoginScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { ClientsScreen } from './screens/ClientsScreen';
import { LoansScreen } from './screens/LoansScreen';
import { PaymentsScreen } from './screens/PaymentsScreen';
import { RoutesScreen } from './screens/RoutesScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ReportModal } from './screens/ReportModal';
import type { ReportPeriod } from './lib/report';

type Tab = 'inicio' | 'clientes' | 'prestamos' | 'cobros' | 'rutas' | 'ajustes';

const TABS: { value: Tab; label: string; title: string; icon: LucideIcon }[] = [
  { value: 'inicio', label: 'Inicio', title: 'Resumen general', icon: Home },
  { value: 'clientes', label: 'Clientes', title: 'Directorio y expedientes', icon: Users },
  { value: 'prestamos', label: 'Créditos', title: 'Créditos y cobranza', icon: CreditCard },
  { value: 'cobros', label: 'Cobros', title: 'Historial de cobros', icon: Wallet },
  { value: 'rutas', label: 'Rutas', title: 'Rutas de cobranza', icon: RouteIcon },
  { value: 'ajustes', label: 'Ajustes', title: 'Configuración', icon: SettingsIcon },
];

export default function App() {
  const { loaded, sessionChecked, user } = useApp();

  if (!loaded || !sessionChecked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-lightbg">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-electric to-turquoise text-3xl font-black text-white shadow-fab">
          C
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-muted">
          <Spinner className="h-4 w-4 text-electric" /> Cargando Cobra Pro…
        </div>
      </div>
    );
  }

  if (!user) return <LoginScreen />;

  return <MainShell />;
}

function MainShell() {
  const { user, data } = useApp();
  const [tab, setTab] = useState<Tab>('inicio');
  const [pendingLoanClientId, setPendingLoanClientId] = useState<string | null>(null);
  const [pendingLoanId, setPendingLoanId] = useState<string | null>(null);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod | null>(null);

  const goClients = useCallback(() => setTab('clientes'), []);
  const goLoans = useCallback(() => setTab('prestamos'), []);

  const requestLoan = useCallback((clientId: string) => {
    setPendingLoanClientId(clientId);
    setPendingLoanId(null);
    setTab('prestamos');
  }, []);

  const openLoan = useCallback((loanId: string) => {
    setPendingLoanId(loanId);
    setPendingLoanClientId(null);
    setTab('prestamos');
  }, []);

  const consumeClient = useCallback(() => setPendingLoanClientId(null), []);
  const consumeLoan = useCallback(() => setPendingLoanId(null), []);
  const openReport = useCallback((preset: 'day' | 'week') => setReportPeriod(preset), []);
  const openReportDefault = useCallback(() => setReportPeriod('day'), []);

  const currentTab = TABS.find((t) => t.value === tab) ?? TABS[0];

  return (
    <div className="min-h-screen bg-lightbg">
      <header className="safe-top sticky top-0 z-30 border-b border-outline/50 bg-lightbg/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {data.settings.businessLogo ? (
              <img
                src={data.settings.businessLogo}
                alt="Logo"
                className="h-9 w-9 shrink-0 rounded-xl border border-outline/70 bg-white object-contain p-0.5 shadow-sm"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-electric to-turquoise text-base font-black text-white shadow-sm">
                C
              </span>
            )}
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-extrabold tracking-tight text-ink">
                {data.settings.businessName.trim() || 'Cobra Pro'}
              </p>
              <p className="truncate text-[11px] text-muted">{currentTab.title}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-outline bg-white px-2.5 py-1 text-xs font-semibold text-ink">
            <User className="h-3.5 w-3.5 text-electric" />
            <span className="max-w-[110px] truncate">{user}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-nav pt-4">
        {tab === 'inicio' && (
          <DashboardScreen
            onGoClients={goClients}
            onGoLoans={goLoans}
            onOpenLoan={openLoan}
            onOpenReport={openReport}
          />
        )}
        {tab === 'clientes' && (
          <ClientsScreen onRequestLoan={requestLoan} onOpenLoan={openLoan} />
        )}
        {tab === 'prestamos' && (
          <LoansScreen
            pendingLoanClientId={pendingLoanClientId}
            onConsumePendingClient={consumeClient}
            pendingLoanId={pendingLoanId}
            onConsumePendingLoan={consumeLoan}
            onGoClients={goClients}
          />
        )}
        {tab === 'cobros' && (
          <PaymentsScreen onOpenLoan={openLoan} onOpenReport={openReportDefault} />
        )}
        {tab === 'rutas' && <RoutesScreen />}
        {tab === 'ajustes' && <SettingsScreen />}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-outline/70 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-stretch justify-around px-1 pb-1 pt-1.5">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setTab(item.value)}
                className={cn(
                  'flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[10px] font-semibold transition-[transform,color] duration-150 ease-out active:scale-95',
                  active ? 'text-electric' : 'text-muted hover:text-ink',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-10 items-center justify-center rounded-full transition-colors duration-150',
                    active ? 'bg-primarycontainer' : 'bg-transparent',
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {reportPeriod && (
        <ReportModal initialPeriod={reportPeriod} onClose={() => setReportPeriod(null)} />
      )}
    </div>
  );
}
