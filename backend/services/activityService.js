import { pool } from '../config/db.js';

export default {
  getActivities: async () => {
    const res = await pool.query('SELECT * FROM activity_log ORDER BY timestamp DESC');
    return res.rows;
  }
};
