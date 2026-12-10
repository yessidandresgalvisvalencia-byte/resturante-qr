package objectstore

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestReplicaEncryptedRecovery(t *testing.T) {
	f := encryptedSetup(t)
	target := fixture(t)
	original := randomFile(t, 3*BlockBytes+29)

	signed, err := f.s.Put(
		"empresa-a", f.recipient, original, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	receipt, err := Replicate(
		context.Background(),
		f.s.store, target, "empresa-a", signed, f.pub,
	)

	if err != nil {
		t.Fatal(err)
	}

	if !receipt.Verified || receipt.IndependentDomain ||
		receipt.CopiedBlocks == 0 {
		t.Fatal("REPLICA_RECEIPT_INVALID")
	}

	replica, err := NewEncryptedStore(target, f.s.age)
	if err != nil {
		t.Fatal(err)
	}

	restored, err := replica.Get(
		"empresa-a", signed, f.pub, f.identity,
	)

	if err != nil || !bytes.Equal(original, restored) {
		t.Fatal("REPLICA_RESTORE_FAILED")
	}
}

func TestReplicaIdempotent(t *testing.T) {
	f := encryptedSetup(t)
	target := fixture(t)

	m, err := f.s.Put(
		"empresa-a", f.recipient,
		[]byte("GRUK SYNTHETIC"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	for i := 0; i < 2; i++ {
		receipt, err := Replicate(
			context.Background(),
			f.s.store, target, "empresa-a", m, f.pub,
		)
		if err != nil {
			t.Fatal(err)
		}

		if !receipt.Verified {
			t.Fatal("REPLICA_NOT_VERIFIED")
		}

		if i == 1 && receipt.CopiedBlocks != 0 {
			t.Fatal("UNNECESSARY_COPY")
		}
	}
}

func TestReplicaPartialResume(t *testing.T) {
	f := encryptedSetup(t)
	target := fixture(t)

	m, err := f.s.Put(
		"empresa-a", f.recipient,
		randomFile(t, 3*BlockBytes), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	tr, err := NewTransfer(
		target, "empresa-a", m, f.pub,
	)
	if err != nil {
		t.Fatal(err)
	}

	b, err := f.s.store.Get(
		"empresa-a", m.Manifest.Blocks[0].Digest,
	)
	if err != nil {
		t.Fatal(err)
	}

	if err = tr.Accept(0, b); err != nil {
		t.Fatal(err)
	}

	r, err := Replicate(
		context.Background(),
		f.s.store, target, "empresa-a", m, f.pub,
	)

	if err != nil || !r.Verified ||
		r.CopiedBlocks != len(m.Manifest.Blocks)-1 {
		t.Fatal("REPLICA_RESUME_FAILED")
	}
}

func TestReplicaSameRootRejected(t *testing.T) {
	f := encryptedSetup(t)

	m, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	if _, err = Replicate(
		context.Background(),
		f.s.store, f.s.store, "empresa-a", m, f.pub,
	); err == nil {
		t.Fatal("SAME_ROOT_ACCEPTED")
	}
}

func TestReplicaNestedRootRejected(t *testing.T) {
	f := encryptedSetup(t)

	child := filepath.Join(f.s.store.root, "nested")
	if err := os.Mkdir(child, 0700); err != nil {
		t.Fatal(err)
	}

	target, err := New(child)
	if err != nil {
		t.Fatal(err)
	}

	m, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	if _, err = Replicate(
		context.Background(),
		f.s.store, target, "empresa-a", m, f.pub,
	); err == nil {
		t.Fatal("NESTED_ROOT_ACCEPTED")
	}
}

func TestReplicaWrongTenant(t *testing.T) {
	f := encryptedSetup(t)

	m, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	if _, err = Replicate(
		context.Background(),
		f.s.store, fixture(t), "empresa-b", m, f.pub,
	); err == nil {
		t.Fatal("TENANT_LEAK")
	}
}

func TestReplicaCorruptSource(t *testing.T) {
	f := encryptedSetup(t)

	m, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	p := filepath.Join(
		f.s.store.root, "empresa-a",
		m.Manifest.Blocks[0].Digest,
	)

	if err = os.WriteFile(
		p, []byte("corrupt"), 0600,
	); err != nil {
		t.Fatal(err)
	}

	if _, err = Replicate(
		context.Background(),
		f.s.store, fixture(t), "empresa-a", m, f.pub,
	); err == nil {
		t.Fatal("CORRUPT_SOURCE_ACCEPTED")
	}
}

func TestReplicaCancelled(t *testing.T) {
	f := encryptedSetup(t)

	m, err := f.s.Put(
		"empresa-a", f.recipient, []byte("GRUK"), f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	ctx, cancel := context.WithCancel(
		context.Background(),
	)
	cancel()

	target := fixture(t)

	if _, err = Replicate(
		ctx, f.s.store, target, "empresa-a", m, f.pub,
	); err == nil {
		t.Fatal("CANCELLED_COPY_ACCEPTED")
	}

	files, err := os.ReadDir(target.root)
	if err != nil || len(files) != 0 {
		t.Fatal("CANCELLED_COPY_WROTE_DATA")
	}
}
