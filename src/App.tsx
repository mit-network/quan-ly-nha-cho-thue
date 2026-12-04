import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { RoomsView } from './components/RoomsView';
import { BillingView } from './components/BillingView';
import { ContractsView } from './components/ContractsView';
import { TenantsView } from './components/TenantsView';
import { SettingsView } from './components/SettingsView';

const AppRouter: React.FC = () => {
  const { activeTab } = useApp();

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
