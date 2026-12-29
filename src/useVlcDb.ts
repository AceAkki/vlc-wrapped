import { useCallback, useState } from "react";
import initSqlJs, {
  type Database,
  type BindParams,
  type SqlValue,
  type SqlJsStatic,
} from "sql.js";

let SQLPromise: Promise<SqlJsStatic> | null = null;

function getSQL(): Promise<SqlJsStatic> {
  if (!SQLPromise) {
    SQLPromise = initSqlJs({ locateFile: () => "/sql-wasm.wasm" });
  }
  return SQLPromise;
}

export type Row = Record<string, SqlValue>;

export interface UseVlcDbResult {
  db: Database | null;
  tables: string[];
  fileName: string | null;
  error: string | null;
  loadFile: (file: File) => Promise<Database>;
}

export function useVlcDb(): UseVlcDbResult {
  const [db, setDb] = useState<Database | null>(null);
  const [tables, setTables] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFile = useCallback(async (file: File): Promise<Database> => {
    try {
      const SQL = await getSQL();
      const buf = await file.arrayBuffer();

      const magic = new TextDecoder().decode(new Uint8Array(buf, 0, 16));
      if (!magic.startsWith("SQLite format 3")) {
        throw new Error("Not a SQLite database file.");
      }

      const database = new SQL.Database(new Uint8Array(buf));
      const res = database.exec(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
      );
      const names = res[0]?.values.map((v) => String(v[0])) ?? [];
      setTables(names);
      setDb(database);
      setFileName(file.name);
      setError(null);
      return database;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      throw e;
    }
  }, []);

  return { db, tables, fileName, error, loadFile };
}

/** Run a query and return rows as typed objects. */
export function queryAll<T = Row>(
  db: Database,
  sql: string,
  params?: BindParams,
): T[] {
  const stmt = db.prepare(sql);
  const hasParams =
    params != null && (!Array.isArray(params) || params.length > 0);
  if (hasParams) stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) rows.push(stmt.getAsObject() as unknown as T);
  stmt.free();
  return rows;
}
