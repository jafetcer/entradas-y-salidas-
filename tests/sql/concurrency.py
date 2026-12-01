#!/usr/bin/env python3
"""Pruebas concurrentes REALES, solo PostgreSQL LOCAL desechable.

Ejecutar: python3 -B tests/sql/concurrency.py
No depende de psycopg, Supabase, PostgREST, Git ni servicios externos.
Crea una DB con nombre aleatorio usando template0 y elimina esa misma DB en
finally, incluso si falla una aserción. No acepta una DB existente como argumento.
Reproduce auth.users VIEW y auth.uid() exactamente desde atomic.sql. La migración
no se modifica. PostgreSQL 16 o 17; atomic.sql completo requiere 17 y no se ejecuta.

Los roles anon/authenticated/service_role son globales en PostgreSQL: como en el
fixture atomic.sql, se crean si faltan, únicamente con los atributos del fixture.
No se altera ningún rol existente. Se eliminan solamente los roles creados aquí,
comprobando su OID y sin CASCADE, después de eliminar la DB desechable. Se requiere
un clúster local de pruebas y sudo -n -u postgres. Toda conexión usa socket local,
puerto 5432, cluster main; se ignora PGHOST/PGDATABASE/PGSERVICE del entorno.

Por caso: dos psql independientes hacen BEGIN READ COMMITTED, SET LOCAL ROLE
 authenticated y claims locales; una barrera libera ambos scripts. Un pg_sleep
previo (0.15/0.40 s) favorece al primer participante, que retiene los locks 2 s
DESPUÉS de la RPC y ANTES del COMMIT. Un observador de SOLO esta DB exige evidencia
pg_blocking_pids de bloqueo real. Sin esa evidencia, la prueba falla aunque los
resultados finales parezcan correctos. Los fallos RPC hacen salir psql y el backend
revierte la transacción; los éxitos requieren un marcador posterior al COMMIT.
La salida JSON informa resultados observados, SQLSTATE, PIDs, bloqueo y duración.
"""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import queue
import re
import signal
import subprocess
import threading
import time
import uuid


ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase" / "migration.sql"
ATOMIC = ROOT / "tests" / "sql" / "atomic.sql"
ADMIN_ID = "00000000-0000-4000-8000-000000000001"
ADMIN_EMAIL = "fixture-1@example.invalid"
DB_PREFIX = "material_concurrency_test_"
SOCKET = "/var/run/postgresql"
PORT = "5432"
PRE_SLEEP = (0.15, 0.40)
HOLD_SECONDS = 2.0
TIMEOUT = 25
ROLE_DEFINITIONS = {
    "anon": "NOLOGIN NOINHERIT",
    "authenticated": "NOLOGIN NOINHERIT",
    "service_role": "NOLOGIN NOINHERIT BYPASSRLS",
}


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def literal(value):
    return "'" + str(value).replace("'", "''") + "'"


def psql_command(database):
    return [
        "sudo", "-n", "-u", "postgres", "env", "-i",
        "PATH=/usr/bin:/bin", "LC_ALL=C.UTF-8", "PGCLUSTER=16/main",
        "psql", "-X", "--no-password", "-h", SOCKET, "-p", PORT,
        "-U", "postgres", "-d", database, "-qAt",
        "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose",
        "-v", "SHOW_CONTEXT=never",
    ]


def run_sql(database, sql, timeout=TIMEOUT):
    result = subprocess.run(
        psql_command(database), input=sql, text=True, capture_output=True,
        timeout=timeout, cwd="/", env={"PATH": "/usr/bin:/bin"},
    )
    if result.returncode:
        raise RuntimeError(
            f"psql {database} exit={result.returncode}: {result.stderr.strip()}"
        )
    return result.stdout.strip()


def json_sql(database, query):
    return json.loads(run_sql(database, query))


