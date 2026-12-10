import os
import subprocess
import tempfile
import shutil
import hashlib
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

os.umask(0o077)

B=Path(os.environ["GRUK_PG_BIN"]).resolve()
HERE=Path(__file__).resolve().parent

env={
 "HOME":str(Path.home()),
 "PATH":"/usr/bin:/bin",
 "LC_ALL":"C"
}

T=Path(tempfile.mkdtemp(
    prefix="grukcat-",dir="/tmp"
)).resolve()

data=T/"data"
sock=T/"socket"
sock.mkdir(mode=0o700)

def execute(tool,*args):
    return subprocess.run(
        [str(B/tool),*args],
        env=env,capture_output=True,
        text=True,timeout=120
    )

def run(tool,*args):
    p=execute(tool,*args)
    if p.returncode:
        raise RuntimeError(p.stderr[-1500:])
    return p.stdout.strip()

def query(statement,expected_error=None):
    p=execute(
        "psql","-X","-q","-A","-t",
        "-h",str(sock),"-p","55438",
        "-U","gruk_test","-d","postgres",
        "-v","ON_ERROR_STOP=1","-c",statement
    )

    if expected_error:
        assert p.returncode!=0
        assert expected_error in p.stderr
        return expected_error

    if p.returncode:
        raise RuntimeError(p.stderr[-1500:])

    return p.stdout.strip()

def digest(n):
    return hashlib.sha256(
        str(n).encode()
    ).hexdigest()

def register(tenant,n,size,error=None):
    return query(
        "SELECT gruk_cloud.register_object("
        f"'{tenant}','{digest(n)}',{size});",
        error
    )

def used(tenant):
    return int(query(
        "SELECT used_bytes FROM gruk_cloud.tenants "
        f"WHERE id='{tenant}';"
    ))

try:
    run(
        "initdb","-D",str(data),
        "-U","gruk_test","-A","trust",
        "--no-locale","--encoding=UTF8"
    )

    run(
        "pg_ctl","-D",str(data),
        "-l",str(T/"postgres.log"),
        "-o",
        f"-c listen_addresses='' "
        f"-c unix_socket_directories='{sock}' "
        "-c unix_socket_permissions=0700 "
        "-p 55438",
        "-w","start"
    )

    assert query("SHOW listen_addresses;")==""

    query((HERE/"001_catalog.sql").read_text())

    query("""
    INSERT INTO gruk_cloud.tenants(id,quota_bytes)
    VALUES ('empresa-a',1000),
           ('empresa-b',1000),
           ('concurrente',1000),
           ('duplicados',1000);
    """)

    assert register("empresa-a",1,400)=="CREATED"
    assert used("empresa-a")==400
    print("PASS REGISTRO_ATOMICO")

    assert register("empresa-a",1,400)=="EXISTS"
    assert used("empresa-a")==400
    print("PASS IDEMPOTENCIA")

    register(
        "empresa-a",1,401,
        "GRUK_OBJECT_CONFLICT"
    )
    assert used("empresa-a")==400
    print("PASS CONFLICTO_OBJETO")

    register(
        "empresa-a",2,601,
        "GRUK_QUOTA_EXCEEDED"
    )
    assert used("empresa-a")==400
    print("PASS EXCESO_CUOTA")

    register(
        "inexistente",1,1,
        "GRUK_UNKNOWN_TENANT"
    )
    print("PASS EMPRESA_INEXISTENTE")

    register(
        "empresa-a",3,-1,
        "GRUK_INVALID_OBJECT"
    )
    register(
        "EMPRESA-A",3,1,
        "GRUK_INVALID_OBJECT"
    )
    print("PASS ENTRADAS_INVALIDAS")

    assert register("empresa-b",1,100)=="CREATED"
    assert used("empresa-b")==100
    assert used("empresa-a")==400
    print("PASS CATALOGOS_SEPARADOS")

    query(f"""
    BEGIN;
    SELECT gruk_cloud.register_object(
        'empresa-a','{digest(50)}',100
    );
    ROLLBACK;
    """)

    assert used("empresa-a")==400
    assert query(
        "SELECT count(*) FROM gruk_cloud.objects "
        f"WHERE tenant_id='empresa-a' "
        f"AND digest='{digest(50)}';"
    )=="0"

    print("PASS ROLLBACK_COMPLETO")

    def concurrent(n):
        try:
            return register("concurrente",n,100)
        except RuntimeError as e:
            if "GRUK_QUOTA_EXCEEDED" in str(e):
                return "QUOTA"
            raise

    with ThreadPoolExecutor(max_workers=16) as pool:
        results=list(pool.map(concurrent,range(32)))

    assert results.count("CREATED")==10
    assert results.count("QUOTA")==22
    assert used("concurrente")==1000

    print("PASS CONCURRENCIA_CUOTA_32")

    def duplicate(_):
        return register("duplicados",99,100)

    with ThreadPoolExecutor(max_workers=16) as pool:
        results=list(pool.map(duplicate,range(32)))

    assert results.count("CREATED")==1
    assert results.count("EXISTS")==31
    assert used("duplicados")==100

    print("PASS CONCURRENCIA_IDEMPOTENCIA_32")

    assert query("""
    SELECT count(*)
    FROM gruk_cloud.tenants t
    WHERE t.used_bytes<>(
        SELECT COALESCE(sum(o.bytes),0)
        FROM gruk_cloud.objects o
        WHERE o.tenant_id=t.id
    );
    """)=="0"

    print("PASS RECONCILIACION_TOTAL")

    query("CREATE ROLE gruk_untrusted NOLOGIN;")

    query("""
    SET ROLE gruk_untrusted;
    SELECT * FROM gruk_cloud.objects;
    ""","permission denied")

    print("PASS ACCESO_NO_AUTORIZADO")

finally:
    if (data/"postmaster.pid").exists():
        run(
            "pg_ctl","-D",str(data),
            "-m","fast","-w","stop"
        )

    shutil.rmtree(T)
    print("POSTGRESQL_TEMPORAL_LIMPIO")
