import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { db } from '../lib/db';

export default function Codes() {
  const [list, setList] = useState([]);
  useEffect(() => {
    db.from('tables').select('*').order('id').then(async ({ data }) => setList(await Promise.all((data || []).map(async t =>
      ({ ...t, img: await QRCode.toDataURL(`${location.origin}/t/${t.token}`, { width: 400 }) })))));
  }, []);
  return <main className="print"><h2>Table QR codes</h2>
    {!list.length && <p>Log in on the admin page first.</p>}
    {list.length > 0 && <button onClick={() => window.print()}>Print all</button>}
    {list.map(t => <div key={t.id}><h3>{t.name}</h3><img src={t.img} alt={t.name} width="200" /><br /><a href={t.img} download={`${t.name}.png`}>Download</a></div>)}
  </main>;
}
