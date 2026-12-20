// Serves the Lambda handler over HTTP using API Gateway HTTP API (v2) event shapes.
import { createServer } from 'node:http';
import { handler } from './src/handler.mjs';

const port = Number(process.env.PORT || 3001);

createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const started = Date.now();
  const rawPath = new URL(req.url, 'http://localhost').pathname;
  const result = await handler({
    rawPath,
    requestContext: { http: { method: req.method } },
    body: Buffer.concat(chunks).toString(),
    isBase64Encoded: false,
  });
  // Paths can carry private link tokens, so keep them out of the log.
  const safePath = rawPath.replace(/\/(me|admin)\/[\w-]+/, '/$1/***');
  console.log(`${req.method} ${safePath} -> ${result.statusCode} (${Date.now() - started} ms)`);
  res.writeHead(result.statusCode, result.headers);
  res.end(result.body);
}).listen(port, () => console.log(`API (Lambda handler) listening on http://localhost:${port}`));
