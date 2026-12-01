export interface GlobalFilterState {
  start_date: string;
  end_date: string;
  category: string;
  brand: string;
  location: string;
  payment_method: string;
  delivery_status: string;
  search: string;
}

export interface MetaInfo {
  dataset_name: string;
  total_columns: number;
  total_rows: number;
  min_date: string;
  max_date: string;
  unique_users: number;
  unique_products: number;
  unique_sellers: number;
  filters: {
    categories: string[];
    brands: string[];
    locations: string[];
    payment_methods: string[];
    delivery_statuses: string[];
    devices: string[];
  };
}

export type PageId =
  | 'overview'
  | 'historical'
  | 'products'
  | 'customers'
  | 'pricing'
  | 'sellers'
  | 'delivery'
  | 'geography'
  | 'payments'
  | 'explorer'
  | 'cleaning';
