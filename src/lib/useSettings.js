import { useEffect, useState } from 'react';
import { fetchSettings, subscribeToTables } from './api';

const DEFAULTS = {
  studio_name: 'Titiknol Creative', wa_number: '', studio_email: '', studio_address: '',
  open_hours: '', instagram_url: '', tiktok_url: '', youtube_url: '', refund_full_days: '3', settlement_due_days: '1',
};
let cache = null;
let inflight = null;

export function useSettings() {
  const [s, setS] = useState(cache || DEFAULTS);
  useEffect(() => {
    let mounted = true;
    const sync = () => {
      inflight = fetchSettings()
        .then((r) => { cache = { ...DEFAULTS, ...r }; return cache; })
        .catch(() => cache || DEFAULTS)
        .finally(() => { inflight = null; });
      inflight.then((next) => { if (mounted) setS(next); });
    };
    if (!cache) sync();
    const unsubscribe = subscribeToTables(['site_settings'], sync, { channelName: 'public-settings' });
    return () => { mounted = false; unsubscribe(); };
  }, []);
  return s;
}
