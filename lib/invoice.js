const r = n => Math.round(n * 100) / 100;
// Menu prices already include GST, so tax is worked backwards from the total.
export function sums(items, s = {}) {
  const total = items.reduce((a, i) => a + i.price * i.qty, 0);
  const sub = r(total * 100 / (100 + Number(s.cgst || 0) + Number(s.sgst || 0)));
  const cgst = r(sub * (s.cgst || 0) / 100), sgst = r(sub * (s.sgst || 0) / 100);
  return { sub, cgst, sgst, off: r(total - sub - cgst - sgst), total };
}
export const stamp = () => new Date().toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function Invoice({ shop = {}, no, token, name, table, items }) {
  const t = sums(items, shop), rate = 100 + Number(shop.cgst || 0) + Number(shop.sgst || 0);
  const line = (a, b) => <div className="line"><span>{a}</span><span>{b}</span></div>;
  return <div className="slip">
    <center><img src="/logo.png" alt="" width="120" /><div className="big">{shop.shop}</div>{shop.address}<br />{shop.gstin}</center>
    <hr />Name: {name}<hr />
    {line(`Date: ${stamp()}`, `Dine In: ${table}`)}
    {line('Cashier: biller', `Bill No.: ${no}`)}
    Token No.: {token}<hr />
    <table><thead><tr><th>Item</th><th>Qty.</th><th>Price</th><th>Amount</th></tr></thead><tbody>
      {items.map((i, n) => <tr key={n}><td>{i.name}</td><td>{i.qty}</td><td>{(i.price * 100 / rate).toFixed(2)}</td><td>{(i.price * i.qty * 100 / rate).toFixed(2)}</td></tr>)}
    </tbody></table><hr />
    {line(`Total Qty: ${items.reduce((a, i) => a + i.qty, 0)}   Sub Total`, t.sub.toFixed(2))}
    {line(`CGST@${shop.cgst} ${shop.cgst}%`, t.cgst.toFixed(2))}
    {line(`SGST@${shop.sgst} ${shop.sgst}%`, t.sgst.toFixed(2))}<hr />
    {line('Round off', (t.off > 0 ? '+' : '') + t.off.toFixed(2))}
    <div className="big">{line('Grand Total', '₹' + t.total.toFixed(2))}</div><hr />
    <center>Thank You Visit Again!!</center>
  </div>;
}

export function Kot({ kot, table, items }) {
  return <div className="slip">
    <center>{stamp()}<br />KOT - {kot}<br /><div className="big">Dine In<br />Table No: {table}</div></center>
    <hr />Biller: biller<hr />
    <table><thead><tr><th>No. Item</th><th>Special Note</th><th>Qty.</th></tr></thead><tbody>
      {items.map((i, n) => <tr key={n}><td><b>{n + 1} {i.name}</b></td><td>--</td><td>{i.qty}</td></tr>)}
    </tbody></table><hr />
    <div className="line"><span /><b>{items.reduce((a, i) => a + i.qty, 0)}</b></div>
  </div>;
}
