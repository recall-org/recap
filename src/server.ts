import { spawn } from "node:child_process";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export interface PreviewServerOptions {
  html: string;
  port?: number;
}

export interface PreviewServerHandle {
  host: string;
  port: number;
  url: string;
  close(): Promise<void>;
}

const LOOPBACK_HOST = "127.0.0.1";

function handleRequest(htmlBuffer: Buffer, req: IncomingMessage, res: ServerResponse): void {
  const method = (req.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.writeHead(405, {
      Allow: "GET, HEAD",
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end("Method Not Allowed\n");
    return;
  }

  const rawUrl = req.url ?? "/";
  let pathname = "/";
  try {
    pathname = new URL(rawUrl, `http://${LOOPBACK_HOST}`).pathname;
  } catch {
    res.writeHead(400, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end("Bad Request\n");
    return;
  }

  if (pathname === "/healthz") {
    const body = Buffer.from("ok\n", "utf8");
    res.writeHead(200, {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Length": String(body.byteLength),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(method === "HEAD" ? undefined : body);
    return;
  }

  if (pathname === "/" || pathname === "/index.html") {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": String(htmlBuffer.byteLength),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(method === "HEAD" ? undefined : htmlBuffer);
    return;
  }

  res.writeHead(404, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(method === "HEAD" ? undefined : "Not Found\n");
}

export async function startPreviewServer(
  options: PreviewServerOptions
): Promise<PreviewServerHandle> {
  const requestedPort = options.port ?? 0;
  if (!Number.isInteger(requestedPort) || requestedPort < 0 || requestedPort > 65535) {
    throw new RangeError(`Invalid port: ${requestedPort}. Expected an integer between 0 and 65535.`);
  }

  const htmlBuffer = Buffer.from(options.html, "utf8");
  const server = http.createServer((req, res) => {
    handleRequest(htmlBuffer, req, res);
  });

  await new Promise<void>((resolve, reject) => {
    const onError = (err: Error) => {
      server.removeListener("listening", onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(requestedPort, LOOPBACK_HOST);
  });

  const addr = server.address() as AddressInfo | null;
  if (!addr || typeof addr === "string") {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    throw new Error("Failed to resolve loopback preview server address.");
  }

  const url = `http://${LOOPBACK_HOST}:${addr.port}/`;
  return {
    host: LOOPBACK_HOST,
    port: addr.port,
    url,
    close(): Promise<void> {
      return new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
    }
  };
}

export function openBrowserUrl(url: string): boolean {
  if (!url.startsWith(`http://${LOOPBACK_HOST}:`)) {
    return false;
  }
  try {
    let command: string;
    let args: string[];
    if (process.platform === "darwin") {
      command = "open";
      args = [url];
    } else if (process.platform === "win32") {
      command = "cmd.exe";
      args = ["/c", "start", "", url];
    } else {
      command = "xdg-open";
      args = [url];
    }
    const child = spawn(command, args, {
      detached: true,
      stdio: "ignore"
    });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}
