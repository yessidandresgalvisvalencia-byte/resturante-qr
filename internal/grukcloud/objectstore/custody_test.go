package objectstore

import (
	"bytes"
	"crypto/sha256"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestCrossLanguageCustody(t *testing.T) {
	binary := os.Getenv("GRUK_CLOUD_CPP_TEST_BINARY")
	digest := os.Getenv("GRUK_CLOUD_CPP_TEST_SHA256")
	bridge := os.Getenv("GRUK_CLOUD_TEST_BRIDGE")

	if binary == "" || digest == "" || bridge == "" {
		t.Fatal("MANDATORY_SYNTHETIC_CONFIG_REQUIRED")
	}

	f := encryptedSetup(t)
	data := randomFile(t, 2*BlockBytes+53)

	signed, err := f.s.Put(
		"empresa-a", f.recipient, data, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	original, err := os.ReadFile(f.identity)
	if err != nil {
		t.Fatal(err)
	}

	identityDigest := sha256.Sum256(original)
	clear(original)

	dir := t.TempDir()
	envelope := filepath.Join(dir, "recovery.gruksv")
	recovered := filepath.Join(dir, "recovered.agekey")

	script := `
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');

const [bridge,binary,expectedSha256,
       identity,envelope,recovered]=process.argv.slice(1);

const {seal,open}=require(bridge);

(async()=>{
 const password=randomBytes(32);
 const wrong=randomBytes(32);
 let plaintext,restored;

 try{
  plaintext=fs.readFileSync(identity);

  const sealed=await seal({
   binary,expectedSha256,
   password,payload:plaintext
  });

  fs.writeFileSync(envelope,sealed,{
   flag:'wx',mode:0o600
  });

  plaintext.fill(0);
  fs.unlinkSync(identity);

  assert.equal(fs.existsSync(identity),false);

  const payload=fs.readFileSync(envelope);

  await assert.rejects(open({
   binary,expectedSha256,
   password:wrong,payload
  }));

  restored=await open({
   binary,expectedSha256,password,payload
  });

  fs.writeFileSync(recovered,restored,{
   flag:'wx',mode:0o600
  });

 }finally{
  password.fill(0);
  wrong.fill(0);
  if(plaintext)plaintext.fill(0);
  if(restored)restored.fill(0);
 }
})().catch(()=>{process.exitCode=1});
`

	cmd := exec.Command(
		"node", "-e", script,
		bridge, binary, digest,
		f.identity, envelope, recovered,
	)

	if err = cmd.Run(); err != nil {
		t.Fatal("CPP_CUSTODY_FAILED")
	}

	if _, err = os.Stat(f.identity); !os.IsNotExist(err) {
		t.Fatal("ORIGINAL_IDENTITY_STILL_PRESENT")
	}

	restoredIdentity, err := os.ReadFile(recovered)
	if err != nil {
		t.Fatal(err)
	}

	actualDigest := sha256.Sum256(restoredIdentity)
	clear(restoredIdentity)

	if actualDigest != identityDigest {
		t.Fatal("IDENTITY_DIGEST_MISMATCH")
	}

	output, err := f.s.Get(
		"empresa-a", signed, f.pub, recovered,
	)
	if err != nil {
		t.Fatal("CROSS_LANGUAGE_RESTORE_FAILED")
	}

	defer clear(output)

	if !bytes.Equal(output, data) {
		t.Fatal("RESTORED_FILE_MISMATCH")
	}

	t.Log("GRUK_GO_CPP_NODE_AGE_RECOVERY_OK")
}
