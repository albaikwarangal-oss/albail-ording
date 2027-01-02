import Link from 'next/link';
import { useEffect, useState } from 'react';
import { db, total } from '../lib/db';
import Invoice, { sums, Kot } from '../lib/invoice';
import { beep } from '../lib/beep';
import { silentPrint, get as pref } from '../lib/printer';
import Manage from '../lib/manage';

export default function Admin() {
  const [user, setUser] = useState(null), [tables, setTables] = useState([]), [sel, setSel] = useState(null);
  const [slip, setSlip] = useState(''), [shop, setShop] = useState(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [note, setNote] = useState(null);
  const toast = (text, bad) => { if (!text) return; setNote({ text, bad }); clearTimeout(window.__t); window.__t = setTimeout(() => setNote(null), 2500); };
  useEffect(() => {
    db.auth.getSession().then(r => setUser(r.data.session?.user || null));
    const { data } = db.auth.onAuthStateChange((e, s) => setUser(s?.user || null));
    return () => data.subscription.unsubscribe();
  }, []);
  const load = async () => {
    const t = await db.from('tables').select('*, orders(*, items(*))').order('id');
    setTables(t.data || []);
    const s = await db.from('settings').select('*').eq('id', 1).single();
    setShop(s.data);
  };
  useEffect(() => { if (!user) return; load(); const i = setInterval(load, 4000); return () => clearInterval(i); }, [user]);
  const run = async (q, ok) => { const { error } = await q; setMsg(''); toast(error ? error.message : ok, !!error); load(); return !error; };
  const login = async e => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({ email: e.target.email.value, password: e.target.password.value });
    setMsg(error ? 'Wrong email or password.' : '');
  };
  const claims = tables.flatMap(t => t.orders.filter(o => o.open && o.paid_claim).map(() => t.name)).join(', ');
  useEffect(() => { if (claims) beep(2); }, [claims]);
  if (!user) return <main><h2>Staff login</h2><form onSubmit={login}><input name="email" type="email" placeholder="Email" /> <input name="password" type="password" placeholder="Password" /> <button className="go">Log in</button></form><p>{msg}</p></main>;
  const open = t => t?.orders.find(o => o.open);
  const state = o => !o ? ['free', 'Free'] : o.paid_claim ? ['paid', '₹ Says paid'] : o.bill_requested ? ['bill', 'Bill asked'] : o.items.some(i => !i.sent) ? ['new', '🔔 New order'] : o.ready_at ? ['free', 'Ready'] : ['cook', 'Preparing'];
  const addTable = async floor => {
    setBusy(true);
    const n = Math.max(0, ...tables.filter(t => t.name[0] === floor).map(t => +t.name.slice(1) || 0)) + 1;
    await run(db.from('tables').insert({ name: floor + n }), 'Table ' + floor + n + ' created');
    await load(); setBusy(false);
  };
  const table = tables.find(t => t.id === sel), o = open(table);
  const print = (slip, kind) => {
    setSlip(slip);
    // wait for the logo to load, or it prints blank
    setTimeout(() => Promise.all([...document.querySelectorAll('.print img')].map(i => i.decode().catch(() => {}))).then(async () => {
      if (pref('mode') !== 'qz') return window.print();
      try { await silentPrint(kind, document.querySelector('.print').innerHTML); toast(kind === 'kitchen' ? 'Sent to kitchen' : 'Bill printed'); }
      catch (e) { toast((e.message || 'QZ Tray not running') + '. Using print window.', true); window.print(); }
    }), 200);
  };
  const send = async () => {
    const fresh = o.items.filter(i => !i.sent);
    if (pref('mode') !== 'qz') return run(db.from('items').update({ sent: true }).in('id', fresh.map(i => i.id)), 'Sent to kitchen');
    const k = await db.rpc('next_kot');
    if (k.error) return setMsg(k.error.message);
    print(<Kot kot={k.data} table={table.name} items={fresh.filter(i => i.name !== 'Delivery charge')} />, 'kitchen');
    run(db.from('items').update({ sent: true, printed: true }).in('id', fresh.map(i => i.id)));
  };
  return <>
    <header><h1>Al-Baik admin</h1><Link href="/qr" style={{ color: '#fff' }}>QR codes</Link> <button onClick={() => db.auth.signOut()}>Log out</button></header>
    <main>
      {claims && <p className="tag paid">Payment reported: {claims}. Check your UPI app, then press Paid, free table.</p>}
      {note && <div className={'toast' + (note.bad ? ' bad' : '')}>{note.text}</div>}
      <p>{msg}</p>
      {[['G', 'Ground floor'], ['F', 'First floor']].map(([f, label]) => <section key={f}>
        <h3>{label}</h3>
        {tables.filter(t => t.name[0] === f).map(t => { const [c, l] = state(open(t)); return <button key={t.id} onClick={() => setSel(t.id)}>{t.name} <span className={'tag ' + c}>{l}</span></button>; })}
        <button className="go" disabled={busy} onClick={() => addTable(f)}>Create new {label.toLowerCase()} table</button>
      </section>)}
      <section><h3>Online orders</h3>
        {tables.filter(t => t.name[0] === 'O' && open(t)).map(t => { const [c, l] = state(open(t)); return <button key={t.id} onClick={() => setSel(t.id)}>{t.name} {t.mode} <span className={'tag ' + c}>{l}</span></button>; })}
        <p><a href="/order" target="_blank">Online order link</a></p></section>
      {o && table.mode && <p><b>{o.customer}</b> · <a href={`tel:${table.phone}`}>{table.phone}</a> · {table.mode}<br />{table.address} {table.lat && <a href={`https://www.google.com/maps?q=${table.lat},${table.lng}`} target="_blank">Open map</a>}</p>}
      {o && <>
        <h2>{table.name} {o.customer}</h2>
        {o.items.map(i => <div className="row" key={i.id}><span>{i.qty} × {i.name}{!i.sent && ' (new)'}</span>
          <span>₹{i.price * i.qty} <button onClick={() => confirm('Cancel this item?') && run(db.from('items').delete().eq('id', i.id), 'Item cancelled')}>Cancel</button></span></div>)}
        <div className="row"><b>Total</b><b>₹{sums(o.items, shop).total}</b></div>
        <button className="go" disabled={!o.items.some(i => !i.sent)} onClick={send}>Send to kitchen</button>
        <button disabled={o.items.some(i => !i.sent)} onClick={() => run(db.from('orders').update({ ready_at: new Date().toISOString() }).eq('id', o.id), 'Customer notified')}>Food ready</button>
        <button onClick={() => print(<Invoice shop={shop} no={o.bill_no} token={o.token} name={o.customer} table={table.name} items={o.items} />, 'bill')}>Print bill</button>
        <button onClick={() => confirm('Payment received?') && run(db.from('orders').update({ open: false, paid_at: new Date().toISOString(), amount: sums(o.items, shop).total }).eq('id', o.id), 'Payment saved, table is free')}>Paid, free table</button>
        <button onClick={() => confirm('Cancel the whole order?') && run(db.from('orders').delete().eq('id', o.id), 'Order cancelled')}>Cancel order</button>
      </>}
      {shop && <Manage shop={shop} run={run} />}
      <div className="print">{slip}</div>
    </main>
  </>;
}
