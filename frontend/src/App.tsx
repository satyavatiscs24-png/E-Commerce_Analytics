import { useEffect, useState } from 'react';
import { apiGet } from './api/client';
import { GlobalFilterState, MetaInfo, PageId } from './types/analytics';
import { Layout } from './components/Layout';
import { OverviewPage } from './pages/OverviewPage';
import { HistoricalPage } from './pages/HistoricalPage';
import { ProductsPage } from './pages/ProductsPage';
import { CustomersPage } from './pages/CustomersPage';
import { PricingPage } from './pages/PricingPage';
import { SellersPage } from './pages/SellersPage';
import { DeliveryPage } from './pages/DeliveryPage';
import { GeographyPage } from './pages/GeographyPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { CleaningStudioPage } from './pages/CleaningStudioPage';

const EMPTY_FILTERS: GlobalFilterState = {
  start_date: '',
  end_date: '',
  category: '',
  brand: '',
  location: '',
  payment_method: '',
  delivery_status: '',
  search: '',
};

export function App() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [filters, setFilters] = useState<GlobalFilterState>(EMPTY_FILTERS);
  const [meta, setMeta] = useState<MetaInfo | null>(null);

  useEffect(() => {
    apiGet<MetaInfo>('/api/meta/info')
      .then(setMeta)
      .catch((err) => console.error('Failed to load dataset metadata:', err));
  }, []);

  const handleFilterChange = (patch: Partial<GlobalFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setFilters(EMPTY_FILTERS);
  };

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage filters={filters} />;
      case 'historical':
        return <HistoricalPage filters={filters} />;
      case 'products':
        return <ProductsPage filters={filters} />;
      case 'customers':
        return <CustomersPage filters={filters} />;
      case 'pricing':
        return <PricingPage filters={filters} />;
      case 'sellers':
        return <SellersPage filters={filters} />;
      case 'delivery':
        return <DeliveryPage filters={filters} />;
      case 'geography':
        return <GeographyPage filters={filters} />;
      case 'payments':
        return <PaymentsPage filters={filters} />;
      case 'explorer':
        return <ExplorerPage filters={filters} />;
      case 'cleaning':
        return <CleaningStudioPage />;
    }
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      filters={filters}
      onFilterChange={handleFilterChange}
      onResetFilters={handleResetFilters}
      meta={meta}
    >
      {renderPage()}
    </Layout>
  );
}

export default App;
