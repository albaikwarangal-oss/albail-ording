const r = n => Math.round(n * 100) / 100;
export function sums(items, s = {}) {
  const sub = items.reduce((a, i) => a + i.price * i.qty, 0);
  const cgst = r(sub * (s.cgst || 0) / 100), sgst = r(sub * (s.sgst || 0) / 100);
  return { sub, cgst, sgst, total: r(sub + cgst + sgst) };
}
export default function Invoice({ shop = {}, no, table, items }) {
  const t = sums(items, shop);
  const row = (a, b) => <div className="line" key={a}><span>{a}</span><span>{b}</span></div>;
  return <div className="invoice">
    <center><img src="/logo.png" alt="" width="90" /><br /><b>{shop.shop}</b><br />{shop.address}<br />{shop.gstin && `GSTIN: ${shop.gstin}`}</center>
    <hr />{row(`Bill No: ${no}`, table)}{row('Date', new Date().toLocaleString('en-IN'))}<hr />
    {items.map((i, n) => <div className="line" key={n}><span>{i.qty} x {i.name} @ {i.price}</span><span>{(i.qty * i.price).toFixed(2)}</span></div>)}
    <hr />{row('Subtotal', t.sub.toFixed(2))}
    {shop.cgst > 0 && row(`CGST ${shop.cgst}%`, t.cgst.toFixed(2))}
    {shop.sgst > 0 && row(`SGST ${shop.sgst}%`, t.sgst.toFixed(2))}
    <b>{row('TOTAL', '₹' + t.total.toFixed(2))}</b><hr /><center>Thank you. Visit again!</center>
  </div>;
}
