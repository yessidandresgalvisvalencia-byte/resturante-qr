package objectstore

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
)

const BlockBytes = 1024 * 1024
const MaxFileBytes = 64 * BlockBytes
const MaxBlocks = 64

var ErrManifest = errors.New("GRUK_MANIFEST_INVALID")

type Block struct {
	Index  int    `json:"index"`
	Digest string `json:"sha256"`
	Bytes  int    `json:"bytes"`
}

type Manifest struct {
	Version int     `json:"version"`
	Tenant  string  `json:"tenant"`
	Digest  string  `json:"sha256"`
	Bytes   int     `json:"bytes"`
	Blocks  []Block `json:"blocks"`
}

func (s *Store) PutFile(tenant string, data []byte) (Manifest, error) {
	var empty Manifest

	if !tenantPattern.MatchString(tenant) {
		return empty, ErrScope
	}

	if len(data) == 0 || len(data) > MaxFileBytes {
		return empty, ErrInvalid
	}

	m := Manifest{
		Version: 1,
		Tenant:  tenant,
		Digest:  digest(data),
		Bytes:   len(data),
		Blocks:  make([]Block, 0),
	}

	for offset := 0; offset < len(data); offset += BlockBytes {
		end := offset + BlockBytes
		if end > len(data) {
			end = len(data)
		}

		obj, err := s.Put(tenant, data[offset:end])
		if err != nil {
			return empty, err
		}

		m.Blocks = append(m.Blocks, Block{
			Index:  len(m.Blocks),
			Digest: obj.Digest,
			Bytes:  obj.Bytes,
		})
	}

	return m, nil
}

func ValidateManifest(tenant string, m Manifest) error {
	if !tenantPattern.MatchString(tenant) || m.Tenant != tenant {
		return ErrScope
	}

	if m.Version != 1 ||
		m.Bytes < 1 ||
		m.Bytes > MaxFileBytes ||
		!digestPattern.MatchString(m.Digest) ||
		len(m.Blocks) < 1 ||
		len(m.Blocks) > MaxBlocks {
		return ErrManifest
	}

	expected := (m.Bytes + BlockBytes - 1) / BlockBytes

	if len(m.Blocks) != expected {
		return ErrManifest
	}

	total := 0

	for i, b := range m.Blocks {
		if b.Index != i ||
			!digestPattern.MatchString(b.Digest) ||
			b.Bytes < 1 ||
			b.Bytes > BlockBytes {
			return ErrManifest
		}

		if i < len(m.Blocks)-1 && b.Bytes != BlockBytes {
			return ErrManifest
		}

		total += b.Bytes
	}

	if total != m.Bytes {
		return ErrManifest
	}

	return nil
}

func (s *Store) GetFile(tenant string, m Manifest) ([]byte, error) {
	if err := ValidateManifest(tenant, m); err != nil {
		return nil, err
	}

	output := make([]byte, 0, m.Bytes)
	hash := sha256.New()

	for _, block := range m.Blocks {
		data, err := s.Get(tenant, block.Digest)
		if err != nil {
			return nil, err
		}

		if len(data) != block.Bytes {
			return nil, ErrIntegrity
		}

		output = append(output, data...)
		hash.Write(data)
	}

	if len(output) != m.Bytes ||
		hex.EncodeToString(hash.Sum(nil)) != m.Digest {
		return nil, ErrIntegrity
	}

	return output, nil
}
