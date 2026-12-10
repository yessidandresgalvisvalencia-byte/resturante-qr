package objectstore

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
)

const signatureDomain = "GRUK-CLOUD-MANIFEST-V1\x00"

var ErrSignature = errors.New("GRUK_SIGNATURE_INVALID")

type SignedManifest struct {
	Version   int      `json:"version"`
	KeyID     string   `json:"keyId"`
	Manifest  Manifest `json:"manifest"`
	Signature []byte   `json:"signature"`
}

func canonicalManifest(m Manifest) ([]byte, error) {
	if err := ValidateManifest(m.Tenant, m); err != nil {
		return nil, err
	}

	if m.Tenant != strings.ToLower(m.Tenant) {
		return nil, ErrScope
	}

	raw, err := json.Marshal(m)
	if err != nil {
		return nil, err
	}

	return append([]byte(signatureDomain), raw...), nil
}

func PublicKeyID(key ed25519.PublicKey) (string, error) {
	if len(key) != ed25519.PublicKeySize {
		return "", ErrSignature
	}

	sum := sha256.Sum256(key)
	return hex.EncodeToString(sum[:]), nil
}

func SignManifest(
	m Manifest,
	key ed25519.PrivateKey,
) (SignedManifest, error) {
	var empty SignedManifest

	if len(key) != ed25519.PrivateKeySize {
		return empty, ErrSignature
	}

	// Reject inconsistent private/public key material.
	derived := ed25519.NewKeyFromSeed(key.Seed())
	defer clear(derived)

	if !derived.Equal(key) {
		return empty, ErrSignature
	}

	// Copy the block list so caller changes cannot
	// modify the original signed snapshot.
	m.Blocks = append([]Block(nil), m.Blocks...)

	data, err := canonicalManifest(m)
	if err != nil {
		return empty, err
	}

	id, err := PublicKeyID(
		key.Public().(ed25519.PublicKey),
	)
	if err != nil {
		return empty, err
	}

	return SignedManifest{
		Version:   1,
		KeyID:     id,
		Manifest:  m,
		Signature: ed25519.Sign(key, data),
	}, nil
}

func VerifyManifest(
	tenant string,
	signed SignedManifest,
	trusted ed25519.PublicKey,
) error {
	if signed.Version != 1 ||
		len(signed.Signature) != ed25519.SignatureSize {
		return ErrSignature
	}

	if err := ValidateManifest(tenant, signed.Manifest); err != nil {
		return err
	}

	id, err := PublicKeyID(trusted)
	if err != nil || id != signed.KeyID {
		return ErrSignature
	}

	data, err := canonicalManifest(signed.Manifest)
	if err != nil {
		return err
	}

	if !ed25519.Verify(trusted, data, signed.Signature) {
		return ErrSignature
	}

	return nil
}

func (s *Store) GetVerifiedFile(
	tenant string,
	signed SignedManifest,
	trusted ed25519.PublicKey,
) ([]byte, error) {
	signed.Manifest.Blocks = append(
		[]Block(nil), signed.Manifest.Blocks...,
	)
	signed.Signature = append(
		[]byte(nil), signed.Signature...,
	)

	if err := VerifyManifest(tenant, signed, trusted); err != nil {
		return nil, err
	}

	return s.GetFile(tenant, signed.Manifest)
}
