// Silent printing through QZ Tray on the shop computer. Settings stay on that computer only.
export const get = k => (typeof window === 'undefined' ? '' : localStorage.getItem('qz_' + k) || '');
export const set = (k, v) => localStorage.setItem('qz_' + k, v);

async function connect() {
  const qz = (await import('qz-tray')).default;
  if (qz.websocket.isActive()) return qz;
  if (get('cert') && get('key')) {
    qz.security.setCertificatePromise(resolve => resolve(get('cert')));
    qz.security.setSignatureAlgorithm('SHA512');
    qz.security.setSignaturePromise(text => async (resolve, reject) => {
      try {
        const der = Uint8Array.from(atob(get('key').replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
        const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-512' }, false, ['sign']);
        const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(text));
        resolve(btoa(String.fromCharCode(...new Uint8Array(sig))));
      } catch (e) { reject(e); }
    });
  }
  await qz.websocket.connect();
  return qz;
}
export const listPrinters = async () => (await connect()).printers.find();

const css = `body{margin:0;width:72mm;font:bold 16px/1.3 Arial,sans-serif;color:#000}.slip{width:68mm;padding:0 2mm}.big{font-size:21px}
img{display:block;margin:0 auto 6px;width:150px}hr{border:0;border-top:2px solid #000}.line{display:flex;justify-content:space-between;gap:8px}
table{width:100%;border-collapse:collapse}th,td{text-align:right;vertical-align:top;padding:2px}th:first-child,td:first-child{text-align:left}`;

export async function silentPrint(kind, html) {
  const name = get(kind);
  if (!name) throw new Error(`Choose the ${kind} printer in Settings`);
  const qz = await connect();
  const config = qz.configs.create(name, { units: 'mm', size: { width: 72, height: null }, margins: 0, colorType: 'blackwhite' });
  const page = `<html><head><meta charset="utf-8"><style>${css}</style></head><body>${html.replaceAll('src="/', `src="${location.origin}/`)}</body></html>`;
  await qz.print(config, [{ type: 'pixel', format: 'html', flavor: 'plain', data: page }]);
}
