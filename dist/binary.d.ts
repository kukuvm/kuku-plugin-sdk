/**
 * @kuku-remote/plugin-sdk — Binary, Base64, Compression & WASM helpers (Apache-2.0)
 *
 * Works identically in browser sandbox iframes and Node 22+ unit tests with zero dependencies.
 */
export type BinaryCompressionFormat = "gzip" | "deflate";
/** Encode raw bytes into a standard Base64 string without stack overflows on large buffers. */
export declare function bytesToBase64(bytes: Uint8Array): string;
/** Decode a standard Base64 string into a `Uint8Array`. */
export declare function base64ToBytes(base64: string): Uint8Array;
/** Encode a UTF-8 string into Base64. */
export declare function utf8ToBase64(text: string): string;
/** Decode a Base64-encoded UTF-8 string. */
export declare function base64ToUtf8(base64: string): string;
/**
 * Compress bytes using the Web `CompressionStream` API when available.
 * Returns `{ bytes, format, compressed }` so callers can gracefully fall back to uncompressed data.
 */
export declare function compressBytes(input: Uint8Array, format?: BinaryCompressionFormat): Promise<{
    bytes: Uint8Array;
    format: "none" | BinaryCompressionFormat;
    compressed: boolean;
}>;
/**
 * Decompress bytes previously compressed with `gzip` or `deflate` via `DecompressionStream`.
 */
export declare function decompressBytes(input: Uint8Array, format?: BinaryCompressionFormat): Promise<Uint8Array>;
/**
 * Load and instantiate a Tier-2B `.wasm` module bundled inside the plugin package.
 * Uses `fetch()` + `WebAssembly.instantiate()` (safe under strict CSP with `'wasm-unsafe-eval'`).
 */
export declare function loadPluginWasmModule(relativePath: string, imports?: WebAssembly.Imports): Promise<WebAssembly.WebAssemblyInstantiatedSource>;
