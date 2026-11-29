const pool = require('../config/db');

async function create(agreement, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO profit_sharing_agreements (
       event_id, session_price, share_percentage, min_session_threshold, transport_fee
     )
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, session_price, share_percentage, min_session_threshold, transport_fee,
               mou_status, settlement_status`,
    [
      agreement.event_id,
      agreement.session_price,
      agreement.share_percentage,
      agreement.min_session_threshold,
      agreement.transport_fee,
    ]
  );
  return rows[0];
}

async function updateByEventId(eventId, { mou_status, settlement_status }, db = pool) {
  const sets = [];
  const params = [eventId];
  if (mou_status !== undefined) {
    params.push(mou_status);
    sets.push(`mou_status = $${params.length}`);
  }
  if (settlement_status !== undefined) {
    params.push(settlement_status);
    sets.push(`settlement_status = $${params.length}`);
  }
  if (!sets.length) return null;
  const { rows } = await db.query(
    `UPDATE profit_sharing_agreements
        SET ${sets.join(', ')}
      WHERE event_id = $1
      RETURNING id, mou_status, settlement_status`,
    params
  );
  return rows[0] || null;
}

module.exports = { create, updateByEventId };
