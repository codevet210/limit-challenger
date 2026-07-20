'use client';

import { Box, Button, Stack, Typography } from '@mui/material';
import type { ComponentProps, ReactNode } from 'react';

type Props = {
  title: string;
  description?: string;
  action?: ReactNode;
  eyebrow?: string;
};

export default function PageHeader({ title, description, action, eyebrow }: Props) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems={{ sm: 'flex-end' }}
      spacing={2}
    >
      <Box>
        {eyebrow ? (
          <Typography
            variant="overline"
            color="secondary.main"
            sx={{ letterSpacing: '0.12em', fontWeight: 700 }}
          >
            {eyebrow}
          </Typography>
        ) : null}
        <Typography variant="h4" fontWeight={800} letterSpacing="-0.03em" lineHeight={1.15}>
          {title}
        </Typography>
        {description ? (
          <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: 560 }}>
            {description}
          </Typography>
        ) : null}
      </Box>
      {action ? <Box sx={{ flexShrink: 0 }}>{action}</Box> : null}
    </Stack>
  );
}

export function PrimaryActionButton({
  children,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button variant="contained" size="large" {...props}>
      {children}
    </Button>
  );
}
