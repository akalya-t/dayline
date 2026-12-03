/**
 * Demo accounts, available only when VITE_DEMO_MODE=true.
 * The ids are not UUIDs, so Postgres would reject them even if one ever got there.
 */
export interface DemoUser {
  id: string;
  email: string;
  name: string;
  business_name: string;
  label: string;
}

export const DEMO_USERS: Record<1 | 2 | 3, DemoUser> = {
  1: { id: 'demo-owner', email: 'owner@dayline.local', name: 'Nila Raman', business_name: 'Harbour Street Studio', label: 'Owner' },
  2: { id: 'demo-sales', email: 'sales@dayline.local', name: 'Kavin Joseph', business_name: 'Field and Fern Supply', label: 'Sales' },
  3: { id: 'demo-admin', email: 'admin@dayline.local', name: 'Dayline Admin', business_name: 'Dayline', label: 'Admin' },
};

export const isDemoId = (id: string) => id.startsWith('demo-');
export const DEMO_ADMIN_ID = DEMO_USERS[3].id;
