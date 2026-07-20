'use client';

import { Box, Pagination } from '@mui/material';

type Props = {
  count: number;
  page: number;
  pageSize?: number;
  onChange: (page: number) => void;
};

export default function Pager({ count, page, pageSize = 10, onChange }: Props) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count <= pageSize) return null;

  return (
    <Box display="flex" justifyContent="center" pt={2}>
      <Pagination
        count={pages}
        page={page}
        onChange={(_, value) => onChange(value)}
        color="primary"
        shape="rounded"
      />
    </Box>
  );
}
