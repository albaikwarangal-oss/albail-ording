import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { beep } from '../../lib/beep';
import { db, total } from '../../lib/db';
import Invoice, { sums } from '../../lib/invoice';

export default function Table() {
  const { token } = useRouter().query;
  const [menu, setMenu] = useState([]), [bill, setBill] = useState(null), [cart, setCart] = useState({});
  const [pay, setPay] = useState(false), [qr, setQr] = useState(''), [msg, setMsg] = useState(''), [who, setWho] = useState('');
  const load = async () => {
    const { data, error } = await db.rpc('get_bill', { t: token });
    if (error) setMsg('This table link is not valid. Please ask our staff.'); else setBill(data);
  };
  useEffect(() => {
    if (!token) return;
    db.rpc('get_menu').then(r => setMenu(r.data || []));
    load(); const i = setInterval(load, 5000); return () => clearInterval(i);
  }, [token]);
  useEffect(() => { if (bill?.ready) beep(); }, [bill?.ready]);
  const name = useRouter().query.who;
  useEffect(() => { if (name) setWho(String(name)); }, [name]);
  const change = (id, d) => setCart(c => ({ ...c, [id]: Math.max(0, Math.min(20, (c[id] || 0) + d)) }));
  const lines = menu.filter(m => cart[m.id]).map(m => ({ ...m, qty: cart[m.id] }));
  const order = async () => {
    const { error } = await db.rpc('place_order', { t: token, cart: lines.map(l => ({ id: l.id, qty: l.qty })), who });
    if (error) return setMsg('Order not sent. Please try again.');
    setCart({}); setMsg('Order received. To cancel, please ask our staff.'); load();
  };
  const due = sums(bill?.items || [], bill?.shop).total;
  const payQr = async () => setQr(await QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(bill.upi)}&pn=Al-Baik&am=${due}&cu=INR`));
  if (!bill) return <main><p>{msg || 'Loading menu'}</p></main>;
  return <>
    <header><h1><img src="/logo.png" alt="" />Al-Baik</h1>{bill.table}</header>
    <main>
      <p>{msg}</p>
      {bill.ready && <div className="ready">Your food is ready!</div>}
      {!bill.name && !pay && <input placeholder="Your name (optional)" maxLength={40} value={who} onChange={e => setWho(e.target.value)} />}
      {due > 0 && <button className="go" onClick={() => { setPay(!pay); setQr(''); }}>{pay ? 'Back to menu' : `Pay ₹${due}`}</button>}
      {pay ? <>
        <Invoice shop={bill.shop} no={bill.no} token={bill.token} name={bill.name} table={bill.table} items={bill.items} />
        <button onClick={async () => { const { error } = await db.rpc('ask_bill', { t: token }); setMsg(error ? 'Please call our staff.' : 'Bill requested.'); }}>Ask for bill</button>
        <button disabled={bill.claimed} onClick={async () => { const { error } = await db.rpc('claim_paid', { t: token }); setMsg(error ? 'Please tell our staff.' : 'Staff are checking your payment.'); load(); }}>I have paid</button>
        {bill.upi && <p><a className="upi" href={`upi://pay?pa=${encodeURIComponent(bill.upi)}&pn=Al-Baik&am=${due}&cu=INR&tn=${encodeURIComponent('Table ' + bill.table)}`}>Pay with UPI app (PhonePe, GPay, Paytm)</a></p>}
        {bill.upi && <button className="go" onClick={payQr}>Pay by QR</button>}
        {qr && <><p>Scan to pay ₹{due}, then tap I have paid.</p><img src={qr} alt="Payment QR" width="220" /></>}
      </> : [...new Set(menu.map(m => m.category))].map(c => <section key={c}>
        <h2>{c}</h2>
        {menu.filter(m => m.category === c).map(m => <div className="row" key={m.id}>
          <span className={m.veg ? 'veg' : ''}>{m.image && <img className="food" src={m.image} alt="" />}{m.name}<br />₹{m.price}</span>
          <span>{cart[m.id] > 0 && <><button onClick={() => change(m.id, -1)}>−</button>{cart[m.id]}</>}<button className="go" onClick={() => change(m.id, 1)}>+</button></span>
        </div>)}
      </section>)}
    </main>
    {!pay && lines.length > 0 && <div className="bar"><button className="go" onClick={order}>Place order ₹{total(lines)}</button></div>}
  </>;
}