class Session:
    """psql persistente: comunicación por pipes, sin archivos auxiliares."""

    def __init__(self, database, label):
        self.label = label
        self.pid = None
        self.output = []
        self.errors = []
        self.lines = queue.Queue()
        self.process = subprocess.Popen(
            psql_command(database), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE, text=True, bufsize=1, cwd="/",
            env={"PATH": "/usr/bin:/bin"},
        )
        self.stdout_thread = threading.Thread(target=self._stdout, daemon=True)
        self.stderr_thread = threading.Thread(target=self._stderr, daemon=True)
        self.stdout_thread.start()
        self.stderr_thread.start()

    def _stdout(self):
        for line in self.process.stdout:
            value = line.rstrip("\n")
            self.output.append(value)
            self.lines.put(value)
        self.lines.put(None)

    def _stderr(self):
        for line in self.process.stderr:
            self.errors.append(line.rstrip("\n"))

    def batch(self, sql):
        marker = "BATCH_DONE_" + uuid.uuid4().hex
        self.process.stdin.write(sql + "\n\\echo " + marker + "\n")
        self.process.stdin.flush()
        deadline = time.monotonic() + TIMEOUT
        rows = []
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError(f"Timeout de sesión {self.label}")
            value = self.lines.get(timeout=remaining)
            if value is None:
                self.process.wait(timeout=5)
                self.stderr_thread.join(timeout=5)
                return rows, self.process.returncode
            if value == marker:
                return rows, 0
            rows.append(value)

    def prepare(self):
        claims = json.dumps({
            "sub": ADMIN_ID, "email": ADMIN_EMAIL, "role": "authenticated",
            "app_metadata": {"role": "admin"},
            "user_metadata": {"role": "admin"},
        })
        rows, code = self.batch(f"""
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '10s';
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', {literal(ADMIN_ID)}, true);
SELECT pg_catalog.set_config('request.jwt.claims', {literal(claims)}, true);
SELECT 'READY:' || pg_catalog.jsonb_build_object(
  'pid', pg_catalog.pg_backend_pid(), 'currentUser', current_user,
  'accessRole', public.material_access_role(),
  'sub', pg_catalog.current_setting('request.jwt.claim.sub'),
  'claims', pg_catalog.current_setting('request.jwt.claims')::jsonb,
  'isolation', pg_catalog.current_setting('transaction_isolation'))::text;
""")
        require(code == 0, f"No se pudo preparar {self.label}: {self.errors}")
        ready = [json.loads(row[6:]) for row in rows if row.startswith("READY:")]
        require(len(ready) == 1, f"READY ausente: {rows}")
        ready = ready[0]
        require(ready["currentUser"] == "authenticated", "RPC no corre como authenticated")
        require(ready["accessRole"] == "admin", "Admin no reconocido desde allowlist")
        require(ready["sub"] == ADMIN_ID, "Claim local incorrecto")
        require(ready["isolation"] == "read committed", "Aislamiento incorrecto")
        self.pid = ready["pid"]
        return ready

    def close(self):
        if self.process.poll() is None:
            try:
                self.process.stdin.write("ROLLBACK;\n\\quit\n")
                self.process.stdin.flush()
                self.process.stdin.close()
                self.process.wait(timeout=18)
            except (BrokenPipeError, OSError, subprocess.TimeoutExpired):
                self.process.terminate()
                try:
                    self.process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    self.process.kill()
                    self.process.wait(timeout=5)
        for stream in (self.process.stdin, self.process.stdout, self.process.stderr):
            if stream and not stream.closed:
                stream.close()
        self.stdout_thread.join(timeout=5)
        self.stderr_thread.join(timeout=5)


def equipment_snapshot(database):
    return json_sql(database, """
SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(e) ORDER BY e.id), '[]'::jsonb)
FROM public.material_equipment e;
""")


def movement_snapshot(database):
    return json_sql(database, """
SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(m) ORDER BY m.id), '[]'::jsonb)
FROM public.material_movements m;
""")


