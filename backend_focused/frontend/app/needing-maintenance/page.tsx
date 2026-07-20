'use client';

import {
  Box,
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import PageHeader from '@/components/PageHeader';
import Pager from '@/components/Pager';
import { EmptyState, ErrorState, LoadingState } from '@/components/Status';
import { api, getApiErrorMessage } from '@/lib/api';

export default function NeedingMaintenancePage() {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['vehicles', 'needing-maintenance', page],
    queryFn: () => api.needingMaintenance(page),
  });

  return (
    <Stack spacing={3}>
      <PageHeader
        eyebrow="Operations"
        title="Needs service"
        description="Active vehicles with no maintenance history, or last service more than 365 days ago. Ordered oldest first."
      />

      {query.isLoading ? <LoadingState /> : null}
      {query.isError ? (
        <ErrorState message={getApiErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : null}
      {query.data && query.data.count === 0 ? (
        <EmptyState
          title="All caught up"
          description="No active vehicles currently need maintenance."
        />
      ) : null}
      {query.data && query.data.results.length > 0 ? (
        <>
          <Typography variant="body2" color="text.secondary">
            {query.data.count} vehicle{query.data.count === 1 ? '' : 's'} need attention
          </Typography>
          <Box
            sx={{
              overflowX: 'auto',
              bgcolor: 'background.paper',
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.04)',
            }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Vehicle</TableCell>
                  <TableCell>Plate</TableCell>
                  <TableCell>Last maintenance</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {query.data.results.map((vehicle) => (
                  <TableRow key={vehicle.id} hover>
                    <TableCell>
                      {vehicle.year} {vehicle.make} {vehicle.model}
                    </TableCell>
                    <TableCell>{vehicle.license_plate}</TableCell>
                    <TableCell>
                      {vehicle.last_maintenance ?? (
                        <Typography component="span" color="warning.main" fontWeight={700}>
                          Never
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Button component={Link} href={`/vehicles/${vehicle.id}`} size="small">
                        Open
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Pager count={query.data.count} page={page} onChange={setPage} />
        </>
      ) : null}
    </Stack>
  );
}
