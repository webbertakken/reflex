import { Column, type Sql } from './sql.ts'

/**
 * Brings the days of lines that an older ledger kept into the tables of a newer one. Nobody read
 * them for faults, so they have none; all else that was known of them stays, and so does what
 * finds their words. It never changes again, as no other change does.
 */
export const linesWithoutFaults = (sql: Sql): void => {
  const days = sql
    .run(
      `SELECT substr(name, 7) AS day FROM sqlite_master WHERE type = 'table' AND name GLOB 'lines_[0-9]*'`,
    )
    .map((row) => Column.text(row, 'day'))

  for (const day of days) {
    for (const statement of [
      `ALTER TABLE lines_${day} RENAME TO older_lines`,
      `INSERT INTO sources (name, lasting, last) SELECT source, 0, max(at) FROM older_lines
        WHERE true GROUP BY source ON CONFLICT (name) DO UPDATE SET last = max(last, excluded.last)`,
      `CREATE TABLE lines_${day} (
        number INTEGER PRIMARY KEY,
        at INTEGER NOT NULL,
        level INTEGER NOT NULL,
        source INTEGER NOT NULL,
        fault INTEGER NOT NULL,
        part TEXT,
        fields_at INTEGER,
        fields_end INTEGER,
        line TEXT NOT NULL
      )`,
      `INSERT INTO lines_${day} (number, at, level, source, fault, line)
        SELECT older_lines.number, at, CASE level WHEN 'debug' THEN 0 WHEN 'info' THEN 1
          WHEN 'warn' THEN 2 ELSE 3 END, sources.number, 0, line
        FROM older_lines JOIN sources ON sources.name = older_lines.source`,
      `DROP TABLE older_lines`,
      `CREATE INDEX sources_${day} ON lines_${day} (source)`,
      `CREATE INDEX grave_${day} ON lines_${day} (number) WHERE level >= 2`,
      `CREATE INDEX debug_${day} ON lines_${day} (number) WHERE level = 0`,
      `CREATE INDEX faults_${day} ON lines_${day} (fault) WHERE fault > 0`,
      `CREATE TRIGGER index_${day} AFTER INSERT ON lines_${day} BEGIN
        INSERT INTO words_${day} (rowid, line) VALUES (new.number, new.line);
      END`,
      ...(['line_minutes', 'line_hours'] as const).map((table) => {
        const grain = table === 'line_hours' ? 3_600_000 : 60_000
        return `INSERT INTO ${table} (at, source, level, fault, came)
          SELECT at - at % ${grain}, source, level, 0, count(*) FROM lines_${day} GROUP BY 1, 2, 3
          ON CONFLICT DO UPDATE SET came = came + excluded.came`
      }),
    ]) {
      sql.run(statement)
    }
  }
}
