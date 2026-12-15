export interface Listing {
  id: number;
  created_at?: string;
  direction?: string;
  post_type?: string;
  travel_date?: string;
  price?: number | null;
  phone?: string | null;
  seats_or_cargo?: string | null;
  location?: string | null;
  description?: string | null;
  report_count?: number | null;
}

export function isListingVisible(row: Listing): boolean {
  return (row.report_count ?? 0) < 3;
}
