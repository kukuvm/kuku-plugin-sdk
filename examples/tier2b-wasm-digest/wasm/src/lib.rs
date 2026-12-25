#![cfg_attr(all(target_arch = "wasm32", not(test)), no_std)]
//! Reference Tier 2B `no_std + alloc` WASM guest using `kuku-plugin-sdk`.
//! Built with `cargo build --manifest-path wasm/Cargo.toml --target wasm32-unknown-unknown --release`.

extern crate alloc;

use alloc::format;
use kuku_plugin_sdk::kuku_wasm_export;
use kuku_plugin_sdk::wasm;

kuku_wasm_export!();

/// Compute a 64-bit FNV-1a digest for any byte slice.
pub fn fnv1a_64(bytes: &[u8]) -> u64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for &b in bytes {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x0100_0000_01b3);
    }
    hash
}

/// Guest entry point invoked by the host UI:
/// reads `(ptr, len)`, writes lowercase 16-char hex digest into the SDK result buffer, returns `0`.
#[unsafe(no_mangle)]
pub extern "C" fn digest_hex(ptr: *const u8, len: usize) -> i32 {
    let bytes = unsafe { wasm::slice_from_raw(ptr, len) };
    let hex = format!("{:016x}", fnv1a_64(bytes));
    wasm::set_result_str(&hex);
    0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fnv1a_and_result_buffer_match() {
        let input = b"kuku-wasm";
        let expected = format!("{:016x}", fnv1a_64(input));
        assert_eq!(digest_hex(input.as_ptr(), input.len()), 0);
        let out = unsafe { wasm::str_from_raw(wasm::wasm_result_ptr(), wasm::wasm_result_len()).unwrap() };
        assert_eq!(out, expected);
    }
}
