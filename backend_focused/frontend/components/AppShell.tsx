'use client';

import {
  AppBar,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Menu,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  Toolbar,
  Typography,
} from '@mui/material';
import NextLink from '@/components/NextLink';
import { usePathname, useRouter } from 'next/navigation';
import { PropsWithChildren, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';

const nav = [
  { href: '/vehicles', label: 'Vehicles' },
  { href: '/offices', label: 'Offices' },
  { href: '/mechanics', label: 'Mechanics' },
  { href: '/needing-maintenance', label: 'Needs service' },
];

export default function AppShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const isLogin = pathname.startsWith('/login');
  const activeHref =
    nav.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.href ??
    false;

  useEffect(() => {
    if (loading || isLogin) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname || '/vehicles')}`);
    }
  }, [loading, isAuthenticated, isLogin, pathname, router]);

  if (isLogin) {
    return <>{children}</>;
  }

  if (loading || !isAuthenticated) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" bgcolor="background.default">
        <Stack alignItems="center" spacing={2}>
          <CircularProgress size={32} />
          <Typography color="text.secondary">Loading workspace…</Typography>
        </Stack>
      </Box>
    );
  }

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || 'User';

  return (
    <Box
      minHeight="100vh"
      sx={{
        background:
          'radial-gradient(900px 420px at 0% -10%, rgba(15,118,110,0.08), transparent 55%), radial-gradient(700px 360px at 100% 0%, rgba(11,95,255,0.06), transparent 50%), #e8eef5',
      }}
    >
      <AppBar
        position="sticky"
        color="inherit"
        elevation={0}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'rgba(255,255,255,0.86)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <Toolbar sx={{ gap: 2, minHeight: 68 }}>
          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mr: 1 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 1.5,
                bgcolor: 'primary.main',
                color: 'common.white',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: 14,
              }}
            >
              FT
            </Box>
            <Typography
              component={NextLink}
              href="/vehicles"
              variant="h6"
              color="text.primary"
              sx={{ textDecoration: 'none', fontWeight: 800, letterSpacing: '-0.03em' }}
            >
              FleetTrack
            </Typography>
          </Stack>

          <Tabs
            value={activeHref}
            onChange={(_, href) => router.push(String(href))}
            textColor="primary"
            indicatorColor="primary"
            variant="scrollable"
            allowScrollButtonsMobile
            sx={{
              minHeight: 48,
              flex: 1,
              '& .MuiTab-root': { minHeight: 48, fontWeight: 600 },
            }}
          >
            {nav.map((item) => (
              <Tab
                key={item.href}
                value={item.href}
                label={item.label}
                sx={{ textTransform: 'none' }}
              />
            ))}
          </Tabs>

          <Chip
            size="small"
            label="JWT secured"
            variant="outlined"
            color="secondary"
            sx={{ display: { xs: 'none', md: 'inline-flex' } }}
          />

          <Button
            onClick={(e) => setAnchorEl(e.currentTarget)}
            color="inherit"
            sx={{ textTransform: 'none', gap: 1, px: 1 }}
          >
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main', fontSize: 14 }}>
              {displayName.slice(0, 1).toUpperCase()}
            </Avatar>
            <Box textAlign="left" display={{ xs: 'none', sm: 'block' }}>
              <Typography variant="body2" fontWeight={700} lineHeight={1.2}>
                {displayName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                @{user?.username}
              </Typography>
            </Box>
          </Button>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <Box px={2} py={1.25}>
              <Typography fontWeight={700}>{displayName}</Typography>
              <Typography variant="body2" color="text.secondary">
                {user?.email || 'Signed in'}
              </Typography>
            </Box>
            <Divider />
            <MenuItem
              onClick={() => {
                setAnchorEl(null);
                logout();
                router.replace('/login');
              }}
            >
              Sign out
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 4.5 } }}>
        {children}
      </Container>
    </Box>
  );
}
