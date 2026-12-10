package objectstore

import (
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"os"
	"path/filepath"
	"sync"
	"testing"
)

func transferFixture(t *testing.T) (
	*Store, SignedManifest, ed25519.PublicKey, [][]byte,
) {
	t.Helper()

	source := fixture(t)
	target := fixture(t)
	data := randomFile(t, 3*BlockBytes+17)

	m, err := source.PutFile("empresa-a", data)
	if err != nil {
		t.Fatal(err)
	}

	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	defer clear(priv)

	signed, err := SignManifest(m, priv)
	if err != nil {
		t.Fatal(err)
	}

	blocks := make([][]byte, len(m.Blocks))

	for i, b := range m.Blocks {
		blocks[i], err = source.Get("empresa-a", b.Digest)
		if err != nil {
			t.Fatal(err)
		}
	}

	return target, signed, pub, blocks
}

func openTransfer(
	t *testing.T, s *Store, m SignedManifest,
	pub ed25519.PublicKey,
) *Transfer {
	t.Helper()

	tr, err := NewTransfer(s, "empresa-a", m, pub)
	if err != nil {
		t.Fatal(err)
	}
	return tr
}

func TestTransferInitialStatus(t *testing.T) {
	s, m, pub, _ := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	status, err := tr.Status()

	if err != nil || status.ReceivedBlocks != 0 ||
		len(status.Missing) != 4 || status.Complete {
		t.Fatal("INITIAL_STATUS_FAILED")
	}
}

func TestTransferResume(t *testing.T) {
	s, m, pub, blocks := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	for i := 0; i < 2; i++ {
		if err := tr.Accept(i, blocks[i]); err != nil {
			t.Fatal(err)
		}
	}

	reopened, err := New(s.root)
	if err != nil {
		t.Fatal(err)
	}

	resumed := openTransfer(t, reopened, m, pub)
	status, err := resumed.Status()

	if err != nil || status.ReceivedBlocks != 2 ||
		len(status.Missing) != 2 {
		t.Fatal("RESUME_FAILED")
	}

	for _, i := range status.Missing {
		if err = resumed.Accept(i, blocks[i]); err != nil {
			t.Fatal(err)
		}
	}

	output, err := resumed.Finalize()
	if err != nil {
		t.Fatal(err)
	}

	if !bytes.Equal(output, bytes.Join(blocks, nil)) {
		t.Fatal("RESTORE_MISMATCH")
	}
}

func TestTransferIncomplete(t *testing.T) {
	s, m, pub, blocks := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	if err := tr.Accept(0, blocks[0]); err != nil {
		t.Fatal(err)
	}

	if _, err := tr.Finalize(); err == nil {
		t.Fatal("INCOMPLETE_ACCEPTED")
	}
}

func TestTransferWrongBlock(t *testing.T) {
	s, m, pub, blocks := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	if err := tr.Accept(0, blocks[1]); err == nil {
		t.Fatal("WRONG_BLOCK_ACCEPTED")
	}
}

func TestTransferWrongIndex(t *testing.T) {
	s, m, pub, blocks := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	for _, i := range []int{-1, 999} {
		if err := tr.Accept(i, blocks[0]); err == nil {
			t.Fatal("INVALID_INDEX_ACCEPTED")
		}
	}
}

func TestTransferForgedManifest(t *testing.T) {
	s, m, pub, _ := transferFixture(t)
	m.Signature[0] ^= 1

	if _, err := NewTransfer(
		s, "empresa-a", m, pub,
	); err == nil {
		t.Fatal("FORGED_MANIFEST_ACCEPTED")
	}
}

func TestTransferTenantIsolation(t *testing.T) {
	s, m, pub, _ := transferFixture(t)

	if _, err := NewTransfer(
		s, "empresa-b", m, pub,
	); err == nil {
		t.Fatal("TENANT_LEAK")
	}
}

func TestTransferConcurrentRetry(t *testing.T) {
	s, m, pub, blocks := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	var wg sync.WaitGroup
	errs := make(chan error, 32)

	for i := 0; i < 32; i++ {
		wg.Add(1)

		go func() {
			defer wg.Done()
			errs <- tr.Accept(0, blocks[0])
		}()
	}

	wg.Wait()
	close(errs)

	for err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}

	status, err := tr.Status()

	if err != nil || status.ReceivedBlocks != 1 {
		t.Fatal("RETRY_DUPLICATED")
	}
}

func TestTransferCorruption(t *testing.T) {
	s, m, pub, blocks := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	if err := tr.Accept(0, blocks[0]); err != nil {
		t.Fatal(err)
	}

	p := filepath.Join(
		s.root, "empresa-a",
		m.Manifest.Blocks[0].Digest,
	)

	if err := os.WriteFile(
		p, []byte("damaged"), 0600,
	); err != nil {
		t.Fatal(err)
	}

	if _, err := tr.Status(); err == nil {
		t.Fatal("CORRUPTION_NOT_DETECTED")
	}
}

func TestTransferOutOfOrder(t *testing.T) {
	s, m, pub, blocks := transferFixture(t)
	tr := openTransfer(t, s, m, pub)

	for i := len(blocks) - 1; i >= 0; i-- {
		if err := tr.Accept(i, blocks[i]); err != nil {
			t.Fatal(err)
		}
	}

	out, err := tr.Finalize()

	if err != nil || !bytes.Equal(
		out, bytes.Join(blocks, nil),
	) {
		t.Fatal("OUT_OF_ORDER_RESTORE_FAILED")
	}
}
