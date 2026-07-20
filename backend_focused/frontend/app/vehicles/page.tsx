'use client';

import { Button, Stack, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import PageHeader from '@/components/PageHeader';
import Pager from '@/components/Pager';
import { EmptyState, ErrorState, LoadingState } from '@/components/Status';
import VehicleFilters from '@/components/vehicles/VehicleFilters';
import VehicleFormDialog from '@/components/vehicles/VehicleFormDialog';
import VehicleTable from '@/components/vehicles/VehicleTable';
import { api, getApiErrorMessage } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import type { Office, Vehicle, VehicleSearchParams } from '@/lib/types';

function VehiclesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [deleting, setDeleting] = useState<Vehicle | null>(null);

  const page = Number(searchParams.get('page') ?? '1') || 1;
  const filters: VehicleSearchParams = useMemo(() => {
    const keys = [
      'office',
      'active',
      'make',
      'model',
      'maintenance_date_from',
      'maintenance_date_to',
      'mechanic_certification_number',
    ] as const;
    const result: VehicleSearchParams = { page: String(page) };
    keys.forEach((key) => {
      const value = searchParams.get(key);
      if (value) result[key] = value;
    });
    return result;
  }, [searchParams, page]);

  const hasFilters = Object.entries(filters).some(
    ([key, value]) => key !== 'page' && Boolean(value),
  );

  const officesQuery = useQuery({
    queryKey: ['offices', 'all'],
    queryFn: api.listAllOffices,
  });
  const mechanicsQuery = useQuery({
    queryKey: ['mechanics', 'all'],
    queryFn: api.listAllMechanics,
  });
  const vehiclesQuery = useQuery({
    queryKey: ['vehicles', 'search', filters],
    queryFn: () => api.searchVehicles(filters),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteVehicle(id),
    onSuccess: async () => {
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      notify('Vehicle deleted');
    },
    onError: (err) => notify(getApiErrorMessage(err), 'error'),
  });

  const officesById = useMemo(() => {
    const map: Record<number, Office> = {};
    (officesQuery.data ?? []).forEach((office) => {
      map[office.id] = office;
    });
    return map;
  }, [officesQuery.data]);

  const setPage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) params.delete('page');
    else params.set('page', String(nextPage));
    const qs = params.toString();
    router.push(qs ? `/vehicles?${qs}` : '/vehicles');
  };

  return (
    <Stack spacing={3}>
      <PageHeader
        eyebrow="Fleet"
        title="Vehicles"
        description="Search the fleet with filters synced to the URL, then create or edit records."
        action={
          <Button
            variant="contained"
            size="large"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            disabled={!officesQuery.data?.length}
          >
            Add vehicle
          </Button>
        }
      />

      {officesQuery.isError || mechanicsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(officesQuery.error ?? mechanicsQuery.error)}
          onRetry={() => {
            officesQuery.refetch();
            mechanicsQuery.refetch();
          }}
        />
      ) : null}

      {officesQuery.isLoading || mechanicsQuery.isLoading ? (
        <LoadingState label="Loading filters…" />
      ) : (
        <VehicleFilters
          offices={officesQuery.data ?? []}
          mechanics={mechanicsQuery.data ?? []}
        />
      )}

      {vehiclesQuery.isLoading ? <LoadingState label="Searching vehicles…" /> : null}
      {vehiclesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(vehiclesQuery.error)}
          onRetry={() => vehiclesQuery.refetch()}
        />
      ) : null}

      {vehiclesQuery.data && vehiclesQuery.data.count === 0 ? (
        <EmptyState
          title={hasFilters ? 'No vehicles match these filters' : 'No vehicles yet'}
          description={
            hasFilters
              ? 'Try clearing filters or broadening the date range.'
              : 'Add a vehicle to start tracking maintenance.'
          }
          action={
            hasFilters ? (
              <Button onClick={() => router.push('/vehicles')}>Clear filters</Button>
            ) : (
              <Button
                variant="contained"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Add vehicle
              </Button>
            )
          }
        />
      ) : null}

      {vehiclesQuery.data && vehiclesQuery.data.results.length > 0 ? (
        <>
          <Typography variant="body2" color="text.secondary">
            {vehiclesQuery.data.count} vehicle
            {vehiclesQuery.data.count === 1 ? '' : 's'}
            {hasFilters ? ' matching filters' : ''}
          </Typography>
          <VehicleTable
            vehicles={vehiclesQuery.data.results}
            officesById={officesById}
            onEdit={(vehicle) => {
              setEditing(vehicle);
              setFormOpen(true);
            }}
            onDelete={setDeleting}
          />
          <Pager
            count={vehiclesQuery.data.count}
            page={page}
            onChange={setPage}
          />
        </>
      ) : null}

      <VehicleFormDialog
        open={formOpen}
        offices={officesQuery.data ?? []}
        vehicle={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['vehicles'] });
          notify(editing ? 'Vehicle updated' : 'Vehicle created');
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete vehicle?"
        description={
          deleting
            ? `Delete ${deleting.year} ${deleting.make} ${deleting.model} (${deleting.license_plate})? Maintenance history will also be removed.`
            : ''
        }
        loading={deleteMutation.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </Stack>
  );
}

export default function VehiclesPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading vehicles…" />}>
      <VehiclesPageContent />
    </Suspense>
  );
}
