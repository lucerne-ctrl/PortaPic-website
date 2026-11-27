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

module.exports = { create };
