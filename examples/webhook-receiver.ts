import crypto from "node:crypto";
import http from "node:http";

const PORT = Number(process.env.WEBHOOK_RECEIVER_PORT ?? 4000);
const SECRET = process.env.DISPATCHR_WEBHOOK_SECRET ?? "";
const TOLERANCE_SECONDS = 5 * 60;
const PATH = process.env.WEBHOOK_RECEIVER_PATH ?? "/webhooks/dispatchr";

function verifySignature(
  rawBody: Buffer,
  timestampHeader: string | undefined,
  signatureHeader: string | undefined,
): boolean {
  if (!SECRET) {
    console.error("Set DISPATCHR_WEBHOOK_SECRET to the one-time signing secret.");
    return false;
  }

  if (!timestampHeader || !/^\d+$/.test(timestampHeader)) {
    return false;
  }

  const timestamp = Number(timestampHeader);
  if (
    !Number.isSafeInteger(timestamp) ||
    Math.abs(Math.floor(Date.now() / 1000) - timestamp) > TOLERANCE_SECONDS
  ) {
    return false;
  }

  const match = /^sha256=([0-9a-fA-F]{64})$/.exec(signatureHeader?.trim() ?? "");
  if (!match?.[1]) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", SECRET)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest("hex");

  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(match[1].toLowerCase(), "hex");
  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (url.pathname !== PATH || request.method !== "POST") {
    response.writeHead(404, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: "not_found" }));
    return;
  }

  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const rawBody = Buffer.concat(chunks);
    const timestamp = request.headers["x-dispatchr-timestamp"] as
      | string
      | undefined;
    const signature = request.headers["x-dispatchr-signature"] as
      | string
      | undefined;
    const id = request.headers["x-dispatchr-id"] as string | undefined;

    if (!verifySignature(rawBody, timestamp, signature)) {
      console.warn("[receiver] Invalid signature; rejecting delivery.");
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "invalid_signature" }));
      return;
    }

    console.log("────────────────────────────────────────────────────────");
    console.log(`delivery_id: ${id ?? "unknown"}`);
    console.log(`timestamp:   ${timestamp}`);
    console.log(`signature:   ${signature}`);
    console.log(rawBody.toString("utf8"));
    console.log("────────────────────────────────────────────────────────");

    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ received: true }));
  });
});

server.listen(PORT, () => {
  console.log(`Dispatchr webhook receiver listening on http://localhost:${PORT}${PATH}`);
});
