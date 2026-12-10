package objectstore

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
)

const MaxObjectBytes = 16 * 1024 * 1024

var (
	ErrInvalid    = errors.New("GRUK_OBJECT_INVALID")
	ErrIntegrity  = errors.New("GRUK_OBJECT_INTEGRITY")
	ErrScope      = errors.New("GRUK_TENANT_INVALID")
	tenantPattern = regexp.MustCompile(`^[a-z0-9_-]{1,64}$`)
	digestPattern = regexp.MustCompile(`^[a-f0-9]{64}$`)
)

type Store struct {
	root string
}

type Object struct {
	Digest string `json:"sha256"`
	Bytes  int    `json:"bytes"`
}

func New(root string) (*Store, error) {
	if !filepath.IsAbs(root) {
		return nil, ErrInvalid
	}

	info, err := os.Lstat(root)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return nil, ErrInvalid
	}

	canonical, err := filepath.EvalSymlinks(root)
	if err != nil {
		return nil, err
	}

	if canonical != filepath.Clean(root) {
		return nil, ErrInvalid
	}

	return &Store{root: canonical}, nil
}

func digest(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func (s *Store) tenantDir(tenant string, create bool) (string, error) {
	if !tenantPattern.MatchString(tenant) {
		return "", ErrScope
	}

	dir := filepath.Join(s.root, tenant)

	if create {
		if err := os.Mkdir(dir, 0700); err != nil && !os.IsExist(err) {
			return "", err
		}
	}

	info, err := os.Lstat(dir)
	if err != nil {
		return "", err
	}

	if !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return "", ErrScope
	}

	return dir, nil
}

func (s *Store) Put(tenant string, data []byte) (Object, error) {
	var result Object

	if len(data) == 0 || len(data) > MaxObjectBytes {
		return result, ErrInvalid
	}

	dir, err := s.tenantDir(tenant, true)
	if err != nil {
		return result, err
	}

	result = Object{Digest: digest(data), Bytes: len(data)}
	target := filepath.Join(dir, result.Digest)

	temp, err := os.CreateTemp(dir, ".incoming-")
	if err != nil {
		return Object{}, err
	}

	defer os.Remove(temp.Name())
	defer temp.Close()

	n, err := temp.Write(data)
	if err != nil {
		return Object{}, err
	}
	if n != len(data) {
		return Object{}, io.ErrShortWrite
	}

	if err = temp.Sync(); err != nil {
		return Object{}, err
	}
	if err = temp.Close(); err != nil {
		return Object{}, err
	}

	// Atomic publication without replacing an existing object.
	if err = os.Link(temp.Name(), target); err != nil {
		if !os.IsExist(err) {
			return Object{}, err
		}

		existing, e := s.Get(tenant, result.Digest)
		if e != nil {
			return Object{}, e
		}
		if len(existing) != len(data) {
			return Object{}, ErrIntegrity
		}
	}

	handle, err := os.Open(dir)
	if err != nil {
		return Object{}, err
	}
	defer handle.Close()

	if err = handle.Sync(); err != nil {
		return Object{}, err
	}

	return result, nil
}

func (s *Store) Get(tenant, id string) ([]byte, error) {
	if !digestPattern.MatchString(id) {
		return nil, ErrInvalid
	}

	dir, err := s.tenantDir(tenant, false)
	if err != nil {
		return nil, err
	}

	file := filepath.Join(dir, id)
	info, err := os.Lstat(file)
	if err != nil {
		return nil, err
	}

	if !info.Mode().IsRegular() ||
		info.Mode().Perm()&0077 != 0 ||
		info.Size() < 1 ||
		info.Size() > MaxObjectBytes {
		return nil, ErrInvalid
	}

	f, err := os.Open(file)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	current, err := f.Stat()
	if err != nil {
		return nil, err
	}

	if !os.SameFile(info, current) {
		return nil, ErrIntegrity
	}

	data, err := io.ReadAll(io.LimitReader(f, MaxObjectBytes+1))
	if err != nil {
		return nil, err
	}

	if len(data) == 0 || len(data) > MaxObjectBytes || digest(data) != id {
		return nil, ErrIntegrity
	}

	return data, nil
}
