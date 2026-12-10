package objectstore

import (
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

type encryptedFixture struct {
	s         *EncryptedStore
	recipient string
	identity  string
	pub       ed25519.PublicKey
	priv      ed25519.PrivateKey
}

func ageIdentity(t *testing.T) (string, string) {
	t.Helper()

	keygen, err := exec.LookPath("age-keygen")
	if err != nil {
		t.Fatal(err)
	}

	file := filepath.Join(t.TempDir(), "synthetic.agekey")

	if err = exec.Command(
		keygen, "-o", file,
	).Run(); err != nil {
		t.Fatal("IDENTITY_GENERATION_FAILED")
	}

	if err = os.Chmod(file, 0600); err != nil {
		t.Fatal(err)
	}

	out, err := exec.Command(keygen, "-y", file).Output()
	if err != nil {
		t.Fatal(err)
	}

	return strings.TrimSpace(string(out)), file
}

func encryptedSetup(t *testing.T) encryptedFixture {
	t.Helper()

	binary, err := exec.LookPath("age")
	if err != nil {
		t.Fatal(err)
	}

	binary, err = filepath.EvalSymlinks(binary)
	if err != nil {
		t.Fatal(err)
	}

	s, err := NewEncryptedStore(fixture(t), binary)
	if err != nil {
		t.Fatal(err)
	}

	recipient, identity := ageIdentity(t)

	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() { clear(priv) })

	return encryptedFixture{
		s, recipient, identity, pub, priv,
	}
}

func TestEncryptedRecovery(t *testing.T) {
	f := encryptedSetup(t)
	data := []byte("GRUK_SYNTHETIC_PRIVATE_CONTENT")

	signed, err := f.s.Put(
		"empresa-a", f.recipient, data, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	ciphertext, err := f.s.store.GetVerifiedFile(
		"empresa-a", signed, f.pub,
	)
	if err != nil {
		t.Fatal(err)
	}

	if bytes.Contains(ciphertext, data) {
		t.Fatal("PLAINTEXT_EXPOSED")
	}

	restored, err := f.s.Get(
		"empresa-a", signed, f.pub, f.identity,
	)
	if err != nil || !bytes.Equal(restored, data) {
		t.Fatal("ENCRYPTED_RECOVERY_FAILED")
	}

	clear(restored)
}

func TestEncryptedLargeFile(t *testing.T) {
	f := encryptedSetup(t)
	data := randomFile(t, 17*BlockBytes+31)

	signed, err := f.s.Put(
		"empresa-a", f.recipient, data, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	restored, err := f.s.Get(
		"empresa-a", signed, f.pub, f.identity,
	)
	if err != nil || !bytes.Equal(restored, data) {
		t.Fatal("LARGE_ENCRYPTED_FILE_FAILED")
	}

	clear(restored)
}

func TestEncryptedWrongIdentity(t *testing.T) {
	f := encryptedSetup(t)
	_, wrong := ageIdentity(t)

	signed, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	if _, err = f.s.Get(
		"empresa-a", signed, f.pub, wrong,
	); err == nil {
		t.Fatal("WRONG_IDENTITY_ACCEPTED")
	}
}

func TestEncryptedForgedManifest(t *testing.T) {
	f := encryptedSetup(t)

	signed, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	signed.Signature[0] ^= 1

	if _, err = f.s.Get(
		"empresa-a", signed, f.pub, f.identity,
	); err == nil {
		t.Fatal("FORGED_MANIFEST_ACCEPTED")
	}
}

func TestEncryptedRandomization(t *testing.T) {
	f := encryptedSetup(t)
	data := []byte("GRUK")

	a, err := f.s.Put(
		"empresa-a", f.recipient, data, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	b, err := f.s.Put(
		"empresa-a", f.recipient, data, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	if a.Manifest.Digest == b.Manifest.Digest {
		t.Fatal("ENCRYPTION_NOT_RANDOMIZED")
	}
}

func TestEncryptedTenantIsolation(t *testing.T) {
	f := encryptedSetup(t)

	signed, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	if _, err = f.s.Get(
		"empresa-b", signed, f.pub, f.identity,
	); err == nil {
		t.Fatal("TENANT_LEAK")
	}
}

func TestEncryptedInvalidRecipient(t *testing.T) {
	f := encryptedSetup(t)

	if _, err := f.s.Put(
		"empresa-a", "invalid", []byte("GRUK"), f.priv,
	); err == nil {
		t.Fatal("INVALID_RECIPIENT_ACCEPTED")
	}
}

func TestTenantCaseCollisionRejected(t *testing.T) {
	s := fixture(t)

	if _, err := s.Put(
		"EMPRESA-A", []byte("synthetic"),
	); err == nil {
		t.Fatal("UPPERCASE_TENANT_ACCEPTED")
	}
}

func TestEncryptedPlaintextRejected(t *testing.T) {
	f := encryptedSetup(t)

	m, err := f.s.store.PutFile(
		"empresa-a", []byte("plaintext"),
	)
	if err != nil {
		t.Fatal(err)
	}

	signed, err := SignManifest(m, f.priv)
	if err != nil {
		t.Fatal(err)
	}

	if _, err = f.s.Get(
		"empresa-a", signed, f.pub, f.identity,
	); err == nil {
		t.Fatal("PLAINTEXT_ENVELOPE_ACCEPTED")
	}
}

func TestEncryptedSizeLimit(t *testing.T) {
	f := encryptedSetup(t)

	if _, err := f.s.Put(
		"empresa-a", f.recipient,
		make([]byte, MaxPlaintextBytes+1), f.priv,
	); err == nil {
		t.Fatal("OVERSIZED_FILE_ACCEPTED")
	}
}
