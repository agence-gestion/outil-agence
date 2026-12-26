import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { pipeline } from '@supabase/middleware';
import { withOAuthProtectedResource, withSupabase } from '@supabase/server';
import { z } from 'zod';
import { readAll } from '../../../src/data/read.ts';
import { monthOf, today } from '../../../src/domain/dates.ts';
import { agencyEarnings, owedToOwners, unpaidRents } from '../../../src/domain/reports.ts';
import type { AgencyData } from '../../../src/domain/types.ts';

/*
 * Connecteur Claude (MCP), en lecture seule. Chaque demande passe avec l'accès de la personne
 * connectée : ce sont les règles de la base qui limitent ce qu'elle voit. Aucune clé secrète ici.
 */
type Client = Parameters<typeof readAll>[0];

async function loadRents(client: Client): Promise<AgencyData> {
  const [owners, homes, tenants, payments] = await Promise.all([
    readAll(client, 'owners'),
    readAll(client, 'homes'),
    readAll(client, 'tenants'),
    readAll(client, 'payments'),
  ]);
  return { owners, homes, tenants, payments, payouts: [], leases: [] };
}

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

const reply = (report: object) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(report) }],
});

function createServer(client: Client) {
  const server = new McpServer({ name: 'outil-agence', version: '1.0.0' });

  server.registerTool(
    'loyers_impayes',
    {
      title: 'Loyers pas encore payés',
      description:
        'Qui n’a pas payé son loyer : ceux de ce mois-ci et les retards plus anciens, avec le reste à payer, la date limite et les jours de retard (0 = pas encore en retard).',
      inputSchema: z.object({}),
      annotations: READ_ONLY,
    },
    async () => reply(unpaidRents(await loadRents(client), today())),
  );

  server.registerTool(
    'argent_a_reverser',
    {
      title: 'Argent à reverser aux propriétaires',
      description:
        'Combien envoyer à chaque propriétaire : loyers reçus, moins la commission de l’agence, pas encore envoyés.',
      inputSchema: z.object({}),
      annotations: READ_ONLY,
    },
    async () => reply(owedToOwners(await loadRents(client), today())),
  );

  server.registerTool(
    'gains_agence',
    {
      title: 'Gains de l’agence',
      description:
        'Ce que l’agence a gagné (ses commissions) par mois, selon la date où les loyers ont été reçus.',
      inputSchema: z.object({
        dernier_mois: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
          .optional()
          .describe('Dernier mois voulu, AAAA-MM. Par défaut : le mois en cours.'),
        nombre_de_mois: z.number().int().min(1).max(24).default(1),
      }),
      annotations: READ_ONLY,
    },
    async ({ dernier_mois, nombre_de_mois }) => {
      const now = today();
      const data = await loadRents(client);
      return reply(agencyEarnings(data, now, dernier_mois ?? monthOf(now), nombre_de_mois));
    },
  );

  return server;
}

Deno.serve(
  pipeline(
    [withOAuthProtectedResource(), withSupabase({ auth: 'user' })],
    (request, { supabase }) =>
      createMcpHandler(() => createServer(supabase), {
        onerror: (error) => console.error('Demande refusée', error),
      }).fetch(request),
  ),
);
