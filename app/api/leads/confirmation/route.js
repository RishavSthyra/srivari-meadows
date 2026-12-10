import { consumeReceipt } from '../../../../lib/leads-server.mjs';

export const runtime = 'nodejs';

export async function POST(request) {
  return consumeReceipt(request);
}
