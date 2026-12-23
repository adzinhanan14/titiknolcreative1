import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { rupiah, wasPrice, durationLabel } from '../lib/api';
import { splitList } from '../lib/format';
import SpotlightCard from './reactbits/SpotlightCard';
import StarBorder from './reactbits/StarBorder';
import Magnet from './reactbits/Magnet';
import Reveal from './Reveal';

export default function Plans({ packages, serviceId }) {
  return (
    <div className="plans">
      {packages.map((p, i) => (
        <Reveal key={p.id || p.name} delay={i * 0.08}>
          <SpotlightCard className="plan" spotlightColor="#c9a36e" intensity={0.18} style={{ background: '#171613', height: '100%' }}>
            <h3>{p.name}</h3>
            <div className="price">{wasPrice(p) && <s className="price-was">{wasPrice(p)}</s>}{rupiah(p.price)}</div>
            <div className="dp">DP 50% = {rupiah(Number(p.price) / 2)}{p.duration_minutes ? ` · ${durationLabel(p.duration_minutes)}` : ''}</div>
            <ul>
              {splitList(p.facilities).map((f) => <li key={f}><Check size={16} /> {f}</li>)}
              {!p.facilities && p.description && <li><Check size={16} /> {p.description}</li>}
            </ul>
            <Magnet padding={60} magnetStrength={4}>
              <StarBorder as={Link} to={p.id ? `/book/new?package=${p.id}${serviceId ? `&service=${serviceId}` : ''}` : '/book/new'} color="#c9a36e" radius={99} className="plan-cta">Pilih paket</StarBorder>
            </Magnet>
          </SpotlightCard>
        </Reveal>
      ))}
    </div>
  );
}
