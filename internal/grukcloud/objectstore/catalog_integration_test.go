package objectstore

import (
	"bytes"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestPhysicalCatalogIntegration(t *testing.T) {
	bin := os.Getenv("GRUK_PG_BIN")
	migrations := os.Getenv("GRUK_CLOUD_CATALOG_DIR")

	if bin == "" || migrations == "" {
		t.Fatal("MANDATORY_POSTGRES_CONFIG_REQUIRED")
	}

	dir, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}

	dataDir := filepath.Join(dir, "data")
	socket := filepath.Join(dir, "socket")

	if err = os.Mkdir(socket, 0700); err != nil {
		t.Fatal(err)
	}

	const port = "55439"

	execute := func(tool string, args ...string) string {
		t.Helper()
		cmd := exec.Command(filepath.Join(bin, tool), args...)
		cmd.Env = []string{
			"PATH=/usr/bin:/bin",
			"HOME=" + dir,
			"LC_ALL=C",
		}

		out, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("%s failed: %s", tool, out)
		}

		return strings.TrimSpace(string(out))
	}

	execute("initdb",
		"-D", dataDir,
		"-U", "gruk_test",
		"-A", "trust",
		"--no-locale",
		"--encoding=UTF8",
	)

	// Cleanup even if startup partially succeeds.
	defer func() {
		if _, err := os.Stat(filepath.Join(
			dataDir, "postmaster.pid",
		)); err == nil {
			execute("pg_ctl", "-D", dataDir,
				"-m", "fast", "-w", "stop")
		}
	}()

	execute("pg_ctl", "-D", dataDir,
		"-l", filepath.Join(dir, "postgres.log"),
		"-o", "-c listen_addresses='' "+
			"-c unix_socket_directories='"+socket+"' "+
			"-c unix_socket_permissions=0700 "+
			"-p "+port,
		"-w", "start",
	)

	query := func(user, sql string) string {
		t.Helper()
		return execute("psql",
			"-X", "-q", "-A", "-t",
			"-h", socket, "-p", port,
			"-U", user, "-d", "postgres",
			"-v", "ON_ERROR_STOP=1",
			"-c", sql,
		)
	}

	if query("gruk_test", "SHOW listen_addresses;") != "" {
		t.Fatal("TCP_NOT_DISABLED")
	}

	for _, name := range []string{
		"001_catalog.sql", "002_versions.sql",
		"003_audit.sql", "004_security.sql",
	} {
		raw, err := os.ReadFile(filepath.Join(
			migrations, name,
		))
		if err != nil {
			t.Fatal(err)
		}
		query("gruk_test", string(raw))
	}

	query("gruk_test", `
 CREATE ROLE cloud_integration LOGIN
 IN ROLE gruk_cloud_client;

 INSERT INTO gruk_cloud.tenants(id,quota_bytes)
 VALUES ('empresa-a',10485760);

 INSERT INTO gruk_cloud.principals
 VALUES (
  'cloud_integration','empresa-a',
  'actor-integration','operator',true
 );
 `)

	f := encryptedSetup(t)
	original := randomFile(t, 2*BlockBytes+53)

	signed, err := f.s.Put(
		"empresa-a", f.recipient, original, f.priv,
	)
	if err != nil {
		t.Fatal(err)
	}

	// Synthetic signed manifest persisted outside
	// the object blocks, under a private temp root.
	raw, err := json.Marshal(signed)
	if err != nil {
		t.Fatal(err)
	}

	manifestPath := filepath.Join(dir, "manifest.json")

	if err = os.WriteFile(
		manifestPath, raw, 0600,
	); err != nil {
		t.Fatal(err)
	}

	id := signed.Manifest.Digest

	sql := "SELECT gruk_cloud.commit_object_version(" +
		"'archivo','" + id + "'," +
		strconv.Itoa(signed.Manifest.Bytes) +
		",0,'12345678-1234-4234-8234-123456789abc');"

	if query("cloud_integration", sql) != "1" {
		t.Fatal("CATALOG_PUBLICATION_FAILED")
	}

	// Idempotent registration.
	if query("cloud_integration", sql) != "1" {
		t.Fatal("CATALOG_RETRY_FAILED")
	}

	registered := query(
		"cloud_integration",
		"SELECT object_digest FROM "+
			"gruk_cloud.list_versions('archivo');",
	)

	if registered != id {
		t.Fatal("CATALOG_DIGEST_MISMATCH")
	}

	charged := query(
		"gruk_test",
		"SELECT used_bytes FROM gruk_cloud.tenants "+
			"WHERE id='empresa-a';",
	)

	if charged != strconv.Itoa(signed.Manifest.Bytes) {
		t.Fatal("QUOTA_MISMATCH")
	}

	if query("gruk_test",
		"SELECT count(*) FROM gruk_cloud.audit_events;",
	) != "1" {
		t.Fatal("AUDIT_DUPLICATED")
	}

	// Open a new storage handle, without relying on
	// the manifest originally returned in memory.
	reopened, err := New(f.s.store.root)
	if err != nil {
		t.Fatal(err)
	}

	restoredStore, err := NewEncryptedStore(
		reopened, f.s.age,
	)
	if err != nil {
		t.Fatal(err)
	}

	diskManifest, err := os.ReadFile(manifestPath)
	if err != nil {
		t.Fatal(err)
	}

	var recoveredManifest SignedManifest

	if err = json.Unmarshal(
		diskManifest, &recoveredManifest,
	); err != nil {
		t.Fatal(err)
	}

	if recoveredManifest.Manifest.Digest != registered {
		t.Fatal("MANIFEST_CATALOG_MISMATCH")
	}

	restored, err := restoredStore.Get(
		"empresa-a", recoveredManifest,
		f.pub, f.identity,
	)

	if err != nil {
		t.Fatal(err)
	}

	defer clear(restored)

	if !bytes.Equal(restored, original) {
		t.Fatal("PHYSICAL_RECOVERY_MISMATCH")
	}

	t.Log("GRUK_GO_POSTGRES_PHYSICAL_RECOVERY_OK")
}
