package objectstore

import (
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func signedFixture(t *testing.T) (
	*Store, SignedManifest, ed25519.PublicKey,
) {
	t.Helper()

	s := fixture(t)
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	defer clear(priv)

	m, err := s.PutFile(
		"empresa-a", []byte("GRUK SIGNED OBJECT"),
	)
	if err != nil {
		t.Fatal(err)
	}

	signed, err := SignManifest(m, priv)
	if err != nil {
		t.Fatal(err)
	}

	return s, signed, pub
}

func TestSignedManifestRecovery(t *testing.T) {
	s, m, pub := signedFixture(t)

	data, err := s.GetVerifiedFile("empresa-a", m, pub)

	if err != nil || !bytes.Equal(
		data, []byte("GRUK SIGNED OBJECT"),
	) {
		t.Fatal("SIGNED_RECOVERY_FAILED")
	}
}

func TestSignedManifestJSON(t *testing.T) {
	s, m, pub := signedFixture(t)

	raw, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}

	var decoded SignedManifest
	if err = json.Unmarshal(raw, &decoded); err != nil {
		t.Fatal(err)
	}

	if _, err = s.GetVerifiedFile(
		"empresa-a", decoded, pub,
	); err != nil {
		t.Fatal(err)
	}
}

func TestForgedManifestRejected(t *testing.T) {
	s, m, pub := signedFixture(t)
	m.Manifest.Digest = digest([]byte("forged"))

	if _, err := s.GetVerifiedFile(
		"empresa-a", m, pub,
	); err == nil {
		t.Fatal("FORGED_MANIFEST_ACCEPTED")
	}
}

func TestForgedSignatureRejected(t *testing.T) {
	s, m, pub := signedFixture(t)
	m.Signature[0] ^= 1

	if _, err := s.GetVerifiedFile(
		"empresa-a", m, pub,
	); err == nil {
		t.Fatal("FORGED_SIGNATURE_ACCEPTED")
	}
}

func TestWrongSignerRejected(t *testing.T) {
	s, m, _ := signedFixture(t)

	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	defer clear(priv)

	if _, err = s.GetVerifiedFile(
		"empresa-a", m, pub,
	); err == nil {
		t.Fatal("UNTRUSTED_SIGNER_ACCEPTED")
	}
}

func TestSignedTenantRejected(t *testing.T) {
	s, m, pub := signedFixture(t)

	if _, err := s.GetVerifiedFile(
		"empresa-b", m, pub,
	); err == nil {
		t.Fatal("TENANT_LEAK")
	}
}

func TestSignedBlockTamperingRejected(t *testing.T) {
	s, m, pub := signedFixture(t)

	p := filepath.Join(
		s.root, "empresa-a", m.Manifest.Blocks[0].Digest,
	)

	if err := os.WriteFile(p, []byte("damaged"), 0600); err != nil {
		t.Fatal(err)
	}

	if _, err := s.GetVerifiedFile(
		"empresa-a", m, pub,
	); err == nil {
		t.Fatal("CORRUPTION_ACCEPTED")
	}
}

func TestSignedKeyIDRejected(t *testing.T) {
	s, m, pub := signedFixture(t)
	m.KeyID = digest([]byte("wrong identity"))

	if _, err := s.GetVerifiedFile(
		"empresa-a", m, pub,
	); err == nil {
		t.Fatal("WRONG_KEY_ID_ACCEPTED")
	}
}

func TestSignedVersionRejected(t *testing.T) {
	s, m, pub := signedFixture(t)
	m.Version = 2

	if _, err := s.GetVerifiedFile(
		"empresa-a", m, pub,
	); err == nil {
		t.Fatal("UNKNOWN_VERSION_ACCEPTED")
	}
}

func TestInvalidSigningKeyRejected(t *testing.T) {
	_, m, _ := signedFixture(t)

	if _, err := SignManifest(
		m.Manifest, ed25519.PrivateKey{},
	); err == nil {
		t.Fatal("INVALID_KEY_ACCEPTED")
	}
}

func TestNonCanonicalTenantRejected(t *testing.T) {
	_, m, _ := signedFixture(t)

	_, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	defer clear(priv)

	m.Manifest.Tenant = "EMPRESA-A"

	if _, err = SignManifest(
		m.Manifest, priv,
	); err == nil {
		t.Fatal("AMBIGUOUS_TENANT_ACCEPTED")
	}
}
