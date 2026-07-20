'use client';

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useState } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import Pager from '@/components/Pager';
import { EmptyState, ErrorState, LoadingState } from '@/components/Status';
import { api, getApiErrorMessage } from '@/lib/api';
import type { Office } from '@/lib/types';

type FormState = { name: string; city: string };

export default function OfficesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Office | null>(null);
  const [deleting, setDeleting] = useState<Office | null>(null);
  const [form, setForm] = useState<FormState>({ name: '', city: '' });
  const [formError, setFormError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['offices', 'list', page],
    queryFn: () => api.listOffices(page),
  });
  const summaryQuery = useQuery({
    queryKey: ['offices', 'summary'],
    queryFn: api.officeSummary,
  });

  useEffect(() => {
    if (!formOpen) return;
    setFormError(null);
    setForm(editing ? { name: editing.name, city: editing.city } : { name: '', city: '' });
  }, [formOpen, editing]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { name: form.name.trim(), city: form.city.trim() };
      if (editing) return api.updateOffice(editing.id, payload);
      return api.createOffice(payload);
    },
    onSuccess: async () => {
      setFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['offices'] });
    },
    onError: (err) => setFormError(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteOffice(id),
    onSuccess: async () => {
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ['offices'] });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    saveMutation.mutate();
  };

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ sm: 'center' }}
        spacing={2}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Offices
          </Typography>
          <Typography color="text.secondary">
            Manage locations and review fleet health via the office summary endpoint.
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Add office
        </Button>
      </Stack>

      <Box>
        <Typography variant="h6" gutterBottom>
          Summary (last 12 months)
        </Typography>
        {summaryQuery.isLoading ? <LoadingState /> : null}
        {summaryQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(summaryQuery.error)}
            onRetry={() => summaryQuery.refetch()}
          />
        ) : null}
        {summaryQuery.data && summaryQuery.data.length === 0 ? (
          <EmptyState title="No office summary yet" />
        ) : null}
        {summaryQuery.data && summaryQuery.data.length > 0 ? (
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
                  <TableCell>Office</TableCell>
                  <TableCell>City</TableCell>
                  <TableCell align="right">Active vehicles</TableCell>
                  <TableCell align="right">Maint. cost (12 mo)</TableCell>
                  <TableCell>Last maintenance</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {summaryQuery.data.map((row) => (
                  <TableRow key={`${row.name}-${row.city}`} hover>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>{row.city}</TableCell>
                    <TableCell align="right">{row.active_vehicle_count}</TableCell>
                    <TableCell align="right">${row.maintenance_cost_last_year}</TableCell>
                    <TableCell>{row.last_maintenance ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        ) : null}
      </Box>

      <Box>
        <Typography variant="h6" gutterBottom>
          All offices
        </Typography>
        {listQuery.isLoading ? <LoadingState /> : null}
        {listQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(listQuery.error)}
            onRetry={() => listQuery.refetch()}
          />
        ) : null}
        {listQuery.data && listQuery.data.count === 0 ? (
          <EmptyState title="No offices yet" description="Create an office to assign vehicles." />
        ) : null}
        {listQuery.data && listQuery.data.results.length > 0 ? (
          <>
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
                    <TableCell>Name</TableCell>
                    <TableCell>City</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {listQuery.data.results.map((office) => (
                    <TableRow key={office.id} hover>
                      <TableCell>{office.name}</TableCell>
                      <TableCell>{office.city}</TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          onClick={() => {
                            setEditing(office);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button size="small" color="error" onClick={() => setDeleting(office)}>
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
            <Pager count={listQuery.data.count} page={page} onChange={setPage} />
          </>
        ) : null}
      </Box>

      <Dialog
        open={formOpen}
        onClose={saveMutation.isPending ? undefined : () => setFormOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{editing ? 'Edit office' : 'Add office'}</DialogTitle>
        <DialogContent>
          <Stack component="form" id="office-form" onSubmit={submit} spacing={2} pt={1}>
            {formError ? <Alert severity="error">{formError}</Alert> : null}
            <TextField
              label="Name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              label="City"
              required
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)} disabled={saveMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="office-form"
            variant="contained"
            disabled={saveMutation.isPending}
          >
            {editing ? 'Save' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete office?"
        description={
          deleting ? `Delete ${deleting.name}? This fails if vehicles are still assigned.` : ''
        }
        loading={deleteMutation.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
      {deleteMutation.isError ? (
        <Alert severity="error">{getApiErrorMessage(deleteMutation.error)}</Alert>
      ) : null}
    </Stack>
  );
}
