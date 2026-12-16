// Mengirim email yang antre. Dipanggil pg_cron (header x-cron-secret) atau service role.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { json } from '../_shared/http.ts';
import { processQueue } from '../_shared/email.ts';

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  const bearer = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const ok = (secret && req.headers.get('x-cron-secret') === secret) || bearer === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!ok) return json({ error: 'unauthorized' }, 401);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  return json(await processQueue(admin, 50));
});
