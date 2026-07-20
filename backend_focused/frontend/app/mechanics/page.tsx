'use client';

import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Chip,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useState } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import Pager from '@/components/Pager';
import { EmptyState, ErrorState, LoadingState } from '@/components/Status';
import { api, getApiErrorMessage } from '@/lib/api';
import type { Mechanic } from '@/lib/types';

type FormState = {
  name: string;
  certification_number: string;
  active: boolean;
};

export default function MechanicsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Mechanic | null>(null);
  const [deleting, setDeleting] = useState<Mechanic | null>(null);
  const [form, setForm] = useState<FormState>({
    name: '',
    certification_number: '',
    active: true,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['mechanics', 'list', page],
    queryFn: () => api.listMechanics(page),
  });
  const workloadQuery = useQuery({
    queryKey: ['mechanics', 'workload'],
    queryFn: api.mechanicWorkload,
  });

  useEffect(() => {
    if (!formOpen) return;
    setFormError(null);
    setForm(
      editing
        ? {
            name: editing.name,
            certification_number: editing.certification_number,
            active: editing.active,
          }
        : { name: '', certification_number: '', active: true },
    );
  }, [formOpen, editing]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        certification_number: form.certification_number.trim(),
        active: form.active,
      };
      if (editing) return api.updateMechanic(editing.id, payload);
      return api.createMechanic(payload);
    },
    onSuccess: async () => {
      setFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['mechanics'] });
    },
    onError: (err) => setFormError(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteMechanic(id),
    onSuccess: async () => {
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ['mechanics'] });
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
            Mechanics
          </Typography>
          <Typography color="text.secondary">
            CRUD for technicians plus current-year workload ranking.
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Add mechanic
        </Button>
      </Stack>

      <Box>
        <Typography variant="h6" gutterBottom>
          Workload (current year)
        </Typography>
        {workloadQuery.isLoading ? <LoadingState /> : null}
        {workloadQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(workloadQuery.error)}
            onRetry={() => workloadQuery.refetch()}
          />
        ) : null}
        {workloadQuery.data && workloadQuery.data.length > 0 ? (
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
                  <TableCell>Mechanic</TableCell>
                  <TableCell align="right">Jobs this year</TableCell>
                  <TableCell align="right">Total cost</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {workloadQuery.data.map((row) => (
                  <TableRow key={row.name} hover>
                    <TableCell>{row.name}</TableCell>
                    <TableCell align="right">{row.maintenance_count_current_year}</TableCell>
                    <TableCell align="right">
                      ${row.total_maintenance_cost_current_year}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        ) : null}
      </Box>

      <Box>
        <Typography variant="h6" gutterBottom>
          All mechanics
        </Typography>
        {listQuery.isLoading ? <LoadingState /> : null}
        {listQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(listQuery.error)}
            onRetry={() => listQuery.refetch()}
          />
        ) : null}
        {listQuery.data && listQuery.data.count === 0 ? (
          <EmptyState title="No mechanics yet" />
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
                    <TableCell>Certification</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {listQuery.data.results.map((mechanic) => (
                    <TableRow key={mechanic.id} hover>
                      <TableCell>{mechanic.name}</TableCell>
                      <TableCell>{mechanic.certification_number}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={mechanic.active ? 'Active' : 'Inactive'}
                          color={mechanic.active ? 'success' : 'default'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          onClick={() => {
                            setEditing(mechanic);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          onClick={() => setDeleting(mechanic)}
                        >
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
        <DialogTitle>{editing ? 'Edit mechanic' : 'Add mechanic'}</DialogTitle>
        <DialogContent>
          <Stack component="form" id="mechanic-form" onSubmit={submit} spacing={2} pt={1}>
            {formError ? <Alert severity="error">{formError}</Alert> : null}
            <TextField
              label="Name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              label="Certification number"
              required
              value={form.certification_number}
              onChange={(e) =>
                setForm((f) => ({ ...f, certification_number: e.target.value }))
              }
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={form.active}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                />
              }
              label="Active"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)} disabled={saveMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="mechanic-form"
            variant="contained"
            disabled={saveMutation.isPending}
          >
            {editing ? 'Save' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete mechanic?"
        description={
          deleting
            ? `Delete ${deleting.name}? This fails if they have maintenance records.`
            : ''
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