def payload(request_id, equipment_id):
    return {
        "id": request_id, "equipmentId": equipment_id, "version": 0,
        "direction": "SALIDA", "destinationId": 2, "technicianId": 1,
        "notes": "  prueba concurrente  ", "source": "scanner", "confirmed": True,
    }


def observe_block(database, sessions, threads):
    deadline = time.monotonic() + 7
    pids = ",".join(str(session.pid) for session in sessions)
    while time.monotonic() < deadline:
        samples = json_sql(database, f"""
SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(s)), '[]'::jsonb)
FROM (
  SELECT pid, pg_catalog.pg_blocking_pids(pid) AS "blockingPids",
    wait_event_type AS "waitEventType", wait_event AS "waitEvent", state, query
  FROM pg_catalog.pg_stat_activity
  WHERE datname = pg_catalog.current_database() AND pid IN ({pids})
  ORDER BY pid LIMIT 2
) s;
""")
        by_pid = {sample["pid"]: sample for sample in samples}
        for waiter in samples:
            for blocker in waiter["blockingPids"]:
                held = by_pid.get(blocker)
                if held and waiter["waitEventType"] == "Lock" and "pg_sleep(2.0)" in held["query"]:
                    return {"waiter": waiter, "holder": held}
        if not any(thread.is_alive() for thread in threads):
            break
        time.sleep(0.04)
    raise AssertionError("No se observó bloqueo real entre las dos RPC durante sleep pre-COMMIT")


