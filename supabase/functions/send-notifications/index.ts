// Mengirim notifikasi yang antre: email + WhatsApp.
// Dipanggil pg_cron (header x-cron-secret, dicek ke Vault lewat cron_secret_ok) atau service role.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { json } from '../_shared/http.ts';
import { processQueue } from '../_shared/email.ts';
import { processWaQueue } from '../_shared/whatsapp.ts';

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const envSecret = Deno.env.get('CRON_SECRET');
  const cronHeader = req.headers.get('x-cron-secret') ?? '';
  const bearer = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  let ok = bearer === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || (!!envSecret && cronHeader === envSecret);
  if (!ok && cronHeader) {
    const { data } = await admin.rpc('cron_secret_ok', { p_secret: cronHeader });
    ok = data === true;
  }
  if (!ok) return json({ error: 'unauthorized' }, 401);
  const [email, whatsapp] = await Promise.all([
    processQueue(admin, 50),
    processWaQueue(admin, 30).catch((e) => ({ error: String((e as Error).message) })),
  ]);
  return json({ ...email, whatsapp });
});
