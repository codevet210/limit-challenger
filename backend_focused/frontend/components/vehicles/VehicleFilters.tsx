'use client';

import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
} from '@mui/material';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useMemo, useState } from 'react';
import type { Mechanic, Office } from '@/lib/types';

type Props = {
  offices: Office[];
  mechanics: Mechanic[];
};

const FILTER_KEYS = [
  'office',
  'active',
  'make',
  'model',
  'maintenance_date_from',
  'maintenance_date_to',
  'mechanic_certification_number',
] as const;

export default function VehicleFilters({ offices, mechanics }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initial = useMemo(() => {
    const values: Record<string, string> = {};
    FILTER_KEYS.forEach((key) => {
      values[key] = searchParams.get(key) ?? '';
    });
    return values;
  }, [searchParams]);

  const [form, setForm] = useState(initial);

  // Keep local form in sync when URL changes (e.g. clear / browser back)
  const formKey = FILTER_KEYS.map((k) => initial[k]).join('|');
  const [syncedKey, setSyncedKey] = useState(formKey);
  if (formKey !== syncedKey) {
    setSyncedKey(formKey);
    setForm(initial);
  }

  const apply = (event: FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    FILTER_KEYS.forEach((key) => {
      const value = form[key]?.trim();
      if (value) params.set(key, value);
    });
    const qs = params.toString();
    router.push(qs ? `/vehicles?${qs}` : '/vehicles');
  };

  const clear = () => {
    setForm(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])) as Record<string, string>);
    router.push('/vehicles');
  };

  return (
    <Box
      component="form"
      onSubmit={apply}
      sx={{
        p: 2.5,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
      }}
    >
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <FormControl fullWidth size="small">
            <InputLabel id="office-filter">Office</InputLabel>
            <Select
              labelId="office-filter"
              label="Office"
              value={form.office}
              onChange={(e) => setForm((f) => ({ ...f, office: e.target.value }))}
            >
              <MenuItem value="">Any</MenuItem>
              {offices.map((office) => (
                <MenuItem key={office.id} value={String(office.id)}>
                  {office.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <InputLabel id="active-filter">Status</InputLabel>
            <Select
              labelId="active-filter"
              label="Status"
              value={form.active}
              onChange={(e) => setForm((f) => ({ ...f, active: e.target.value }))}
            >
              <MenuItem value="">Any</MenuItem>
              <MenuItem value="true">Active</MenuItem>
              <MenuItem value="false">Inactive</MenuItem>
            </Select>
          </FormControl>
          <TextField
            size="small"
            label="Make"
            fullWidth
            value={form.make}
            onChange={(e) => setForm((f) => ({ ...f, make: e.target.value }))}
          />
          <TextField
            size="small"
            label="Model"
            fullWidth
            value={form.model}
            onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
          />
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            size="small"
            label="Maintained from"
            type="date"
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={form.maintenance_date_from}
            onChange={(e) =>
              setForm((f) => ({ ...f, maintenance_date_from: e.target.value }))
            }
          />
          <TextField
            size="small"
            label="Maintained to"
            type="date"
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={form.maintenance_date_to}
            onChange={(e) =>
              setForm((f) => ({ ...f, maintenance_date_to: e.target.value }))
            }
          />
          <FormControl fullWidth size="small">
            <InputLabel id="cert-filter">Mechanic cert</InputLabel>
            <Select
              labelId="cert-filter"
              label="Mechanic cert"
              value={form.mechanic_certification_number}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  mechanic_certification_number: e.target.value,
                }))
              }
            >
              <MenuItem value="">Any</MenuItem>
              {mechanics.map((mechanic) => (
                <MenuItem key={mechanic.id} value={mechanic.certification_number}>
                  {mechanic.certification_number} — {mechanic.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button onClick={clear} color="inherit">
            Clear
          </Button>
          <Button type="submit" variant="contained">
            Search
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
