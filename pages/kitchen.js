import { useEffect, useRef, useState } from 'react';
import { db } from '../lib/db';
import { Kot } from '../lib/invoice';

// Open this page in the Chrome profile whose printer is the kitchen printer.
export default function Kitchen() {
  const [slip, setSlip] = useState(null), [msg, setMsg] = useState('Waiting for orders');
  const busy = useRef(false);
  useEffect(() => {
    const check = async () => {
      if (busy.current) return;
      const { data, error } = await db.from('items').select('*, orders!inner(id, tables(name))').eq('sent', true).eq('printed', false).order('id');
      if (error || !(await db.auth.getSession()).data.session) return setMsg('Log in on the admin page in this window first');
      const items = (data || []).filter(i => i.name !== 'Delivery charge');
      if (!items.length) return setMsg('Waiting for orders');
      const first = items[0].orders, group = items.filter(i => i.orders.id === first.id);
      busy.current = true;
      const k = await db.rpc('next_kot');
      setSlip({ kot: k.data, table: first.tables?.name, items: group });
      setTimeout(async () => {
        window.print();
        await db.from('items').update({ printed: true }).in('id', group.map(i => i.id));
        busy.current = false;
      }, 300);
    };
    const t = setInterval(check, 3000); return () => clearInterval(t);
  }, []);
  return <main><h2 className="noprint">Kitchen printing</h2><p className="noprint">{msg}. Keep this window open.</p>
    <div className="print">{slip && <Kot {...slip} />}</div></main>;
}
