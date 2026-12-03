/**
 * Lance l'API (Bun) et le serveur Vite en parallele pour le developpement.
 * Usage : bun run dev
 */
export {};

const bunBin = process.execPath;

const api = Bun.spawn([bunBin, "--watch", "server/index.ts"], {
  cwd: process.cwd(),
  stdout: "pipe",
  stderr: "pipe",
  env: { ...process.env, PORT: "8787" },
});

const web = Bun.spawn([bunBin, "x", "vite", "--host", "127.0.0.1", "--port", "5173"], {
  cwd: process.cwd(),
  stdout: "pipe",
  stderr: "pipe",
});

interface Writable {
  write(chunk: string): unknown;
}

async function relay(stream: ReadableStream<Uint8Array>, target: Writable) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) target.write(decoder.decode(value, { stream: true }));
  }
}

void relay(api.stdout as ReadableStream<Uint8Array>, process.stdout);
void relay(api.stderr as ReadableStream<Uint8Array>, process.stderr);
void relay(web.stdout as ReadableStream<Uint8Array>, process.stdout);
void relay(web.stderr as ReadableStream<Uint8Array>, process.stderr);

const shutdown = () => {
  api.kill();
  web.kill();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

const code = await Promise.race([api.exited, web.exited]);
shutdown();
process.exit(code ?? 0);
