package objectstore

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"time"
)

const MaxPlaintextBytes = 63 * BlockBytes

var ErrEncryption = errors.New("GRUK_ENCRYPTION_REJECTED")

var recipientPattern = regexp.MustCompile(
	`^age1[023456789acdefghjklmnpqrstuvwxyz]{58}$`,
)

type boundedOutput struct {
	buf   bytes.Buffer
	limit int
}

func (b *boundedOutput) Write(p []byte) (int, error) {
	if len(p) > b.limit-b.buf.Len() {
		return 0, ErrEncryption
	}
	return b.buf.Write(p)
}

type EncryptedStore struct {
	store *Store
	age   string
}

func NewEncryptedStore(
	store *Store, ageBinary string,
) (*EncryptedStore, error) {
	if store == nil || !filepath.IsAbs(ageBinary) {
		return nil, ErrEncryption
	}

	info, err := os.Lstat(ageBinary)

	if err != nil ||
		!info.Mode().IsRegular() ||
		info.Mode().Perm()&0022 != 0 ||
		info.Mode().Perm()&0111 == 0 {
		return nil, ErrEncryption
	}

	return &EncryptedStore{
		store: store, age: ageBinary,
	}, nil
}

func (s *EncryptedStore) transform(
	data []byte, limit int, args ...string,
) ([]byte, error) {
	ctx, cancel := context.WithTimeout(
		context.Background(), 60*time.Second,
	)
	defer cancel()

	cmd := exec.CommandContext(ctx, s.age, args...)
	cmd.Env = []string{"PATH=/usr/bin:/bin"}
	cmd.Stdin = bytes.NewReader(data)

	output := &boundedOutput{limit: limit}
	cmd.Stdout = output

	if err := cmd.Run(); err != nil {
		clear(output.buf.Bytes())
		return nil, ErrEncryption
	}

	if output.buf.Len() == 0 {
		return nil, ErrEncryption
	}

	return output.buf.Bytes(), nil
}

func (s *EncryptedStore) Put(
	tenant, recipient string,
	data []byte,
	signer ed25519.PrivateKey,
) (SignedManifest, error) {
	var empty SignedManifest

	if !tenantPattern.MatchString(tenant) {
		return empty, ErrScope
	}

	if !recipientPattern.MatchString(recipient) ||
		len(data) == 0 ||
		len(data) > MaxPlaintextBytes ||
		len(signer) != ed25519.PrivateKeySize {
		return empty, ErrEncryption
	}

	derived := ed25519.NewKeyFromSeed(signer.Seed())
	defer clear(derived)

	if !derived.Equal(signer) {
		return empty, ErrSignature
	}

	encrypted, err := s.transform(
		data, MaxFileBytes, "-r", recipient,
	)
	if err != nil {
		return empty, err
	}

	defer clear(encrypted)

	if !bytes.HasPrefix(
		encrypted, []byte("age-encryption.org/v1\n"),
	) {
		return empty, ErrEncryption
	}

	m, err := s.store.PutFile(tenant, encrypted)

	if err != nil {
		return empty, err
	}

	return SignManifest(m, signer)
}

func (s *EncryptedStore) Get(
	tenant string,
	signed SignedManifest,
	trusted ed25519.PublicKey,
	identityFile string,
) ([]byte, error) {
	if !filepath.IsAbs(identityFile) {
		return nil, ErrEncryption
	}

	info, err := os.Lstat(identityFile)

	if err != nil ||
		!info.Mode().IsRegular() ||
		info.Mode().Perm()&0077 != 0 {
		return nil, ErrEncryption
	}

	encrypted, err := s.store.GetVerifiedFile(
		tenant, signed, trusted,
	)

	if err != nil {
		return nil, err
	}

	defer clear(encrypted)

	if !bytes.HasPrefix(
		encrypted, []byte("age-encryption.org/v1\n"),
	) {
		return nil, ErrEncryption
	}

	return s.transform(
		encrypted, MaxPlaintextBytes,
		"-d", "-i", identityFile,
	)
}
