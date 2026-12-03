export const REPORT_FROM_DATE = '2026-11-15';

// Escape data values at both SQL literal layers used by OPENQUERY.
export const sqlLiteral = (value) => `'${String(value).replaceAll("'", "''")}'`;
export const openQueryLiteral = (value) => sqlLiteral(value).replaceAll("'", "''");

export function moScope(mos) {
  return {
    local: mos.map(sqlLiteral).join(','),
    remote: mos.map(openQueryLiteral).join(','),
  };
}
