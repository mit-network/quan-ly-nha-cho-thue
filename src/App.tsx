import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { RoomsView } from './components/RoomsView';
import { BillingView } from './components/BillingView';
import { ContractsView } from './components/ContractsView';
import { TenantsView } from './components/TenantsView';
import { SettingsView } from './components/SettingsView';

const LockScreen: React.FC = () => {
  const { unlockApp } = useApp();
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase) return;
    setLoading(true);
    setError('');
    try {
      await unlockApp(passphrase);
    } catch {
      setError('Sai mật khẩu giải mã dữ liệu. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-900 text-lg leading-tight">MIT — Khóa bảo mật</h1>
            <p className="text-xs text-slate-500">Dữ liệu được mã hóa AES-256-GCM</p>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Nhập mật khẩu giải mã
          </label>
          <input
            type="password"
            autoFocus
            required
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Mật khẩu bảo mật của bạn..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          {error && <p className="text-xs text-rose-600 font-semibold mt-1.5">{error}</p>}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Đang giải mã...' : 'Mở khóa hệ thống'}
        </button>
      </form>
    </div>
  );
};

const AppRouter: React.FC = () => {
  const { activeTab, isLocked } = useApp();

  if (isLocked) return <LockScreen />;

  return (
    <Layout>
      {activeTab === 'dashboard' && <DashboardView />}
      {activeTab === 'rooms' && <RoomsView />}
      {activeTab === 'billing' && <BillingView />}
      {activeTab === 'contracts' && <ContractsView />}
      {activeTab === 'tenants' && <TenantsView />}
      {activeTab === 'settings' && <SettingsView />}
    </Layout>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}

export default App;
