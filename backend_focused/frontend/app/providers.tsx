'use client';

import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PropsWithChildren, useMemo, useState } from 'react';
import { AuthProvider } from '@/lib/auth-context';
import { ToastProvider } from '@/lib/toast-context';

function useTheme() {
  return useMemo(
    () =>
      createTheme({
        palette: {
          mode: 'light',
          primary: {
            main: '#0b5fff',
            dark: '#0847c7',
            light: '#4d8bff',
          },
          secondary: {
            main: '#0f766e',
            dark: '#0b5a54',
          },
          success: { main: '#15803d' },
          warning: { main: '#b45309' },
          error: { main: '#b91c1c' },
          background: {
            default: '#e8eef5',
            paper: '#ffffff',
          },
          text: {
            primary: '#0f172a',
            secondary: '#64748b',
          },
          divider: 'rgba(15, 23, 42, 0.1)',
        },
        typography: {
          fontFamily: 'var(--font-geist-sans), "Segoe UI", sans-serif',
          h4: { fontWeight: 800 },
          h5: { fontWeight: 750 },
          h6: { fontWeight: 700 },
          button: { fontWeight: 700 },
        },
        shape: { borderRadius: 12 },
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                textTransform: 'none',
                borderRadius: 10,
                boxShadow: 'none',
                '&:hover': { boxShadow: 'none' },
              },
              contained: {
                paddingInline: 18,
              },
            },
          },
          MuiPaper: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              head: {
                fontWeight: 700,
                backgroundColor: '#f1f5f9',
                color: '#334155',
              },
            },
          },
          MuiOutlinedInput: {
            styleOverrides: {
              root: {
                backgroundColor: '#fff',
              },
            },
          },
        },
      }),
    [],
  );
}

export default function Providers({ children }: PropsWithChildren) {
  const theme = useTheme();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
