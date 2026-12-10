// Test-process-only preload. Production never imports this file.
// Never allow a test server to send a real Google request.
const originalFetch = globalThis.fetch;
const saved = new Set();
const failed = new Set();
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input.url || input.href);
  if (url.href === 'https://script.google.com/macros/s/local-test-only/exec') {
    const lead = JSON.parse(init.body);
    if (lead.secret !== 'browser-test-secret-not-real-1234567890') return Response.json({ok:false});
    // First modal attempt fails; first sticky attempt loses its response AFTER
    // saving. Both retries must preserve their IDs and avoid extra saved rows.
    if (!failed.has(lead.leadId)) {
      failed.add(lead.leadId);
      if (lead.source === 'Sticky Bar') { saved.add(lead.leadId); throw new Error('Simulated lost response'); }
      return Response.json({ok:false,error:'save_failed'});
    }
    const duplicate = saved.has(lead.leadId);
    saved.add(lead.leadId);
    return Response.json({ok:true,leadId:lead.leadId,duplicate});
  }
  if (['127.0.0.1','localhost'].includes(url.hostname)) return originalFetch(input, init);
  throw new Error('External request blocked by browser-test server');
};
