'use client';

import {
  AppBar,
  Box,
  Container,
  Tab,
  Tabs,
  Toolbar,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PropsWithChildren } from 'react';

const nav = [
  { href: '/vehicles', label: 'Vehicles' },
  { href: '/offices', label: 'Offices' },
  { href: '/mechanics', label: 'Mechanics' },
  { href: '/needing-maintenance', label: 'Needs service' },
];

export default function AppShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const current = nav.findIndex(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  return (
    <Box minHeight="100vh" bgcolor="background.default">
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar sx={{ gap: 3 }}>
          <Typography
            component={Link}
            href="/vehicles"
            variant="h6"
            color="primary"
            sx={{ textDecoration: 'none', fontWeight: 700, letterSpacing: '-0.02em' }}
          >
            FleetTrack
          </Typography>
          <Tabs
            value={current === -1 ? false : current}
            textColor="primary"
            indicatorColor="primary"
            variant="scrollable"
            allowScrollButtonsMobile
            sx={{ minHeight: 48, flex: 1 }}
          >
            {nav.map((item) => (
              <Tab
                key={item.href}
                component={Link}
                href={item.href}
                label={item.label}
                sx={{ minHeight: 48, textTransform: 'none' }}
              />
            ))}
          </Tabs>
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 4 } }}>
        {children}
      </Container>
    </Box>
  );
}
