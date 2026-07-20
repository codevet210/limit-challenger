'use client';

import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
} from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { FormEvent, useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import type { Office, Vehicle } from '@/lib/types';

type FormState = {
  vin: string;
  license_plate: string;
  make: string;
  model: string;
  year: string;
  office: string;
  active: boolean;
};

const emptyForm: FormState = {
  vin: '',
  license_plate: '',
  make: '',
  model: '',
  year: String(new Date().getFullYear()),
  office: '',
  active: true,
};

type Props = {
  open: boolean;
  offices: Office[];
  vehicle?: Vehicle | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function VehicleFormDialog({
  open,
  offices,
  vehicle,
  onClose,
  onSaved,
}: Props) {
  const isEdit = Boolean(vehicle);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConflicts([]);
    if (vehicle) {
      setForm({
        vin: vehicle.vin,
        license_plate: vehicle.license_plate,
        make: vehicle.make,
        model: vehicle.model,
        year: String(vehicle.year),
        office: String(vehicle.office),
        active: vehicle.active,
      });
    } else {
      setForm({
        ...emptyForm,
        office: offices[0] ? String(offices[0].id) : '',
      });
    }
  }, [open, vehicle, offices]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        vin: form.vin.trim(),
        license_plate: form.license_plate.trim(),
        make: form.make.trim(),
        model: form.model.trim(),
        year: Number(form.year),
        office: Number(form.office),
        active: form.active,
      };

      const dup = await api.checkDuplicates({
        vin: payload.vin,
        license_plate: payload.license_plate,
        exclude_id: vehicle?.id,
      });
      if (dup.conflicts.length) {
        setConflicts(dup.conflicts);
        throw new Error(
          `Conflicts on: ${dup.conflicts.join(', ')}. Choose unique values.`,
        );
      }
      setConflicts([]);

      if (vehicle) {
        return api.updateVehicle(vehicle.id, payload);
      }
      return api.createVehicle(payload);
    },
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    saveMutation.mutate();
  };

  return (
    <Dialog open={open} onClose={saveMutation.isPending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isEdit ? 'Edit vehicle' : 'Add vehicle'}</DialogTitle>
      <DialogContent>
        <Stack component="form" id="vehicle-form" onSubmit={submit} spacing={2} pt={1}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {conflicts.length ? (
            <Alert severity="warning">Conflicting fields: {conflicts.join(', ')}</Alert>
          ) : null}
          <TextField
            label="VIN"
            required
            value={form.vin}
            onChange={(e) => setForm((f) => ({ ...f, vin: e.target.value }))}
            inputProps={{ maxLength: 17 }}
          />
          <TextField
            label="License plate"
            required
            value={form.license_plate}
            onChange={(e) => setForm((f) => ({ ...f, license_plate: e.target.value }))}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Make"
              required
              fullWidth
              value={form.make}
              onChange={(e) => setForm((f) => ({ ...f, make: e.target.value }))}
            />
            <TextField
              label="Model"
              required
              fullWidth
              value={form.model}
              onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
            />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Year"
              type="number"
              required
              fullWidth
              value={form.year}
              onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
            />
            <FormControl fullWidth required>
              <InputLabel id="office-label">Office</InputLabel>
              <Select
                labelId="office-label"
                label="Office"
                value={form.office}
                onChange={(e) => setForm((f) => ({ ...f, office: e.target.value }))}
              >
                {offices.map((office) => (
                  <MenuItem key={office.id} value={String(office.id)}>
                    {office.name} ({office.city})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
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
        <Button onClick={onClose} disabled={saveMutation.isPending}>
          Cancel
        </Button>
        <Button type="submit" form="vehicle-form" variant="contained" disabled={saveMutation.isPending}>
          {isEdit ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
