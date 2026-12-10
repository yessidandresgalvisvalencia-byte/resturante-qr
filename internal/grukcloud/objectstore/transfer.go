package objectstore

import (
	"crypto/ed25519"
	"errors"
	"os"
)

var ErrTransfer = errors.New("GRUK_TRANSFER_INVALID")

type TransferStatus struct {
	TotalBlocks    int   `json:"totalBlocks"`
	ReceivedBlocks int   `json:"receivedBlocks"`
	TotalBytes     int   `json:"totalBytes"`
	ReceivedBytes  int   `json:"receivedBytes"`
	Missing        []int `json:"missing"`
	Complete       bool  `json:"complete"`
}

type Transfer struct {
	store   *Store
	tenant  string
	signed  SignedManifest
	trusted ed25519.PublicKey
}

func NewTransfer(
	store *Store,
	tenant string,
	signed SignedManifest,
	trusted ed25519.PublicKey,
) (*Transfer, error) {
	if store == nil {
		return nil, ErrTransfer
	}

	signed.Manifest.Blocks = append(
		[]Block(nil), signed.Manifest.Blocks...,
	)

	signed.Signature = append(
		[]byte(nil), signed.Signature...,
	)

	trusted = append(
		ed25519.PublicKey(nil), trusted...,
	)

	if err := VerifyManifest(
		tenant, signed, trusted,
	); err != nil {
		return nil, err
	}

	return &Transfer{
		store:   store,
		tenant:  tenant,
		signed:  signed,
		trusted: trusted,
	}, nil
}

func (t *Transfer) Status() (TransferStatus, error) {
	m := t.signed.Manifest

	result := TransferStatus{
		TotalBlocks: len(m.Blocks),
		TotalBytes:  m.Bytes,
		Missing:     make([]int, 0),
	}

	for i, b := range m.Blocks {
		data, err := t.store.Get(t.tenant, b.Digest)

		if errors.Is(err, os.ErrNotExist) {
			result.Missing = append(result.Missing, i)
			continue
		}

		if err != nil {
			return TransferStatus{}, err
		}

		if len(data) != b.Bytes {
			return TransferStatus{}, ErrIntegrity
		}

		result.ReceivedBlocks++
		result.ReceivedBytes += len(data)
	}

	result.Complete = len(result.Missing) == 0

	return result, nil
}

func (t *Transfer) Accept(index int, data []byte) error {
	blocks := t.signed.Manifest.Blocks

	if index < 0 || index >= len(blocks) {
		return ErrTransfer
	}

	expected := blocks[index]

	if len(data) != expected.Bytes ||
		digest(data) != expected.Digest {
		return ErrIntegrity
	}

	obj, err := t.store.Put(t.tenant, data)
	if err != nil {
		return err
	}

	if obj.Digest != expected.Digest ||
		obj.Bytes != expected.Bytes {
		return ErrIntegrity
	}

	return nil
}

func (t *Transfer) Finalize() ([]byte, error) {
	status, err := t.Status()
	if err != nil {
		return nil, err
	}

	if !status.Complete {
		return nil, ErrTransfer
	}

	return t.store.GetVerifiedFile(
		t.tenant, t.signed, t.trusted,
	)
}
