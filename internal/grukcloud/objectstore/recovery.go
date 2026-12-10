package objectstore

import (
	"context"
	"crypto/ed25519"
	"errors"
	"os"
	"time"
)

var ErrRecovery = errors.New("GRUK_RECOVERY_INVALID")

type BackupResult struct {
	Manifest       SignedManifest `json:"manifest"`
	Replica        ReplicaReceipt `json:"replica"`
	PlaintextBytes int            `json:"plaintextBytes"`
	DurationNanos  int64          `json:"durationNanos"`
	BytesPerSecond float64        `json:"bytesPerSecond"`
}

type CapacityReport struct {
	Objects     int   `json:"objects"`
	StoredBytes int64 `json:"storedBytes"`
}

type HealthReport struct {
	Healthy          bool `json:"healthy"`
	MissingBlocks    int  `json:"missingBlocks"`
	InvalidBlocks    int  `json:"invalidBlocks"`
	ManifestVerified bool `json:"manifestVerified"`
}

func CreateBackup(
	ctx context.Context,
	primary *EncryptedStore,
	secondary *Store,
	tenant, recipient string,
	payload []byte,
	signer ed25519.PrivateKey,
) (BackupResult, error) {
	var empty BackupResult

	if ctx == nil || primary == nil ||
		primary.store == nil || secondary == nil {
		return empty, ErrRecovery
	}

	if err := ctx.Err(); err != nil {
		return empty, err
	}

	if overlap(primary.store.root, secondary.root) ||
		overlap(secondary.root, primary.store.root) {
		return empty, ErrRecovery
	}

	start := time.Now()

	m, err := primary.Put(
		tenant, recipient, payload, signer,
	)
	if err != nil {
		return empty, err
	}

	pub := signer.Public().(ed25519.PublicKey)

	receipt, err := Replicate(
		ctx, primary.store, secondary, tenant, m, pub,
	)
	if err != nil {
		return empty, err
	}

	if !receipt.Verified {
		return empty, ErrRecovery
	}

	elapsed := time.Since(start)

	rate := 0.0
	if elapsed > 0 {
		rate = float64(len(payload)) / elapsed.Seconds()
	}

	return BackupResult{
		Manifest:       m,
		Replica:        receipt,
		PlaintextBytes: len(payload),
		DurationNanos:  elapsed.Nanoseconds(),
		BytesPerSecond: rate,
	}, nil
}

func RecoverBackup(
	replica *EncryptedStore,
	tenant string,
	manifest SignedManifest,
	trusted ed25519.PublicKey,
	identity string,
) ([]byte, error) {
	if replica == nil {
		return nil, ErrRecovery
	}

	return replica.Get(
		tenant, manifest, trusted, identity,
	)
}

func InspectHealth(
	store *Store,
	tenant string,
	manifest SignedManifest,
	trusted ed25519.PublicKey,
) (HealthReport, error) {
	var result HealthReport

	if store == nil {
		return result, ErrRecovery
	}

	if err := VerifyManifest(
		tenant, manifest, trusted,
	); err != nil {
		return result, err
	}

	result.ManifestVerified = true

	for _, b := range manifest.Manifest.Blocks {
		data, err := store.Get(tenant, b.Digest)

		if errors.Is(err, os.ErrNotExist) {
			result.MissingBlocks++
			continue
		}

		if err != nil || len(data) != b.Bytes {
			result.InvalidBlocks++
			continue
		}
	}

	if result.MissingBlocks == 0 &&
		result.InvalidBlocks == 0 {

		data, err := store.GetVerifiedFile(
			tenant, manifest, trusted,
		)

		if err != nil {
			return result, err
		}

		clear(data)
		result.Healthy = true
	}

	return result, nil
}

func MeasureCapacity(
	store *Store, tenant string,
) (CapacityReport, error) {
	var result CapacityReport

	if store == nil {
		return result, ErrRecovery
	}

	dir, err := store.tenantDir(tenant, false)

	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}

	if err != nil {
		return result, err
	}

	entries, err := os.ReadDir(dir)
	if err != nil {
		return result, err
	}

	for _, entry := range entries {
		if !digestPattern.MatchString(entry.Name()) {
			continue
		}

		data, err := store.Get(tenant, entry.Name())
		if err != nil {
			return CapacityReport{}, err
		}

		result.Objects++
		result.StoredBytes += int64(len(data))
	}

	return result, nil
}
