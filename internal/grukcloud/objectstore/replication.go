package objectstore

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"errors"
	"os"
	"path/filepath"
	"strings"
)

var ErrReplication = errors.New("GRUK_REPLICATION_INVALID")

type ReplicaReceipt struct {
	Tenant            string `json:"tenant"`
	Digest            string `json:"sha256"`
	Bytes             int    `json:"bytes"`
	Blocks            int    `json:"blocks"`
	CopiedBlocks      int    `json:"copiedBlocks"`
	CopiedBytes       int    `json:"copiedBytes"`
	Verified          bool   `json:"verified"`
	IndependentDomain bool   `json:"independentDomain"`
}

func overlap(a, b string) bool {
	rel, err := filepath.Rel(a, b)

	if err != nil {
		return true
	}

	return rel == "." ||
		(rel != ".." && !strings.HasPrefix(
			rel, ".."+string(filepath.Separator),
		))
}

func Replicate(
	ctx context.Context,
	source, target *Store,
	tenant string,
	signed SignedManifest,
	trusted ed25519.PublicKey,
) (ReplicaReceipt, error) {
	var empty ReplicaReceipt

	if ctx == nil || source == nil || target == nil {
		return empty, ErrReplication
	}

	if err := ctx.Err(); err != nil {
		return empty, err
	}

	if overlap(source.root, target.root) ||
		overlap(target.root, source.root) {
		return empty, ErrReplication
	}

	srcInfo, err := os.Stat(source.root)
	if err != nil {
		return empty, err
	}

	dstInfo, err := os.Stat(target.root)
	if err != nil {
		return empty, err
	}

	if os.SameFile(srcInfo, dstInfo) {
		return empty, ErrReplication
	}

	transfer, err := NewTransfer(
		target, tenant, signed, trusted,
	)

	if err != nil {
		return empty, err
	}

	// Verify the entire source before copying.
	original, err := source.GetVerifiedFile(
		tenant, transfer.signed, transfer.trusted,
	)

	if err != nil {
		return empty, err
	}

	defer clear(original)

	if !bytes.HasPrefix(
		original, []byte("age-encryption.org/v1\n"),
	) {
		return empty, ErrReplication
	}

	status, err := transfer.Status()
	if err != nil {
		return empty, err
	}

	receipt := ReplicaReceipt{
		Tenant:            tenant,
		Digest:            transfer.signed.Manifest.Digest,
		Bytes:             len(original),
		Blocks:            status.TotalBlocks,
		IndependentDomain: false,
	}

	for _, i := range status.Missing {
		if err = ctx.Err(); err != nil {
			return empty, err
		}

		b := transfer.signed.Manifest.Blocks[i]

		// A previous block might have been deduplicated.
		current, check := target.Get(tenant, b.Digest)

		if check == nil {
			if len(current) != b.Bytes {
				return empty, ErrIntegrity
			}
			continue
		}

		if !errors.Is(check, os.ErrNotExist) {
			return empty, check
		}

		data, err := source.Get(tenant, b.Digest)
		if err != nil {
			return empty, err
		}

		if err = transfer.Accept(i, data); err != nil {
			return empty, err
		}

		receipt.CopiedBlocks++
		receipt.CopiedBytes += len(data)
	}

	if err = ctx.Err(); err != nil {
		return empty, err
	}

	restored, err := transfer.Finalize()
	if err != nil {
		return empty, err
	}

	defer clear(restored)

	if !bytes.Equal(original, restored) {
		return empty, ErrIntegrity
	}

	receipt.Verified = true

	return receipt, nil
}
