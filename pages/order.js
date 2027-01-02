import { useRouter } from 'next/router';
import { useState } from 'react';
import { db } from '../lib/db';

export default function Online() {
  const router = useRouter();
  const [how, setHow] = useState('takeaway'), [pos, setPos] = useState(null), [msg, setMsg] = useState('');
  const locate = () => navigator.geolocation.getCurrentPosition(
    p => { setPos(p.coords); setMsg('Location added. We check the 5 km limit when you continue.'); },
    () => setMsg('Location not shared. Please choose Takeaway.'), { enableHighAccuracy: true });
  const go = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (how === 'delivery' && !pos) return setMsg('Please share your location first.');
    const { data, error } = await db.rpc('start_online', { who: f.who, ph: f.phone, how, addr: f.addr || '', la: pos?.latitude ?? null, lo: pos?.longitude ?? null });
    if (error) {
      if (error.message.includes('too far')) { setHow('takeaway'); return setMsg('You are outside our 5 km delivery area. Takeaway is available.'); }
      return setMsg('Please check your details, or call the restaurant.');
    }
    router.push(`/t/${data}?who=${encodeURIComponent(f.who)}`);
  };
  return <><header><h1><img src="/logo.png" alt="" />Al-Baik online order</h1></header>
    <main>
      <p>{['takeaway', 'delivery'].map(k => <button key={k} className={how === k ? 'go' : ''} onClick={() => setHow(k)}>{k === 'delivery' ? 'Home delivery' : 'Takeaway'}</button>)}</p>
      <form onSubmit={go} className="stack">
        <input name="who" placeholder="Your name" maxLength={40} required />
        <input name="phone" placeholder="10-digit mobile number" pattern="[0-9]{10}" inputMode="numeric" required />
        {how === 'delivery' && <><input name="addr" placeholder="Full delivery address" minLength={5} required />
          <button type="button" onClick={locate}>Share my location</button><small>Free delivery above ₹299, within 5 km.</small></>}
        <button className="go">See the menu</button>
      </form>
      <p>{msg}</p>
    </main></>;
}
