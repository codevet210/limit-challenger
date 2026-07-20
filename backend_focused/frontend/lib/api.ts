import { apiClient } from './api-client';
import type {
  AuthUser,
  DuplicateCheckResult,
  Mechanic,
  MechanicWorkload,
  Office,
  OfficeSummary,
  Paginated,
  Vehicle,
  VehicleDetail,
  VehicleNeedingMaintenance,
  VehicleSearchParams,
} from './types';

function toQuery(params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      search.set(key, value);
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  login: async (username: string, password: string) => {
    const { data } = await apiClient.post<{ access: string; refresh: string }>(
      '/auth/token/',
      { username, password },
    );
    return data;
  },
  me: async () => {
    const { data } = await apiClient.get<AuthUser>('/auth/me/');
    return data;
  },

  // Offices
  listOffices: async (page = 1) => {
    const { data } = await apiClient.get<Paginated<Office>>(`/offices/${toQuery({ page: String(page) })}`);
    return data;
  },
  listAllOffices: async () => {
    const first = await api.listOffices(1);
    const pages = Math.ceil(first.count / 10) || 1;
    if (pages === 1) return first.results;
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) => api.listOffices(i + 2)),
    );
    return [...first.results, ...rest.flatMap((p) => p.results)];
  },
  createOffice: async (payload: Omit<Office, 'id'>) => {
    const { data } = await apiClient.post<Office>('/offices/', payload);
    return data;
  },
  updateOffice: async (id: number, payload: Partial<Omit<Office, 'id'>>) => {
    const { data } = await apiClient.patch<Office>(`/offices/${id}/`, payload);
    return data;
  },
  deleteOffice: async (id: number) => {
    await apiClient.delete(`/offices/${id}/`);
  },
  officeSummary: async () => {
    const { data } = await apiClient.get<OfficeSummary[]>('/offices/summary/');
    return data;
  },

  // Mechanics
  listMechanics: async (page = 1) => {
    const { data } = await apiClient.get<Paginated<Mechanic>>(
      `/mechanics/${toQuery({ page: String(page) })}`,
    );
    return data;
  },
  listAllMechanics: async () => {
    const first = await api.listMechanics(1);
    const pages = Math.ceil(first.count / 10) || 1;
    if (pages === 1) return first.results;
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) => api.listMechanics(i + 2)),
    );
    return [...first.results, ...rest.flatMap((p) => p.results)];
  },
  createMechanic: async (payload: Omit<Mechanic, 'id'>) => {
    const { data } = await apiClient.post<Mechanic>('/mechanics/', payload);
    return data;
  },
  updateMechanic: async (id: number, payload: Partial<Omit<Mechanic, 'id'>>) => {
    const { data } = await apiClient.patch<Mechanic>(`/mechanics/${id}/`, payload);
    return data;
  },
  deleteMechanic: async (id: number) => {
    await apiClient.delete(`/mechanics/${id}/`);
  },
  mechanicWorkload: async () => {
    const { data } = await apiClient.get<MechanicWorkload[]>('/mechanics/workload/');
    return data;
  },

  // Vehicles
  listVehicles: async (page = 1) => {
    const { data } = await apiClient.get<Paginated<Vehicle>>(
      `/vehicles/${toQuery({ page: String(page) })}`,
    );
    return data;
  },
  searchVehicles: async (params: VehicleSearchParams) => {
    const { data } = await apiClient.get<Paginated<Vehicle>>(`/vehicles/search/${toQuery(params)}`);
    return data;
  },
  getVehicleDetails: async (id: number) => {
    const { data } = await apiClient.get<VehicleDetail>(`/vehicles/${id}/details/`);
    return data;
  },
  createVehicle: async (payload: Omit<Vehicle, 'id'>) => {
    const { data } = await apiClient.post<Vehicle>('/vehicles/', payload);
    return data;
  },
  updateVehicle: async (id: number, payload: Partial<Omit<Vehicle, 'id'>>) => {
    const { data } = await apiClient.patch<Vehicle>(`/vehicles/${id}/`, payload);
    return data;
  },
  deleteVehicle: async (id: number) => {
    await apiClient.delete(`/vehicles/${id}/`);
  },
  assignVehicle: async (id: number, office: number) => {
    const { data } = await apiClient.post<Vehicle>(`/vehicles/${id}/assign/`, { office });
    return data;
  },
  needingMaintenance: async (page = 1) => {
    const { data } = await apiClient.get<Paginated<VehicleNeedingMaintenance>>(
      `/vehicles/needing-maintenance/${toQuery({ page: String(page) })}`,
    );
    return data;
  },
  checkDuplicates: async (payload: {
    vin: string;
    license_plate: string;
    exclude_id?: number;
  }) => {
    const { data } = await apiClient.post<DuplicateCheckResult>(
      '/vehicles/check-duplicates/',
      payload,
    );
    return data;
  },
};

export function getApiErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object') return 'Something went wrong.';
  const err = error as {
    response?: { data?: unknown; status?: number };
    message?: string;
  };
  const data = err.response?.data;
  if (typeof data === 'string') return data;
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === 'string') return record.detail;
    const parts: string[] = [];
    Object.entries(record).forEach(([key, value]) => {
      if (Array.isArray(value)) parts.push(`${key}: ${value.join(', ')}`);
      else if (typeof value === 'string') parts.push(`${key}: ${value}`);
    });
    if (parts.length) return parts.join(' · ');
  }
  return err.message ?? 'Something went wrong.';
}