def run_case(database, name, inputs, expected_error=None, expected_wait=None):
    started = time.monotonic()
    before_equipment = equipment_snapshot(database)
    before_movements = movement_snapshot(database)
    target_ids = {request["equipmentId"] for request in inputs}
    require(all(row["state"] == "unknown" and row["version"] == 0
                for row in before_equipment if row["id"] in target_ids),
            f"{name}: los equipos de prueba no están frescos")
    sessions = []
    threads = []
    results = [None, None]
    worker_errors = []
    barrier = threading.Barrier(3, timeout=10)
    ready = []
    blocking = None

    def worker(index):
        try:
            barrier.wait()
            rpc_input = literal(json.dumps(inputs[index], ensure_ascii=False))
            hold_sql = f"SELECT pg_catalog.pg_sleep({HOLD_SECONDS});" if index == 0 else ""
            begin_time = time.monotonic()
            rows, code = sessions[index].batch(f"""
SELECT pg_catalog.pg_sleep({PRE_SLEEP[index]});
SELECT 'RPC_RESULT:' || public.material_record({rpc_input}::jsonb)::text;
{hold_sql}
COMMIT;
\\echo COMMITTED
""")
            elapsed = time.monotonic() - begin_time
            returned = [json.loads(row[11:]) for row in rows if row.startswith("RPC_RESULT:")]
            states = re.findall(r"ERROR:\s+([0-9A-Z]{5}):", "\n".join(sessions[index].errors))
            results[index] = {
                "connection": index + 1, "pid": sessions[index].pid,
                "psqlExit": code, "committed": code == 0 and "COMMITTED" in rows,
                "sqlstates": states, "rpc": returned[0] if len(returned) == 1 else None,
                "error": "\n".join(sessions[index].errors) or None,
                "durationSeconds": round(elapsed, 3),
            }
        except BaseException as exc:
            worker_errors.append(f"connection {index + 1}: {type(exc).__name__}: {exc}")

    try:
        for index in range(2):
            session = Session(database, f"{name}/{index + 1}")
            sessions.append(session)
            ready.append(session.prepare())
        require(sessions[0].pid != sessions[1].pid, "Se necesitan dos backends distintos")
        for index in range(2):
            thread = threading.Thread(target=worker, args=(index,), daemon=True)
            threads.append(thread)
            thread.start()
        barrier.wait()
        blocking = observe_block(database, sessions, threads)
        require(blocking["waiter"]["waitEvent"] == expected_wait,
                f"{name}: bloqueo inesperado {blocking}")
        for thread in threads:
            thread.join(timeout=TIMEOUT)
        require(not any(thread.is_alive() for thread in threads), f"{name}: worker no terminó")
        require(not worker_errors, f"{name}: {worker_errors}")
        require(all(result is not None for result in results), f"{name}: resultados incompletos")
    finally:
        barrier.abort()
        for session in sessions:
            session.close()
        for thread in threads:
            thread.join(timeout=5)

    after_equipment = equipment_snapshot(database)
    after_movements = movement_snapshot(database)
    successes = [result for result in results if result["committed"]]
    errors = [result for result in results if not result["committed"]]
    if expected_error:
        require(len(successes) == 1 and len(errors) == 1, f"{name}: no hay 1 commit y 1 error: {results}")
        require(errors[0]["psqlExit"] == 3 and errors[0]["sqlstates"] == [expected_error],
                f"{name}: SQLSTATE distinto de {expected_error}: {errors}")
        require(errors[0]["rpc"] is None, f"{name}: la RPC fallida devolvió movimiento")
    else:
        require(len(successes) == 2 and not errors, f"{name}: no hay dos commits: {results}")
        require(sorted(result["rpc"]["recovered"] for result in successes) == [False, True],
                f"{name}: se esperaba recovered false y true")
        originals = [{key: value for key, value in result["rpc"].items() if key != "recovered"}
                     for result in successes]
        require(originals[0] == originals[1], f"{name}: recuperación no devuelve el mismo movimiento")

    require(len(after_movements) == len(before_movements) + 1, f"{name}: historial incrementó distinto de uno")
    before_movement_ids = {row["id"] for row in before_movements}
    added = [row for row in after_movements if row["id"] not in before_movement_ids]
    require(len(added) == 1, f"{name}: debe existir exactamente un movimiento nuevo")
    require([row for row in after_movements if row["id"] in before_movement_ids] == before_movements,
            f"{name}: un movimiento preexistente fue alterado")
    movement = added[0]
    winner_equipment = movement["equipmentId"]
    require(winner_equipment in target_ids, f"{name}: equipo ganador ajeno")
    require(movement["direction"] == "SALIDA", f"{name}: dirección incorrecta")
    require(movement["actorOpenId"] == ADMIN_ID and movement["actorName"] == ADMIN_EMAIL,
            f"{name}: identidad no coincide con fixture")
    for result in successes:
        require({key: value for key, value in result["rpc"].items() if key != "recovered"} == movement,
                f"{name}: respuesta RPC no coincide con historial persistido")
    require(any(result["rpc"]["recovered"] is False for result in successes), f"{name}: falta primera inserción")
    before_by_id = {row["id"]: row for row in before_equipment}
    require(len(after_equipment) == len(before_equipment), f"{name}: catálogo cambió de tamaño")
    for row in after_equipment:
        if row["id"] == winner_equipment:
            require(row["state"] == "outside" and row["version"] == 1,
                    f"{name}: equipo ganador no está outside/version 1")
            require(row["departureMs"] == movement["occurredMs"]
                    and row["destination"] == "Hospital Prueba"
                    and row["technician"] == "Técnico Prueba", f"{name}: estado incompleto")
            allowed_changes = {"state", "version", "departureMs", "destination", "technician"}
            require({key: value for key, value in row.items() if key not in allowed_changes}
                    == {key: value for key, value in before_by_id[row["id"]].items() if key not in allowed_changes},
                    f"{name}: se cambiaron metadatos del equipo ganador")
        else:
            require(row == before_by_id[row["id"]], f"{name}: equipo ajeno modificado: {row['id']}")
    target_summary = [{"id": row["id"], "state": row["state"], "version": row["version"]}
                      for row in after_equipment if row["id"] in target_ids]
    result = {
        "case": name, "passed": True, "ready": ready, "connections": results,
        "observedBlocking": blocking, "movementCountBefore": len(before_movements),
        "movementCountAfter": len(after_movements), "newMovements": len(added),
        "equipment": target_summary, "allOtherEquipmentUnchanged": True,
        "durationSeconds": round(time.monotonic() - started, 3),
    }
    print(json.dumps(result, ensure_ascii=False), flush=True)
    return result


