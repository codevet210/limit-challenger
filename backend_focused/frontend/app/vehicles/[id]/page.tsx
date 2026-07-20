'use client';

import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/Status';
import { api, getApiErrorMessage } from '@/lib/api';

export default function VehicleDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const id = Number(params.id);
  const [officeId, setOfficeId] = useState<string>('');

  const detailQuery = useQuery({
    queryKey: ['vehicles', 'details', id],
    queryFn: () => api.getVehicleDetails(id),
    enabled: Number.isFinite(id),
  });

  const officesQuery = useQuery({
    queryKey: ['offices', 'all'],
    queryFn: api.listAllOffices,
  });

  const assignMutation = useMutation({
    mutationFn: (office: number) => api.assignVehicle(id, office),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      setOfficeId('');
    },
  });

  if (detailQuery.isLoading) return <LoadingState label="Loading vehicle details…" />;
  if (detailQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(detailQuery.error)}
        onRetry={() => detailQuery.refetch()}
      />
    );
  }
  if (!detailQuery.data) {
    return <EmptyState title="Vehicle not found" action={<Button onClick={() => router.push('/vehicles')}>Back</Button>} />;
  }

  const vehicle = detailQuery.data;

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Button onClick={() => router.push('/vehicles')} sx={{ mb: 1, px: 0 }}>
            ← Back to vehicles
          </Button>
          <Typography variant="h4" fontWeight={700}>
            {vehicle.year} {vehicle.make} {vehicle.model}
          </Typography>
          <Typography color="text.secondary">
            {vehicle.license_plate} · VIN {vehicle.vin}
          </Typography>
        </Box>
        <Chip
          label={vehicle.active ? 'Active' : 'Inactive'}
          color={vehicle.active ? 'success' : 'default'}
          variant="outlined"
        />
      </Stack>

      <Box
        sx={{
          p: 2.5,
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
        }}
      >
        <Typography variant="h6" gutterBottom>
          Office
        </Typography>
        <Typography>
          {vehicle.office.name} — {vehicle.office.city}
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mt={2} alignItems={{ sm: 'center' }}>
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel id="assign-office">Reassign office</InputLabel>
            <Select
              labelId="assign-office"
              label="Reassign office"
              value={officeId}
              onChange={(e) => setOfficeId(e.target.value)}
            >
              {(officesQuery.data ?? [])
                .filter((office) => office.id !== vehicle.office.id)
                .map((office) => (
                  <MenuItem key={office.id} value={String(office.id)}>
                    {office.name}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            disabled={!officeId || assignMutation.isPending}
            onClick={() => assignMutation.mutate(Number(officeId))}
          >
            Assign
          </Button>
        </Stack>
        {assignMutation.isError ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {getApiErrorMessage(assignMutation.error)}
          </Alert>
        ) : null}
        {assignMutation.isSuccess ? (
          <Alert severity="success" sx={{ mt: 2 }}>
            Office updated.
          </Alert>
        ) : null}
      </Box>

      <Box>
        <Typography variant="h6" gutterBottom>
          Maintenance history ({vehicle.maintenance_history.length})
        </Typography>
        {vehicle.maintenance_history.length === 0 ? (
          <EmptyState
            title="No maintenance yet"
            description="This vehicle has no service records."
          />
        ) : (
          <Box
            sx={{
              overflowX: 'auto',
              bgcolor: 'background.paper',
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
            }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Mechanic</TableCell>
                  <TableCell>Cost</TableCell>
                  <TableCell>Notes</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {vehicle.maintenance_history.map((record) => (
                  <TableRow key={record.id} hover>
                    <TableCell>{record.maintenance_date}</TableCell>
                    <TableCell>{record.maintenance_type}</TableCell>
                    <TableCell>
                      {record.mechanic.name}
                      <Typography variant="caption" display="block" color="text.secondary">
                        {record.mechanic.certification_number}
                      </Typography>
                    </TableCell>
                    <TableCell>${record.cost}</TableCell>
                    <TableCell>{record.notes || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Box>
    </Stack>
  );
}
