import { useState } from 'react';
import { get, set, listPrinters, silentPrint } from './printer';

export default function Printers() {
  const [list, setList] = useState([]), [msg, setMsg] = useState(''), [, redraw] = useState(0);
  const save = (k, v) => { set(k, v); setMsg('Printer settings saved'); redraw(n => n + 1); };
  const file = k => async e => { const f = e.target.files[0]; if (f) save(k, await f.text()); };
  const find = async () => { try { setList([].concat(await listPrinters())); setMsg('Choose the printers below'); } catch { setMsg('QZ Tray is not running on this computer'); } };
  const test = async k => { try { await silentPrint(k, `<div class="slip big">Test print: ${k} printer</div>`); setMsg('Test sent'); } catch (e) { setMsg(e.message || 'Print failed'); } };
  return <>
    <h3>Printers (set on the shop computer)</h3>
    <label className="row">QZ certificate {get('cert') && '✓'}<input type="file" accept=".txt,.crt,.pem" onChange={file('cert')} /></label>
    <label className="row">QZ private key {get('key') && '✓'}<input type="file" accept=".pem,.key,.txt" onChange={file('key')} /></label>
    <button className="go" onClick={find}>Find printers</button>
    {[['kitchen', 'Kitchen printer (KOT)'], ['bill', 'Billing printer']].map(([k, label]) => <div className="row" key={k}>
      <span>{label}</span>
      <span><select value={get(k)} onChange={e => save(k, e.target.value)}>
        <option value="">Not selected</option>
        {[...new Set([get(k), ...list].filter(Boolean))].map(p => <option key={p}>{p}</option>)}
      </select> <button onClick={() => test(k)}>Test</button></span></div>)}
    <p>{msg}</p>
  </>;
}
