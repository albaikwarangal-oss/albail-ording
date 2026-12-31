import Link from 'next/link';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { db } from '../lib/db';

export default function Codes() {
  const [list, setList] = useState(null), [msg, setMsg] = useState('');
  const load = async () => {
    const { data } = await db.from('tables').select('*').order('id');
    setList(await Promise.all((data || []).map(async t =>
      ({ ...t, img: await QRCode.toDataURL(`${location.origin}/t/${t.token}`, { width: 500 }) }))));
  };
  useEffect(() => { load(); window.addEventListener('focus', load); return () => window.removeEventListener('focus', load); }, []);
  const remove = async t => {
    if (!confirm(`Remove ${t.name}? Its printed QR code will stop working.`)) return;
    const busy = await db.from('orders').select('id').eq('table_id', t.id).eq('open', true);
    if (busy.error || busy.data.length) return setMsg(`${t.name} has an open order. Finish or cancel it first.`);
    const keep = await db.from('orders').update({ table_id: null }).eq('table_id', t.id).eq('open', false);
    const gone = keep.error ? keep : await db.from('tables').delete().eq('id', t.id);
    setMsg(gone.error ? gone.error.message : `${t.name} removed`);
    load();
  };
  return <main style={{ maxWidth: 900 }}>
    <h2>Table QR codes</h2>
    <p><Link href="/admin">Back to admin</Link> {list?.length > 0 && <button className="go" onClick={() => window.print()}>Print all</button>} {msg}</p>
    {list?.length === 0 && <p>No tables found. Log in on the admin page first.</p>}
    <div className="print">
      {[['G', 'Ground floor'], ['F', 'First floor']].map(([f, label]) => <section key={f}>
        <h3 className="noprint">{label}</h3>
        <div className="cards">{(list || []).filter(t => t.name[0] === f).map(t => <div className="card" key={t.id}>
          <img src="/logo.png" alt="Al-Baik" width="80" />
          <div className="tname">Table {t.name}</div>{label}
          <img src={t.img} alt={`QR for ${t.name}`} width="210" />
          <b>Scan to see the menu and order</b>
          <small>Powered by Webly</small>
          <p className="noprint"><a href={t.img} download={`${t.name}.png`}>Download QR</a> <button onClick={() => remove(t)}>Remove</button></p>
        </div>)}</div>
      </section>)}
    </div>
  </main>;
}
