export type AuthUser = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
};

export type Office = {
  id: number;
  name: string;
  city: string;
};

export type Mechanic = {
  id: number;
  name: string;
  certification_number: string;
  active: boolean;
};

export type Vehicle = {
  id: number;
  vin: string;
  license_plate: string;
  make: string;
  model: string;
  year: number;
  office: number;
  active: boolean;
};

export type MaintenanceRecord = {
  id: number;
  vehicle: number;
  mechanic: number;
  maintenance_date: string;
  maintenance_type: string;
  cost: string;
  notes: string;
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type OfficeSummary = {
  name: string;
  city: string;
  active_vehicle_count: number;
  maintenance_cost_last_year: string;
  last_maintenance: string | null;
};

export type MechanicWorkload = {
  name: string;
  maintenance_count_current_year: number;
  total_maintenance_cost_current_year: string;
};

export type MaintenanceHistoryItem = {
  id: number;
  maintenance_date: string;
  maintenance_type: string;
  cost: string;
  notes: string;
  mechanic: Mechanic;
};

export type VehicleDetail = {
  id: number;
  vin: string;
  license_plate: string;
  make: string;
  model: string;
  year: number;
  active: boolean;
  office: Office;
  maintenance_history: MaintenanceHistoryItem[];
};

export type VehicleNeedingMaintenance = Vehicle & {
  last_maintenance: string | null;
};

export type VehicleSearchParams = {
  office?: string;
  active?: string;
  make?: string;
  model?: string;
  maintenance_date_from?: string;
  maintenance_date_to?: string;
  mechanic_certification_number?: string;
  page?: string;
};

export type DuplicateCheckResult = {
  conflicts: Array<'vin' | 'license_plate'>;
};
