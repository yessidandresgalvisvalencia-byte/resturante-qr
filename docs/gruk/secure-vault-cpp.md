# GRUK Secure Vault C++ V1

Status: experimental candidate; real key custody disabled.

## Cryptographic format

- Magic: GRUKSV, version byte 1, reserved byte 0.
- Salt: 16 bytes.
- Nonce: 24 bytes.
- Header: 48 bytes, authenticated as associated data.
- KDF: Argon2id v1.3, operations 3, memory 256 MiB.
- Encryption: XChaCha20-Poly1305, 32-byte key.
- Authentication tag: 16 bytes.
- Maximum plaintext: 16384 bytes.

The application must not expose passwords or plaintext
through arguments, logs, environment variables or databases.

The existing AGE recovery identity remains unchanged.

Native compilation requires C++17 and libsodium.
The native test requires GRUK_CPP_TEST_BINARY.

Real credential custody is not approved.
Independent recovery, cross-platform compatibility,
memory hardening and operational security review remain
required before production activation.

No runtime route, new service or database collection
is introduced by this component.


## Native memory and bridge hardening

- Guarded allocations using sodium_malloc.
- Mandatory memory locking for controlled native buffers.
- Explicit native buffer zeroization.
- Core dumps disabled in the native process.
- Exact encrypted and decrypted output lengths.
- Single concurrent invocation per Node.js process.
- Executable ownership and permission validation.
- Invalid envelope headers rejected before decryption.

The V1 cryptographic format is unchanged.

These controls do not establish executable authenticity,
global concurrency isolation or complete process-memory
protection. Trusted executable provisioning and independent
recovery remain mandatory before real credential custody.


## Executable integrity verification

The bridge requires an externally supplied expected SHA-256.
An absent or mismatched digest rejects execution.

The CI build calculates its digest from the freshly
compiled synthetic-test executable.

Real custody requires a separately trusted release digest,
protected executable directories and trusted dependencies.

Hash verification does not eliminate the verification-to-
execution race or protect against a compromised host.
