'use client';

import {
  Box,
  Button,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import type { Office, Vehicle } from '@/lib/types';

type Props = {
  vehicles: Vehicle[];
  officesById: Record<number, Office>;
  onEdit: (vehicle: Vehicle) => void;
  onDelete: (vehicle: Vehicle) => void;
};

export default function VehicleTable({
  vehicles,
  officesById,
  onEdit,
  onDelete,
}: Props) {
  return (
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
            <TableCell>VIN</TableCell>
            <TableCell>Plate</TableCell>
            <TableCell>Office</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {vehicles.map((vehicle) => (
            <TableRow key={vehicle.id} hover>
              <TableCell>
                <Typography fontWeight={600}>
                  {vehicle.year} {vehicle.make} {vehicle.model}
                </Typography>
              </TableCell>
              <TableCell>
                <Typography variant="body2" fontFamily="var(--font-geist-mono)">
                  {vehicle.vin}
                </Typography>
              </TableCell>
              <TableCell>{vehicle.license_plate}</TableCell>
              <TableCell>{officesById[vehicle.office]?.name ?? vehicle.office}</TableCell>
              <TableCell>
                <Chip
                  size="small"
                  label={vehicle.active ? 'Active' : 'Inactive'}
                  color={vehicle.active ? 'success' : 'default'}
                  variant="outlined"
                />
              </TableCell>
              <TableCell align="right">
                <Stack direction="row" spacing={1} justifyContent="flex-end">
                  <Button
                    component={Link}
                    href={`/vehicles/${vehicle.id}`}
                    size="small"
                  >
                    Details
                  </Button>
                  <Button size="small" onClick={() => onEdit(vehicle)}>
                    Edit
                  </Button>
                  <Button size="small" color="error" onClick={() => onDelete(vehicle)}>
                    Delete
                  </Button>
                </Stack>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
