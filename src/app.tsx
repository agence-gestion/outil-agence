import { useEffect } from 'react';
import { createBrowserRouter, Link, Outlet, RouterProvider, useLocation } from 'react-router';
import { clearSaveError, useConnection, useSaving } from './data/agency.ts';
import { usePreferences } from './data/preferences.ts';
import { AccessScreen } from './screens/access.tsx';
import { EarningsScreen } from './screens/earnings.tsx';
import { HomeScreen } from './screens/home.tsx';
import { LeaseScreen } from './screens/lease.tsx';
import { NewLeaseScreen } from './screens/lease-form.tsx';
import { LeasesScreen } from './screens/leases.tsx';
import { EditOwnerScreen, NewOwnerScreen } from './screens/owner-form.tsx';
import { OwnerScreen, OwnersScreen } from './screens/owners.tsx';
import { ConfirmPayoutScreen, PayoutScreen } from './screens/payouts.tsx';
import { EditPlaceScreen, NewPlaceScreen, PlaceScreen } from './screens/places.tsx';
import { NewRentScreen, ReceiptScreen, ReminderScreen, VerifyRentScreen } from './screens/rent.tsx';
import { RentsScreen } from './screens/rents.tsx';
import { SettingsScreen } from './screens/settings.tsx';
import { SignInScreen, UnreachableScreen } from './screens/sign-in.tsx';
import { SpeakScreen } from './screens/speak.tsx';
import { EditTenantScreen, NewTenantScreen } from './screens/tenant-form.tsx';
import { Actions, Screen } from './ui/screen.tsx';

function Layout() {
  const { isSaving, error } = useSaving();
  const { key } = useLocation();

  // biome-ignore lint/correctness/useExhaustiveDependencies: le message disparaît au changement d'écran.
  useEffect(clearSaveError, [key]);

  return (
    <>
      <div className="content" inert={isSaving}>
        <Outlet />
      </div>
      {isSaving && (
        <p className="banner saving" role="status">
          Enregistrement…
        </p>
      )}
      {error && (
        <p className="banner failed" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

const ErrorScreen = () => (
  <Screen title="Cette page ne s’ouvre pas">
    <p>Rien n’est perdu : ce qui était enregistré l’est toujours.</p>
    <Actions>
      <Link className="button" to="/" reloadDocument>
        Retour à l’accueil
      </Link>
    </Actions>
  </Screen>
);

const router = createBrowserRouter(
  [
    {
      element: <Layout />,
      errorElement: <ErrorScreen />,
      children: [
        { index: true, element: <HomeScreen /> },
        { path: 'parler', element: <SpeakScreen /> },
        { path: 'loyers', element: <RentsScreen /> },
        { path: 'loyers/nouveau', element: <NewRentScreen /> },
        { path: 'loyers/verifier', element: <VerifyRentScreen /> },
        { path: 'loyers/recu/:receiptId', element: <ReceiptScreen /> },
        { path: 'loyers/attendu/:tenantId/:month', element: <ReminderScreen /> },
        { path: 'proprietaires', element: <OwnersScreen /> },
        { path: 'proprietaires/nouveau', element: <NewOwnerScreen /> },
        { path: 'proprietaires/:ownerId', element: <OwnerScreen /> },
        { path: 'proprietaires/:ownerId/modifier', element: <EditOwnerScreen /> },
        { path: 'proprietaires/:ownerId/envoyer', element: <ConfirmPayoutScreen /> },
        { path: 'proprietaires/:ownerId/logement', element: <NewPlaceScreen /> },
        { path: 'envois/:payoutId', element: <PayoutScreen /> },
        { path: 'logements/:homeId', element: <PlaceScreen /> },
        { path: 'logements/:homeId/modifier', element: <EditPlaceScreen /> },
        { path: 'locataires/nouveau', element: <NewTenantScreen /> },
        { path: 'locataires/:tenantId/modifier', element: <EditTenantScreen /> },
        { path: 'argent', element: <EarningsScreen /> },
        { path: 'reglages', element: <SettingsScreen /> },
        { path: 'autoriser', element: <AccessScreen /> },
        { path: 'contrats', element: <LeasesScreen /> },
        { path: 'contrats/nouveau', element: <NewLeaseScreen /> },
        { path: 'contrats/:leaseId', element: <LeaseScreen /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
);

export function App() {
  const { textSize } = usePreferences();
  const connection = useConnection();
  useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
  }, [textSize]);

  if (connection === 'loading') {
    return (
      <p className="banner saving" role="status">
        Chargement…
      </p>
    );
  }
  if (connection === 'signedOut') return <SignInScreen />;
  if (connection === 'unreachable') return <UnreachableScreen />;
  return <RouterProvider router={router} />;
}
