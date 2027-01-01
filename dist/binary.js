/**
 * @kuku-remote/plugin-sdk — Binary, Base64, Compression & WASM helpers (Apache-2.0)
 *
 * Works identically in browser sandbox iframes and Node 22+ unit tests with zero dependencies.
 */

                                                         

                       
                                                    
                                                                             
                                       
    
  

function getNodeBuffer()                             {
  const g = globalThis                                          ;
  return g.Buffer;
}

/** Encode raw bytes into a standard Base64 string without stack overflows on large buffers. */
export function bytesToBase64(bytes            )         {
  const NodeBuffer = getNodeBuffer();
  if (NodeBuffer && typeof btoa === "undefined") {
    return NodeBuffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
  }
  const chunkSize = 0x8000;
  const chunks           = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    chunks.push(String.fromCharCode(...slice));
  }
  return btoa(chunks.join(""));
}

/** Decode a standard Base64 string into a `Uint8Array`. */
export function base64ToBytes(base64        )             {
  const cleaned = base64.replace(/\s+/g, "");
  const NodeBuffer = getNodeBuffer();
  if (NodeBuffer && typeof atob === "undefined") {
    const buf = NodeBuffer.from(cleaned, "base64");
    return new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  }
  const bin = atob(cleaned);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/** Encode a UTF-8 string into Base64. */
export function utf8ToBase64(text        )         {
  return bytesToBase64(new TextEncoder().encode(text));
}

/** Decode a Base64-encoded UTF-8 string. */
export function base64ToUtf8(base64        )         {
  return new TextDecoder().decode(base64ToBytes(base64));
}

async function readAllChunks(readable                            )                      {
  const reader = readable.getReader();
  const chunks               = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Compress bytes using the Web `CompressionStream` API when available.
 * Returns `{ bytes, format, compressed }` so callers can gracefully fall back to uncompressed data.
 */
export async function compressBytes(
  input            ,
  format                          = "gzip"
)                                                                                                {
  if (typeof CompressionStream === "undefined") {
    return { bytes: input, format: "none", compressed: false };
  }
  const cs = new CompressionStream(format);
  const writer = cs.writable.getWriter();
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  await writer.write(copy);
  await writer.close();
  const compressed = await readAllChunks(cs.readable);
  return { bytes: compressed, format, compressed: true };
}

/**
 * Decompress bytes previously compressed with `gzip` or `deflate` via `DecompressionStream`.
 */
export async function decompressBytes(
  input            ,
  format                          = "gzip"
)                      {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("DecompressionStream is not available in this runtime");
  }
  const ds = new DecompressionStream(format);
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  await writer.write(copy);
  await writer.close();
  return readAllChunks(ds.readable);
}

/**
 * Load and instantiate a Tier-2B `.wasm` module bundled inside the plugin package.
 * Uses `fetch()` + `WebAssembly.instantiate()` (safe under strict CSP with `'wasm-unsafe-eval'`).
 */
export async function loadPluginWasmModule(
  relativePath        ,
  imports                      
)                                                     {
  const safePath = relativePath.trim().replace(/^\/+/, "");
  if (!safePath || safePath.includes("..") || safePath.includes("://")) {
    throw new Error(`Invalid plugin WASM path: '${relativePath}'`);
  }
  const resp = await fetch(safePath);
  if (!resp.ok) {
    throw new Error(`Failed to fetch WASM module '${safePath}': HTTP ${resp.status}`);
  }
  const buf = await resp.arrayBuffer();
  return WebAssembly.instantiate(buf, imports ?? {});
}


//# sourceURL=binary.ts