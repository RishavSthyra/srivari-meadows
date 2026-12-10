import { submitLead } from '../../../lib/leads-server.mjs';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(request) {
  return submitLead(request);
}
