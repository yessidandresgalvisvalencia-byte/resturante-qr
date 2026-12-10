package objectstore

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"testing"
)

func backupFixture(t *testing.T) (
	encryptedFixture, *Store, BackupResult, []byte,
) {
	t.Helper()

	f := encryptedSetup(t)
	target := fixture(t)
	original := randomFile(t, 2*BlockBytes+47)

	result, err := CreateBackup(
		context.Background(),
		f.s, target, "empresa-a",
		f.recipient, original, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	return f, target, result, original
}

func TestBackupVerified(t *testing.T) {
	_, _, r, data := backupFixture(t)

	if !r.Replica.Verified ||
		r.Replica.IndependentDomain ||
		r.PlaintextBytes != len(data) {
		t.Fatal("BACKUP_RECEIPT_INVALID")
	}
}

func TestBackupRecoveryPrimaryLost(t *testing.T) {
	f, target, r, original := backupFixture(t)

	// Only remove the synthetic test tenant.
	if err := os.RemoveAll(filepath.Join(
		f.s.store.root, "empresa-a",
	)); err != nil {
		t.Fatal(err)
	}

	replica, err := NewEncryptedStore(target, f.s.age)
	if err != nil {
		t.Fatal(err)
	}

	restored, err := RecoverBackup(
		replica, "empresa-a",
		r.Manifest, f.pub, f.identity,
	)

	if err != nil || !bytes.Equal(original, restored) {
		t.Fatal("REPLICA_RECOVERY_FAILED")
	}
}

func TestBackupHealthValid(t *testing.T) {
	f, target, r, _ := backupFixture(t)

	health, err := InspectHealth(
		target, "empresa-a", r.Manifest, f.pub,
	)

	if err != nil || !health.Healthy ||
		!health.ManifestVerified {
		t.Fatal("HEALTH_CHECK_FAILED")
	}
}

func TestBackupHealthMissing(t *testing.T) {
	f, target, r, _ := backupFixture(t)

	p := filepath.Join(
		target.root, "empresa-a",
		r.Manifest.Manifest.Blocks[0].Digest,
	)

	if err := os.Remove(p); err != nil {
		t.Fatal(err)
	}

	health, err := InspectHealth(
		target, "empresa-a", r.Manifest, f.pub,
	)

	if err != nil || health.Healthy ||
		health.MissingBlocks < 1 {
		t.Fatal("MISSING_BLOCK_NOT_DETECTED")
	}
}

func TestBackupHealthCorruption(t *testing.T) {
	f, target, r, _ := backupFixture(t)

	p := filepath.Join(
		target.root, "empresa-a",
		r.Manifest.Manifest.Blocks[0].Digest,
	)

	if err := os.WriteFile(
		p, []byte("DAMAGED"), 0600,
	); err != nil {
		t.Fatal(err)
	}

	health, err := InspectHealth(
		target, "empresa-a", r.Manifest, f.pub,
	)

	if err != nil || health.Healthy ||
		health.InvalidBlocks < 1 {
		t.Fatal("CORRUPTION_NOT_DETECTED")
	}
}

func TestBackupHealthWrongTenant(t *testing.T) {
	f, target, r, _ := backupFixture(t)

	if _, err := InspectHealth(
		target, "empresa-b", r.Manifest, f.pub,
	); err == nil {
		t.Fatal("TENANT_LEAK")
	}
}

func TestBackupCapacity(t *testing.T) {
	_, target, r, _ := backupFixture(t)

	capacity, err := MeasureCapacity(
		target, "empresa-a",
	)

	if err != nil ||
		capacity.StoredBytes != int64(r.Replica.Bytes) ||
		capacity.Objects != r.Replica.Blocks {
		t.Fatal("CAPACITY_MISMATCH")
	}

	other, err := MeasureCapacity(
		target, "empresa-b",
	)

	if err != nil || other.StoredBytes != 0 {
		t.Fatal("CAPACITY_SCOPE_FAILED")
	}
}

func TestBackupCapacityDeduplicated(t *testing.T) {
	s := fixture(t)
	data := bytes.Repeat([]byte{7}, BlockBytes*3)

	if _, err := s.PutFile("empresa-a", data); err != nil {
		t.Fatal(err)
	}

	capacity, err := MeasureCapacity(s, "empresa-a")

	if err != nil || capacity.Objects != 1 ||
		capacity.StoredBytes != int64(BlockBytes) {
		t.Fatal("DEDUP_CAPACITY_MISMATCH")
	}
}

func TestBackupPerformanceMetrics(t *testing.T) {
	_, _, r, _ := backupFixture(t)

	if r.DurationNanos <= 0 || r.BytesPerSecond <= 0 {
		t.Fatal("PERFORMANCE_METRICS_INVALID")
	}

	t.Logf(
		"BACKUP_DURATION_NS=%d BYTES_PER_SECOND=%.0f",
		r.DurationNanos, r.BytesPerSecond,
	)
}

func TestBackupCancelled(t *testing.T) {
	f := encryptedSetup(t)
	target := fixture(t)

	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	if _, err := CreateBackup(
		ctx, f.s, target, "empresa-a",
		f.recipient, []byte("synthetic"), f.priv,
	); err == nil {
		t.Fatal("CANCELLED_BACKUP_ACCEPTED")
	}

	files, err := os.ReadDir(f.s.store.root)

	if err != nil || len(files) != 0 {
		t.Fatal("CANCELLED_BACKUP_WROTE_DATA")
	}
}
