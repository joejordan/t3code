// HTTPS CONNECT proxy that dials over IPv4: on Joe's PC npm resolves to IPv6, which has no route,
// and pnpm 12 and the Vite+ installer don't fall back. Usage: node ipv4-proxy.mjs [port]
import * as NodeHttp from "node:http";
import * as NodeNet from "node:net";

const port = Number(process.argv[2] ?? 18911);
const server = NodeHttp.createServer((_req, res) => {
  res.writeHead(405).end("CONNECT only");
});
server.on("connect", (req, client, head) => {
  const [host, portText] = (req.url ?? "").split(":");
  const upstream = NodeNet.connect({ host, port: Number(portText) || 443, family: 4 }, () => {
    client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    if (head.length) upstream.write(head);
    upstream.pipe(client);
    client.pipe(upstream);
  });
  const close = () => {
    upstream.destroy();
    client.destroy();
  };
  upstream.on("error", close);
  client.on("error", close);
});
server.listen(port, "127.0.0.1", () => console.log(`ipv4 proxy on 127.0.0.1:${port}`));
