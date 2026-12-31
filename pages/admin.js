import Link from 'next/link';
import { useEffect, useState } from 'react';
import { db, total } from '../lib/db';

export default function Admin() {
  const [user, setUser] = useState(null), [tables, setTables] = useState([]), [sel, setSel] = useState(null);
  const [slip, setSlip] = useState(''), [sales, setSales] = useState(0), [msg, setMsg] = useState('');
  useEffect(() => { 
    db.auth.getSession().then(r => setUser(r.data.session?.user || null));
    const { data } = db.auth.onAuthStateChange((e, s) => setUser(s?.user || null));
    return () => data.subscription.unsubscribe();
  }, []);
  const load = async () => {
    const t = await db.from('tables').select('*, orders(*, items(*))').order('id');
    setTables(t.data || []);
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const s = await db.from('orders').select('items(price,qty)').eq('open', false).gte('paid_at', day.toISOString());
    setSales(total((s.data || []).flatMap(o => o.items)));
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
  const table = tables.find(t => t.id === sel), o = open(table);
  const print = text => { setSlip(text); setTimeout(() => window.print(), 200); };
  const text = list => list.map(i => `${i.qty} x ${i.name}`).join('\n');
  const send = async () => {
    const fresh = o.items.filter(i => !i.sent);
    print(`KITCHEN\n${table.name}\n\n${text(fresh)}`);
    run(db.from('items').update({ sent: true }).in('id', fresh.map(i => i.id)));
  };
  return <>
    <header><h1>Al-Baik admin</h1><Link href="/qr" style={{ color: '#fff' }}>QR codes</Link> <button onClick={() => db.auth.signOut()}>Log out</button></header>
    <main>
      <p>{msg}</p>
      {tables.map(t => { const [c, l] = state(open(t)); return <button key={t.id} onClick={() => setSel(t.id)}>{t.name} <span className={'tag ' + c}>{l}</span></button>; })}
      <button className="go" onClick={() => run(db.from('tables').insert({ name: `Table ${tables.length + 1}` }))}>Create new table</button>
      {o && <>
        <h2>{table.name}</h2>
        {o.items.map(i => <div className="row" key={i.id}><span>{i.qty} × {i.name}{!i.sent && ' (new)'}</span>
          <span>₹{i.price * i.qty} <button onClick={() => confirm('Cancel this item?') && run(db.from('items').delete().eq('id', i.id))}>Cancel</button></span></div>)}
        <div className="row"><b>Total</b><b>₹{total(o.items)}</b></div>
        <button className="go" disabled={!o.items.some(i => !i.sent)} onClick={send}>Send to kitchen</button>
        <button onClick={() => print(`AL-BAIK\n${table.name}\n\n${o.items.map(i => `${i.qty} x ${i.name}  Rs ${i.price * i.qty}`).join('\n')}\n\nTOTAL Rs ${total(o.items)}`)}>Print bill</button>
        <button onClick={() => confirm('Payment received?') && run(db.from('orders').update({ open: false, paid_at: new Date().toISOString() }).eq('id', o.id))}>Paid, free table</button>
        <button onClick={() => confirm('Cancel the whole order?') && run(db.from('orders').delete().eq('id', o.id))}>Cancel order</button>
      </>}
      <h3>Today’s paid sales: ₹{sales}</h3>
      <h3>UPI ID for payment QR</h3>
      <form onSubmit={e => { e.preventDefault(); run(db.from('settings').update({ upi: e.target.upi.value.trim() }).eq('id', 1)); }}><input name="upi" placeholder="name@bank" /> <button>Save</button></form>
      <pre className="print">{slip}</pre>
    </main>
  </>;
}
