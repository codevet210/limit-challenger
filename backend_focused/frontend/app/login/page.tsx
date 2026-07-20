'use client';

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

function LoginForm() {
  const { login, isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/vehicles';

  const [username, setUsername] = useState('demo');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace(next);
    }
  }, [loading, isAuthenticated, router, next]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      router.replace(next);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || isAuthenticated) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      minHeight="100vh"
      display="grid"
      sx={{
        gridTemplateColumns: { xs: '1fr', md: '1.1fr 0.9fr' },
        background:
          'radial-gradient(1200px 600px at 10% -10%, rgba(15,118,110,0.18), transparent 55%), radial-gradient(900px 500px at 100% 0%, rgba(11,95,255,0.12), transparent 50%), linear-gradient(160deg, #0b1220 0%, #132033 45%, #1a2a3a 100%)',
      }}
    >
      <Box
        display={{ xs: 'none', md: 'flex' }}
        flexDirection="column"
        justifyContent="space-between"
        p={6}
        color="common.white"
      >
        <Typography variant="h5" fontWeight={800} letterSpacing="-0.03em">
          FleetTrack
        </Typography>
        <Box maxWidth={420}>
          <Typography variant="h3" fontWeight={800} letterSpacing="-0.04em" mb={2}>
            Keep every vehicle service-ready.
          </Typography>
          <Typography sx={{ opacity: 0.78, lineHeight: 1.7 }}>
            Sign in to search the fleet, reassign offices, and catch units that are overdue for
            maintenance.
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ opacity: 0.55 }}>
          Demo credentials are prefilled for local evaluation.
        </Typography>
      </Box>

      <Box display="flex" alignItems="center" justifyContent="center" p={{ xs: 3, md: 6 }}>
        <Paper
          elevation={0}
          sx={{
            width: '100%',
            maxWidth: 420,
            p: { xs: 3, sm: 4 },
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack spacing={0.5} mb={3}>
            <Typography variant="h5" fontWeight={800} letterSpacing="-0.03em">
              Sign in
            </Typography>
            <Typography color="text.secondary">
              Use your FleetTrack account to continue.
            </Typography>
          </Stack>

          <Stack component="form" spacing={2.5} onSubmit={onSubmit}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <TextField
              label="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              fullWidth
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              fullWidth
            />
            <Button type="submit" variant="contained" size="large" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
            <Alert severity="info" variant="outlined">
              Demo: <strong>demo</strong> / <strong>demo1234</strong>
            </Alert>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center">
          <CircularProgress />
        </Box>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
