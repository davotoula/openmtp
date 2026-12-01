/* eslint-disable */
// usage: node cdp.mjs <port> '<js expression returning a promise or value>'
const [port, expr] = process.argv.slice(2);
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = targets.find(
  (t) => t.type === 'page' && !t.url.startsWith('devtools://')
);
if (!page) {
  console.error(
    'no page target',
    targets.map((t) => t.url)
  );
  process.exit(2);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id !== 1) return;
  const r = msg.result;
  if (r?.exceptionDetails)
    console.log(
      'EXCEPTION',
      JSON.stringify(
        r.exceptionDetails.exception?.description ?? r.exceptionDetails
      )
    );
  else
    console.log(
      typeof r?.result?.value === 'string'
        ? r.result.value
        : JSON.stringify(r?.result?.value ?? r, null, 1)
    );
  ws.close();
};
ws.send(
  JSON.stringify({
    id: 1,
    method: 'Runtime.evaluate',
    params: {
      expression: `(async () => JSON.stringify(await (${expr}), null, 1))()`,
      awaitPromise: true,
      returnByValue: true,
      timeout: 3600000,
    },
  })
);
