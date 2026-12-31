import Link from 'next/link';
import { useEffect, useState } from 'react';
import { db, total } from '../lib/db';
import Invoice, { sums, Kot } from '../lib/invoice';
import Manage from '../lib/manage';

export default function Admin() {
  const [user, setUser] = useState(null), [tables, setTables] = useState([]), [sel, setSel] = useState(null);
  const [slip, setSlip] = useState(''), [shop, setShop] = useState(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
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
  const run = async q => { const { error } = await q; setMsg(error ? error.message : ''); load(); };
  const login = async e => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({ email: e.target.email.value, password: e.target.password.value });
    setMsg(error ? 'Wrong email or password.' : '');
  };
  if (!user) return <main><h2>Staff login</h2><form onSubmit={login}><input name="email" type="email" placeholder="Email" /> <input name="password" type="password" placeholder="Password" /> <button className="go">Log in</button></form><p>{msg}</p></main>;
  const open = t => t?.orders.find(o => o.open);
  const state = o => !o ? ['free', 'Free'] : o.bill_requested ? ['bill', 'Bill asked'] : o.items.some(i => !i.sent) ? ['new', '🔔 New order'] : ['cook', 'Preparing'];
  const addTable = async floor => {
    setBusy(true);
    const n = Math.max(0, ...tables.filter(t => t.name[0] === floor).map(t => +t.name.slice(1) || 0)) + 1;
    await run(db.from('tables').insert({ name: floor + n }));
    await load(); setBusy(false);
  };
  const table = tables.find(t => t.id === sel), o = open(table);
  const print = text => { setSlip(text); setTimeout(() => window.print(), 200); };
  const send = async () => {
    const fresh = o.items.filter(i => !i.sent);
    const k = await db.rpc('next_kot');
    if (k.error) return setMsg(k.error.message);
    print(<Kot kot={k.data} table={table.name} items={fresh} />);
    run(db.from('items').update({ sent: true }).in('id', fresh.map(i => i.id)));
  };
  return <>
    <header><h1>Al-Baik admin</h1><Link href="/qr" style={{ color: '#fff' }}>QR codes</Link> <button onClick={() => db.auth.signOut()}>Log out</button></header>
    <main>
      <p>{msg}</p>
      {tables.map(t => { const [c, l] = state(open(t)); return <button key={t.id} onClick={() => setSel(t.id)}>{t.name} <span className={'tag ' + c}>{l}</span></button>; })}
      <p>{[['G', 'ground'], ['F', 'first floor']].map(([f, l]) => <button key={f} className="go" disabled={busy} onClick={() => addTable(f)}>New {l} table</button>)}</p>
      {o && <>
        <h2>{table.name} {o.customer}</h2>
        {o.items.map(i => <div className="row" key={i.id}><span>{i.qty} × {i.name}{!i.sent && ' (new)'}</span>
          <span>₹{i.price * i.qty} <button onClick={() => confirm('Cancel this item?') && run(db.from('items').delete().eq('id', i.id))}>Cancel</button></span></div>)}
        <div className="row"><b>Total</b><b>₹{sums(o.items, shop).total}</b></div>
        <button className="go" disabled={!o.items.some(i => !i.sent)} onClick={send}>Send to kitchen</button>
        <button onClick={() => print(<Invoice shop={shop} no={o.bill_no} token={o.token} name={o.customer} table={table.name} items={o.items} />)}>Print bill</button>
        <button onClick={() => confirm('Payment received?') && run(db.from('orders').update({ open: false, paid_at: new Date().toISOString(), amount: sums(o.items, shop).total }).eq('id', o.id))}>Paid, free table</button>
        <button onClick={() => confirm('Cancel the whole order?') && run(db.from('orders').delete().eq('id', o.id))}>Cancel order</button>
      </>}
      {shop && <Manage shop={shop} run={run} />}
      <div className="print">{slip}</div>
    </main>
  </>;
}
