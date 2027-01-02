import { useEffect, useState } from 'react';
import { db } from './db';
import Printers from './printers';
import { uploadPhoto } from './photo';

const fields = { shop: 'Shop name', address: 'Address', gstin: 'GST number', cgst: 'CGST %', sgst: 'SGST %', upi: 'UPI ID', delivery_fee: 'Delivery charge ₹ (orders up to ₹299)' };
export default function Manage({ shop, run }) {
  const [tab, setTab] = useState(''), [menu, setMenu] = useState([]), [days, setDays] = useState(1), [orders, setOrders] = useState([]);
  const [add, setAdd] = useState(null), [busy, setBusy] = useState(false);
  const addItem = async e => {
    e.preventDefault(); setBusy(true);
    const f = new FormData(e.target), photo = f.get('photo');
    try {
      const v = { name: f.get('name'), category: f.get('category'), price: +f.get('price'), veg: f.get('veg') === 'on' };
      if (photo.size) v.image = await uploadPhoto(photo);
      await save(db.from('menu').insert(v), 'Item saved'); setAdd(null);
    } catch { alert('Photo upload failed. Check that photos.sql was run.'); }
    setBusy(false);
  };
  const newPhoto = id => async e => {
    try { const image = await uploadPhoto(e.target.files[0]); save(db.from('menu').update({ image }).eq('id', id), 'Photo saved'); }
    catch { alert('Photo upload failed.'); }
  };
  const loadMenu = () => db.from('menu').select('*').order('category').order('id').then(r => setMenu(r.data || []));
  const save = async (q, ok) => { await run(q, ok); loadMenu(); };
  useEffect(() => { if (tab === 'Menu') loadMenu(); }, [tab]);
  useEffect(() => {
    if (tab !== 'Sales') return;
    const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - days + 1);
    db.from('orders').select('amount, items(name,price,qty)').eq('open', false).gte('paid_at', from.toISOString()).then(r => setOrders(r.data || []));
  }, [tab, days]);
  const revenue = orders.reduce((a, o) => a + Number(o.amount ?? o.items.reduce((x, i) => x + i.price * i.qty, 0)), 0);
  const sold = {};
  orders.forEach(o => o.items.forEach(i => { sold[i.name] = (sold[i.name] || 0) + i.qty; }));
  return <>
    <p>{['Menu', 'Sales', 'Settings'].map(t => <button key={t} className={tab === t ? 'go' : ''} onClick={() => setTab(tab === t ? '' : t)}>{t}</button>)}</p>
    {tab === 'Settings' && <form onSubmit={e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); v.cgst = +v.cgst; v.sgst = +v.sgst; v.delivery_fee = +v.delivery_fee || 0; run(db.from('settings').update(v).eq('id', 1), 'Settings saved'); }}>
      {Object.entries(fields).map(([k, label]) => <label className="row" key={k}>{label}<input name={k} defaultValue={shop[k] ?? ''} type={k.endsWith('gst') ? 'number' : 'text'} step="0.01" /></label>)}
      <button className="go">Save</button> <button type="button" onClick={() => navigator.geolocation.getCurrentPosition(p => run(db.from('settings').update({ shop_lat: p.coords.latitude, shop_lng: p.coords.longitude }).eq('id', 1), 'Shop location saved'), () => alert('Allow location to save it.'), { enableHighAccuracy: true })}>Use this place as shop location{shop.shop_lat ? ' ✓' : ''}</button></form>}
    {tab === 'Settings' && <Printers />}
    {tab === 'Menu' && <>
      <button className="go" onClick={() => setAdd('')}>＋ Add food item</button>
      {add !== null && <div className="modal"><form key={add} onSubmit={addItem}>
        <h3>New food item</h3>
        <input name="name" placeholder="Food name" required />
        <input name="category" placeholder="Category" list="cats" defaultValue={add} required />
        <input name="price" type="number" min="1" placeholder="Price ₹" required />
        <label><input name="veg" type="checkbox" /> Veg</label>
        <label>Photo <input name="photo" type="file" accept="image/*" /></label>
        <span><button className="go" disabled={busy}>Save</button> <button type="button" onClick={() => setAdd(null)}>Close</button></span>
        <datalist id="cats">{[...new Set(menu.map(m => m.category))].map(c => <option key={c} value={c} />)}</datalist></form></div>}
      {menu.map(m => <div className="row" key={m.id}><span>{m.image && <img className="food" src={m.image} alt="" />}{m.name}<br /><small>{m.category}{!m.active && ' (hidden)'}</small></span>
        <span><input type="number" min="1" style={{ width: 70 }} defaultValue={m.price} onBlur={e => +e.target.value > 0 && +e.target.value !== m.price && save(db.from('menu').update({ price: +e.target.value }).eq('id', m.id), 'Price saved')} />
          <button onClick={() => save(db.from('menu').update({ active: !m.active }).eq('id', m.id), m.active ? 'Item hidden' : 'Item shown')}>{m.active ? 'Hide' : 'Show'}</button><label className="file">Photo<input type="file" accept="image/*" hidden onChange={newPhoto(m.id)} /></label>{m.image && <button onClick={() => confirm('Remove this photo?') && save(db.from('menu').update({ image: null }).eq('id', m.id), 'Photo removed')}>Remove photo</button>}</span></div>)}
    </>}
    {tab === 'Sales' && <div className="print">
      <p>{[['Day', 1], ['Week', 7], ['Month', 30], ['Year', 365]].map(([l, d]) => <button key={l} className={days === d ? 'go' : ''} onClick={() => setDays(d)}>{l}</button>)}</p>
      <h3>{days === 1 ? 'Today' : `Last ${days} days`}: ₹{revenue.toFixed(2)}, {orders.length} bills</h3>
      {Object.entries(sold).sort((a, b) => b[1] - a[1]).map(([n, q]) => <div className="row" key={n}><span>{n}</span><b>{q}</b></div>)}
      <button onClick={() => window.print()}>Print or save as PDF</button></div>}
  </>;
}