def interrupt(signum, frame):
    raise KeyboardInterrupt(f"Señal {signum}; ejecutando limpieza")


def main():
    started = time.monotonic()
    database = DB_PREFIX + uuid.uuid4().hex
    created_database = False
    created_roles = {}
    cases = []
    cleanup_errors = []
    failure = None
    report = {"database": database, "migration": str(MIGRATION), "atomicFixture": str(ATOMIC)}
    signal.signal(signal.SIGTERM, interrupt)
    try:
        # Lecturas de archivos existentes; nunca ejecuta atomic.sql completo.
        migration_text = MIGRATION.read_text(encoding="utf-8")
        atomic_text = ATOMIC.read_text(encoding="utf-8")
        fixture_start = atomic_text.index("CREATE SCHEMA material_test_auth;")
        fixture_end = atomic_text.index("-- psql resuelve esta ruta respecto a atomic.sql.")
        auth_fixture = atomic_text[fixture_start:fixture_end]
        require("CREATE VIEW auth.users AS SELECT * FROM material_test_auth.users_fixture;" in auth_fixture,
                "Fixture auth.users no coincide con VIEW local esperada")
        report["migrationSha256"] = hashlib.sha256(migration_text.encode()).hexdigest()
        report["authMockSha256"] = hashlib.sha256(auth_fixture.encode()).hexdigest()
        server = json_sql("postgres", """
SELECT pg_catalog.jsonb_build_object('version', pg_catalog.version(),
  'versionNum', pg_catalog.current_setting('server_version_num')::integer,
  'socketConnection', pg_catalog.inet_server_addr() IS NULL,
  'superuser', (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname = current_user));
""")
        require(server["socketConnection"] and server["superuser"], "Se requiere superuser por socket LOCAL")
        require(server["versionNum"] // 10000 in (16, 17), "Se requiere PostgreSQL 16 o 17")
        report["server"] = server
        require(re.fullmatch(DB_PREFIX + r"[0-9a-f]{32}", database), "Nombre de DB inseguro")
        run_sql("postgres", f'CREATE DATABASE "{database}" WITH TEMPLATE template0 OWNER postgres;')
        created_database = True
        run_sql(database, """
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname IN ('auth', 'material_test_auth'))
    OR pg_catalog.to_regclass('public.material_equipment') IS NOT NULL THEN
    RAISE EXCEPTION 'Se requiere DB local vacía; no ejecutar sobre proyecto real.';
  END IF;
END;
$guard$;
""")
        for role, attributes in ROLE_DEFINITIONS.items():
            existing = run_sql(database, f"SELECT oid FROM pg_catalog.pg_roles WHERE rolname = {literal(role)};")
            if existing:
                continue
            # Registrar antes de CREATE para limpiar también ante una interrupción.
            created_roles[role] = None
            run_sql(database, f"CREATE ROLE {role} {attributes};")
            created_roles[role] = int(run_sql(database, f"SELECT oid FROM pg_catalog.pg_roles WHERE rolname = {literal(role)};"))
        report["temporaryRolesCreated"] = list(created_roles)
        run_sql(database, "BEGIN;\n" + auth_fixture + "\n" + migration_text + "\nCOMMIT;", timeout=60)
        run_sql(database, f"""
BEGIN;
INSERT INTO material_test_auth.users_fixture (id, email, email_confirmed_at)
VALUES ({literal(ADMIN_ID)}::uuid, {literal(ADMIN_EMAIL)}, pg_catalog.clock_timestamp());
INSERT INTO public.material_access (email, role, active)
VALUES ({literal(ADMIN_EMAIL)}, 'admin', true);
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', {literal(ADMIN_ID)}, true);
SELECT pg_catalog.set_config('request.jwt.claims', {literal(json.dumps({'sub': ADMIN_ID, 'role': 'authenticated'}))}, true);
SELECT public.material_add_option('technician', '  Técnico Prueba  ');
SELECT public.material_add_option('destination', ' Hospital Prueba ');
COMMIT;
""")
        require(len(equipment_snapshot(database)) == 39, "El seed no contiene los 39 equipos")
        require(movement_snapshot(database) == [], "La DB nueva tiene movimientos previos")
        options = json_sql(database, """
SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', id, 'kind', kind, 'name', name) ORDER BY id)
FROM public.material_options;
""")
        require(options == [
            {"id": 1, "kind": "technician", "name": "Técnico Prueba"},
            {"id": 2, "kind": "destination", "name": "Hospital Prueba"},
        ], "Opciones fixture distintas de atomic.sql")
        cases.append(run_case(database, "A_different_uuid_same_equipment", [
            payload("10000000-0000-4000-8000-000000000001", 1),
            payload("10000000-0000-4000-8000-000000000002", 1),
        ], expected_error="40001", expected_wait="transactionid"))
        cases.append(run_case(database, "B_same_uuid_same_payload", [
            payload("20000000-0000-4000-8000-000000000001", 2),
            payload("20000000-0000-4000-8000-000000000001", 2),
        ], expected_wait="advisory"))
        cases.append(run_case(database, "C_same_uuid_different_equipment", [
            payload("30000000-0000-4000-8000-000000000001", 3),
            payload("30000000-0000-4000-8000-000000000001", 4),
        ], expected_error="23505", expected_wait="advisory"))
        report["finalMovementCount"] = len(movement_snapshot(database))
        require(report["finalMovementCount"] == 3, "El total final no es tres movimientos")
    except BaseException as exc:
        failure = f"{type(exc).__name__}: {exc}"
    finally:
        # Los nombres/OID son exclusivamente propiedad de esta ejecución.
        if created_database:
            try:
                run_sql("postgres", f'DROP DATABASE "{database}" WITH (FORCE);', timeout=45)
            except BaseException as exc:
                cleanup_errors.append(f"DROP DATABASE: {type(exc).__name__}: {exc}")
        try:
            report["databaseDeleted"] = run_sql("postgres", f"SELECT NOT EXISTS (SELECT 1 FROM pg_catalog.pg_database WHERE datname = {literal(database)});") == "t"
            if not report["databaseDeleted"]:
                cleanup_errors.append("La DB desechable todavía existe")
        except BaseException as exc:
            cleanup_errors.append(f"Verificación DB: {exc}")
        for role, owned_oid in reversed(list(created_roles.items())):
            try:
                observed = run_sql("postgres", f"SELECT oid FROM pg_catalog.pg_roles WHERE rolname = {literal(role)};")
                if observed:
                    if owned_oid is None or int(observed) != owned_oid:
                        raise RuntimeError(f"OID del rol {role} cambió; no se eliminará un rol ajeno")
                    run_sql("postgres", f"DROP ROLE {role};")
                require(not run_sql("postgres", f"SELECT oid FROM pg_catalog.pg_roles WHERE rolname = {literal(role)};"),
                        f"El rol temporal {role} todavía existe")
            except BaseException as exc:
                cleanup_errors.append(f"DROP ROLE {role}: {type(exc).__name__}: {exc}")
        report.update({
            "passed": failure is None and not cleanup_errors and len(cases) == 3,
            "casesPassed": len(cases), "failure": failure,
            "cleanupErrors": cleanup_errors,
            "temporaryRolesDeleted": not any("ROLE" in error for error in cleanup_errors),
            "durationSeconds": round(time.monotonic() - started, 3),
        })
        print(json.dumps({"summary": report}, ensure_ascii=False), flush=True)
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
