package objectstore

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"testing"
)

func fixture(t *testing.T) *Store {
	t.Helper()

	root, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}

	if err = os.Chmod(root, 0700); err != nil {
		t.Fatal(err)
	}

	s, err := New(root)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestRoundTrip(t *testing.T) {
	s := fixture(t)
	data := []byte("GRUK_SYNTHETIC_OBJECT")

	obj, err := s.Put("empresa-a", data)
	if err != nil {
		t.Fatal(err)
	}

	out, err := s.Get("empresa-a", obj.Digest)
	if err != nil || !bytes.Equal(out, data) {
		t.Fatal("ROUNDTRIP_FAILED")
	}
}

func TestTenantIsolation(t *testing.T) {
	s := fixture(t)
	obj, err := s.Put("empresa-a", []byte("synthetic"))
	if err != nil {
		t.Fatal(err)
	}

	if _, err = s.Get("empresa-b", obj.Digest); err == nil {
		t.Fatal("TENANT_LEAK")
	}
}

func TestTraversal(t *testing.T) {
	s := fixture(t)

	for _, tenant := range []string{"../other", "..", "a/b", ""} {
		if _, err := s.Put(tenant, []byte("x")); err == nil {
			t.Fatal("INVALID_SCOPE_ACCEPTED")
		}
	}

	if _, err := s.Get("empresa-a", "../object"); err == nil {
		t.Fatal("INVALID_DIGEST_ACCEPTED")
	}
}

func TestTampering(t *testing.T) {
	s := fixture(t)
	obj, err := s.Put("empresa-a", []byte("original"))
	if err != nil {
		t.Fatal(err)
	}

	path := filepath.Join(s.root, "empresa-a", obj.Digest)

	if err = os.WriteFile(path, []byte("modified"), 0600); err != nil {
		t.Fatal(err)
	}

	if _, err = s.Get("empresa-a", obj.Digest); !errors.Is(err, ErrIntegrity) {
		t.Fatal("CORRUPTION_NOT_DETECTED")
	}

	if _, err = s.Put("empresa-a", []byte("original")); err == nil {
		t.Fatal("CORRUPT_OBJECT_ACCEPTED")
	}
}

func TestSizeLimits(t *testing.T) {
	s := fixture(t)

	for _, data := range [][]byte{
		nil, make([]byte, MaxObjectBytes+1),
	} {
		if _, err := s.Put("empresa-a", data); err == nil {
			t.Fatal("SIZE_LIMIT_FAILED")
		}
	}
}

func TestConcurrentPublication(t *testing.T) {
	s := fixture(t)
	data := []byte("CONCURRENT_SYNTHETIC_OBJECT")
	var wg sync.WaitGroup

	errs := make(chan error, 32)

	for i := 0; i < 32; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := s.Put("empresa-a", data)
			errs <- err
		}()
	}

	wg.Wait()
	close(errs)

	for err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}

	files, err := os.ReadDir(filepath.Join(s.root, "empresa-a"))
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != 1 {
		t.Fatal("DUPLICATE_OR_TEMPORARY_OBJECT")
	}
}

func TestTenantSymlink(t *testing.T) {
	s := fixture(t)
	external := t.TempDir()

	if err := os.Symlink(external, filepath.Join(s.root, "empresa-a")); err != nil {
		t.Fatal(err)
	}

	if _, err := s.Put("empresa-a", []byte("synthetic")); err == nil {
		t.Fatal("SYMLINK_ACCEPTED")
	}
}
