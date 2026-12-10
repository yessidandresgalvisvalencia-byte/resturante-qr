package objectstore

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func randomFile(t *testing.T, n int) []byte {
	t.Helper()
	data := make([]byte, n)
	if _, err := rand.Read(data); err != nil {
		t.Fatal(err)
	}
	return data
}

func TestBlockRoundTrip(t *testing.T) {
	s := fixture(t)
	data := randomFile(t, BlockBytes*3+73)

	m, err := s.PutFile("empresa-a", data)
	if err != nil {
		t.Fatal(err)
	}

	if len(m.Blocks) != 4 {
		t.Fatal("BLOCK_COUNT")
	}

	recovered, err := s.GetFile("empresa-a", m)
	if err != nil || !bytes.Equal(data, recovered) {
		t.Fatal("RECONSTRUCTION_FAILED")
	}
}

func TestBlockAboveObjectLimit(t *testing.T) {
	s := fixture(t)
	data := randomFile(t, MaxObjectBytes+17)

	m, err := s.PutFile("empresa-a", data)
	if err != nil {
		t.Fatal(err)
	}

	recovered, err := s.GetFile("empresa-a", m)
	if err != nil || !bytes.Equal(data, recovered) {
		t.Fatal("LARGE_FILE_FAILED")
	}
}

func TestManifestJSON(t *testing.T) {
	s := fixture(t)

	m, err := s.PutFile("empresa-a", []byte("GRUK"))
	if err != nil {
		t.Fatal(err)
	}

	raw, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}

	var decoded Manifest
	if err = json.Unmarshal(raw, &decoded); err != nil {
		t.Fatal(err)
	}

	out, err := s.GetFile("empresa-a", decoded)
	if err != nil || string(out) != "GRUK" {
		t.Fatal("JSON_MANIFEST_FAILED")
	}
}

func TestBlockTenantIsolation(t *testing.T) {
	s := fixture(t)
	m, err := s.PutFile("empresa-a", []byte("GRUK"))
	if err != nil {
		t.Fatal(err)
	}

	if _, err = s.GetFile("empresa-b", m); err == nil {
		t.Fatal("CROSS_TENANT_ACCESS")
	}
}

func TestManifestOrderRejected(t *testing.T) {
	s := fixture(t)

	m, err := s.PutFile(
		"empresa-a", randomFile(t, BlockBytes*2),
	)
	if err != nil {
		t.Fatal(err)
	}

	m.Blocks[0], m.Blocks[1] = m.Blocks[1], m.Blocks[0]

	if _, err = s.GetFile("empresa-a", m); err == nil {
		t.Fatal("INVALID_ORDER_ACCEPTED")
	}
}

func TestBlockMissingRejected(t *testing.T) {
	s := fixture(t)
	m, err := s.PutFile("empresa-a", []byte("GRUK"))
	if err != nil {
		t.Fatal(err)
	}

	p := filepath.Join(
		s.root, "empresa-a", m.Blocks[0].Digest,
	)

	if err = os.Remove(p); err != nil {
		t.Fatal(err)
	}

	if _, err = s.GetFile("empresa-a", m); err == nil {
		t.Fatal("MISSING_BLOCK_ACCEPTED")
	}
}

func TestBlockCorruptionRejected(t *testing.T) {
	s := fixture(t)
	m, err := s.PutFile("empresa-a", []byte("GRUK"))
	if err != nil {
		t.Fatal(err)
	}

	p := filepath.Join(
		s.root, "empresa-a", m.Blocks[0].Digest,
	)

	if err = os.WriteFile(p, []byte("FAIL"), 0600); err != nil {
		t.Fatal(err)
	}

	if _, err = s.GetFile("empresa-a", m); err == nil {
		t.Fatal("CORRUPT_BLOCK_ACCEPTED")
	}
}

func TestManifestDigestRejected(t *testing.T) {
	s := fixture(t)
	m, err := s.PutFile("empresa-a", []byte("GRUK"))
	if err != nil {
		t.Fatal(err)
	}

	m.Digest = digest([]byte("DIFFERENT"))

	if _, err = s.GetFile("empresa-a", m); err == nil {
		t.Fatal("INVALID_FILE_DIGEST_ACCEPTED")
	}
}

func TestBlockFileLimits(t *testing.T) {
	s := fixture(t)

	for _, data := range [][]byte{
		nil, make([]byte, MaxFileBytes+1),
	} {
		if _, err := s.PutFile("empresa-a", data); err == nil {
			t.Fatal("INVALID_SIZE_ACCEPTED")
		}
	}
}

func TestBlockDeduplication(t *testing.T) {
	s := fixture(t)
	data := bytes.Repeat([]byte{7}, BlockBytes*3)

	m, err := s.PutFile("empresa-a", data)
	if err != nil {
		t.Fatal(err)
	}

	files, err := os.ReadDir(
		filepath.Join(s.root, "empresa-a"),
	)
	if err != nil {
		t.Fatal(err)
	}

	if len(m.Blocks) != 3 || len(files) != 1 {
		t.Fatal("DEDUPLICATION_FAILED")
	}

	recovered, err := s.GetFile("empresa-a", m)
	if err != nil || !bytes.Equal(recovered, data) {
		t.Fatal("DEDUPLICATED_RESTORE_FAILED")
	}
}
