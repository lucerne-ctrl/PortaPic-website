const { types } = require('pg');

// Global pg type parsers (applies to every query made through `pg`).
// INT8 / BIGINT (IDR amounts, COUNT(*)) -> JS number. Values stay far below Number.MAX_SAFE_INTEGER.
types.setTypeParser(20, (value) => (value === null ? null : Number(value)));
// NUMERIC (distance_km, share_percentage) -> JS number
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));
// DATE -> keep as 'YYYY-MM-DD' string to avoid timezone shifts between Neon (UTC) and Asia/Jakarta
types.setTypeParser(1082, (value) => value);

module.exports = types;
