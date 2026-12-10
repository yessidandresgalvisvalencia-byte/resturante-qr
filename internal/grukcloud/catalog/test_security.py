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

    query((HERE/"002_versions.sql").read_text())

    from uuid import UUID

    def publish(tenant,file,n,version,operation,error=None):
        op=str(UUID(int=operation))

        return query(
            "SELECT gruk_cloud.publish_version("
            f"'{tenant}','{file}','{digest(n)}',"
            f"{version},'{op}');",
            error
        )

    assert register("empresa-a",71,100)=="CREATED"
    assert register("empresa-a",72,100)=="CREATED"
    assert register("empresa-b",73,100)=="CREATED"

    assert publish("empresa-a","archivo",71,0,1)=="1"
    assert publish("empresa-a","archivo",72,1,2)=="2"

    print("PASS VERSIONES_SECUENCIALES")

    assert query("""
        SELECT count(*) FROM gruk_cloud.file_versions
        WHERE tenant_id='empresa-a'
        AND file_id='archivo';
    """)=="2"

    print("PASS HISTORIAL_CONSERVADO")

    assert publish("empresa-a","archivo",71,0,1)=="1"

    print("PASS VERSION_IDEMPOTENTE")

    publish(
        "empresa-a","archivo",72,0,1,
        "GRUK_OPERATION_CONFLICT"
    )

    print("PASS OPERACION_CONFLICTIVA")

    publish(
        "empresa-a","archivo",71,0,3,
        "GRUK_VERSION_CONFLICT"
    )

    print("PASS VERSION_DESACTUALIZADA")

    publish(
        "empresa-a","archivo",73,2,4,
        "GRUK_UNKNOWN_OBJECT"
    )

    print("PASS REFERENCIA_CRUZADA_RECHAZADA")

    assert publish("empresa-b","archivo",73,0,1)=="1"

    print("PASS HISTORIALES_EMPRESARIALES_SEPARADOS")

    # Restaurar una version antigua crea otra version.
    assert publish("empresa-a","archivo",71,2,5)=="3"

    assert query("""
        SELECT current_version FROM gruk_cloud.files
        WHERE tenant_id='empresa-a'
        AND file_id='archivo';
    """)=="3"

    print("PASS RESTAURACION_SIN_BORRAR_HISTORIAL")

    query(f"""
        BEGIN;
        SELECT gruk_cloud.publish_version(
            'empresa-a','archivo','{digest(72)}',
            3,'{UUID(int=6)}'
        );
        ROLLBACK;
    """)

    assert query("""
        SELECT current_version FROM gruk_cloud.files
        WHERE tenant_id='empresa-a'
        AND file_id='archivo';
    """)=="3"

    print("PASS ROLLBACK_VERSION")

    def race_version(n):
        try:
            return publish(
                "empresa-a","archivo",72,3,100+n
            )
        except RuntimeError as e:
            if "GRUK_VERSION_CONFLICT" in str(e):
                return "CONFLICT"
            raise

    with ThreadPoolExecutor(max_workers=16) as pool:
        versions=list(pool.map(race_version,range(32)))

    assert versions.count("4")==1
    assert versions.count("CONFLICT")==31

    print("PASS VERSION_CONCURRENTE_32")

    def retry_version(_):
        return publish(
            "empresa-a","archivo",71,4,200
        )

    with ThreadPoolExecutor(max_workers=16) as pool:
        versions=list(pool.map(retry_version,range(32)))

    assert versions==["5"]*32

    assert query("""
        SELECT count(*) FROM gruk_cloud.file_versions
        WHERE tenant_id='empresa-a'
        AND file_id='archivo';
    """)=="5"

    print("PASS REINTENTOS_CONCURRENTES_32")

    assert query("""
        SELECT count(*) FROM gruk_cloud.files f
        WHERE f.current_version<>(
            SELECT COALESCE(max(v.version),0)
            FROM gruk_cloud.file_versions v
            WHERE v.tenant_id=f.tenant_id
              AND v.file_id=f.file_id
        );
    """)=="0"

    assert used("empresa-a")==600
    assert used("empresa-b")==200

    print("PASS RECONCILIACION_VERSIONES")

    query((HERE/"003_audit.sql").read_text())

    def audited(actor,expected=0,operation=901,error=None,
                tenant="empresa-a",obj=71):
        return query(
            "SELECT gruk_cloud.publish_audited("
            f"'{tenant}','audit-file','{digest(obj)}',"
            f"{expected},'{UUID(int=operation)}',"
            f"'{actor}');",error
        )

    def audit_count():
        return int(query(
            "SELECT count(*) FROM gruk_cloud.audit_events;"
        ))

    assert audited("usuario-a")=="1"
    assert audit_count()==1
    print("PASS AUDITORIA_ATOMICA")

    assert query("""
        SELECT actor_id FROM gruk_cloud.audit_events
        WHERE tenant_id='empresa-a';
    """)=="usuario-a"
    print("PASS ACTOR_REGISTRADO")

    assert audited("usuario-a")=="1"
    assert audit_count()==1
    print("PASS AUDITORIA_IDEMPOTENTE")

    audited("usuario-b",error="GRUK_AUDIT_ACTOR_CONFLICT")
    assert audit_count()==1
    print("PASS ACTOR_CONFLICTIVO_RECHAZADO")

    audited("../usuario",operation=902,
            error="GRUK_INVALID_ACTOR")
    assert audit_count()==1
    print("PASS ACTOR_INVALIDO_RECHAZADO")

    audited("usuario-a",operation=903,
            error="GRUK_VERSION_CONFLICT")
    assert audit_count()==1
    print("PASS CONFLICTO_SIN_EVENTO_FALSO")

    query(f"""
        BEGIN;
        SELECT gruk_cloud.publish_audited(
            'empresa-a','audit-file','{digest(72)}',
            1,'{UUID(int=904)}','usuario-a'
        );
        ROLLBACK;
    """)

    assert audit_count()==1

    assert query("""
        SELECT current_version
        FROM gruk_cloud.files
        WHERE tenant_id='empresa-a'
          AND file_id='audit-file';
    """)=="1"
    print("PASS ROLLBACK_AUDITORIA_VERSION")

    for statement in [
        "UPDATE gruk_cloud.audit_events SET actor_id='otro'",
        "DELETE FROM gruk_cloud.audit_events",
        "TRUNCATE gruk_cloud.audit_events"
    ]:
        query(statement,"GRUK_AUDIT_IMMUTABLE")

    assert audit_count()==1
    print("PASS PROTECCION_AUDITORIA")

    audited("usuario-b",tenant="empresa-b",
            error="GRUK_UNKNOWN_OBJECT")
    assert audit_count()==1
    print("PASS REFERENCIA_CRUZADA_AUDITORIA")

    assert audited(
        "usuario-b",tenant="empresa-b",obj=73
    )=="1"

    assert audit_count()==2
    print("PASS EVENTOS_EMPRESARIALES_SEPARADOS")

    with ThreadPoolExecutor(max_workers=16) as pool:
        results=list(pool.map(
            lambda _:audited(
                "usuario-a",expected=1,operation=905
            ),
            range(32)
        ))

    assert results==["2"]*32
    assert audit_count()==3
    print("PASS AUDITORIA_CONCURRENTE_32")

    query("""
        SET ROLE gruk_untrusted;
        SELECT * FROM gruk_cloud.audit_events;
    ""","permission denied")

    print("PASS AUDITORIA_ACCESO_RECHAZADO")

    query((HERE/"004_security.sql").read_text())

    query("""
        CREATE ROLE cloud_a LOGIN
            IN ROLE gruk_cloud_client;
        CREATE ROLE cloud_b LOGIN
            IN ROLE gruk_cloud_client;
        CREATE ROLE cloud_viewer LOGIN
            IN ROLE gruk_cloud_client;
        CREATE ROLE cloud_unknown LOGIN
            IN ROLE gruk_cloud_client;

        INSERT INTO gruk_cloud.tenants(
            id,quota_bytes
        ) VALUES
            ('seguridad-a',1000),
            ('seguridad-b',1000);

        INSERT INTO gruk_cloud.principals
        VALUES
          ('cloud_a','seguridad-a','actor-a',
           'operator',true),
          ('cloud_b','seguridad-b','actor-b',
           'admin',true),
          ('cloud_viewer','seguridad-a','lector',
           'viewer',true);
    """)

    def as_user(user,statement,error=None):
        p=execute(
            "psql","-X","-q","-A","-t",
            "-h",str(sock),"-p","55438",
            "-U",user,"-d","postgres",
            "-v","ON_ERROR_STOP=1",
            "-c",statement
        )

        if error:
            assert p.returncode!=0
            assert error in p.stderr
            return

        if p.returncode:
            raise RuntimeError(p.stderr[-1500:])

        return p.stdout.strip()

    def commit_as(user,n,expected,operation,error=None):
        return as_user(
            user,
            "SELECT gruk_cloud.commit_object_version("
            f"'archivo','{digest(n)}',100,"
            f"{expected},'{UUID(int=operation)}');",
            error
        )

    assert commit_as("cloud_a",801,0,1001)=="1"
    assert used("seguridad-a")==100

    print("PASS GATEWAY_TRANSACCIONAL")

    assert query("""
        SELECT actor_id FROM gruk_cloud.audit_events
        WHERE tenant_id='seguridad-a';
    """)=="actor-a"

    print("PASS IDENTIDAD_SQL_CONFIABLE")

    assert commit_as("cloud_a",801,0,1001)=="1"
    assert used("seguridad-a")==100

    print("PASS GATEWAY_IDEMPOTENTE")

    commit_as(
        "cloud_a",802,0,1002,
        "GRUK_VERSION_CONFLICT"
    )

    assert used("seguridad-a")==100

    assert query(f"""
        SELECT count(*) FROM gruk_cloud.objects
        WHERE tenant_id='seguridad-a'
          AND digest='{digest(802)}';
    """)=="0"

    print("PASS ROLLBACK_OBJETO_CUOTA_VERSION")

    commit_as(
        "cloud_viewer",803,1,1003,
        "GRUK_ACCESS_DENIED"
    )

    print("PASS LECTOR_NO_PUBLICA")

    commit_as(
        "cloud_unknown",804,0,1004,
        "GRUK_ACCESS_DENIED"
    )

    print("PASS IDENTIDAD_DESCONOCIDA")

    assert commit_as("cloud_b",805,0,1001)=="1"

    assert as_user(
        "cloud_a",
        "SELECT object_digest FROM "
        "gruk_cloud.list_versions('archivo');"
    )==digest(801)

    assert as_user(
        "cloud_b",
        "SELECT object_digest FROM "
        "gruk_cloud.list_versions('archivo');"
    )==digest(805)

    print("PASS LECTURA_EMPRESARIAL_AISLADA")

    for table in [
        "objects","tenants","principals",
        "file_versions","audit_events"
    ]:
        as_user(
            "cloud_a",
            f"SELECT * FROM gruk_cloud.{table};",
            "permission denied"
        )

    print("PASS TABLAS_DIRECTAS_PROTEGIDAS")

    as_user(
        "cloud_a",
        "SELECT gruk_cloud.register_object("
        f"'seguridad-b','{digest(806)}',100);",
        "permission denied"
    )

    print("PASS REGISTRO_DIRECTO_RECHAZADO")

    as_user(
        "cloud_a",
        "SELECT gruk_cloud.publish_version("
        f"'seguridad-a','archivo','{digest(801)}',"
        f"1,'{UUID(int=1008)}');",
        "permission denied"
    )

    print("PASS PUBLICACION_SIN_AUDITORIA_RECHAZADA")

    query("""
        UPDATE gruk_cloud.principals
        SET enabled=false
        WHERE database_role='cloud_a';
    """)

    commit_as(
        "cloud_a",807,1,1009,
        "GRUK_ACCESS_DENIED"
    )

    as_user(
        "cloud_a",
        "SELECT * FROM "
        "gruk_cloud.list_versions('archivo');",
        "GRUK_ACCESS_DENIED"
    )

    print("PASS IDENTIDAD_REVOCADA")

    assert used("seguridad-a")==100
    assert used("seguridad-b")==100

    assert query("""
        SELECT count(*) FROM gruk_cloud.audit_events
        WHERE tenant_id IN (
            'seguridad-a','seguridad-b'
        );
    """)=="2"

    print("PASS RECONCILIACION_GATEWAY")




finally:
    if (data/"postmaster.pid").exists():
        run(
            "pg_ctl","-D",str(data),
            "-m","fast","-w","stop"
        )

    shutil.rmtree(T)
    print("POSTGRESQL_TEMPORAL_LIMPIO")
