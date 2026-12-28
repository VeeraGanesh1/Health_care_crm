import { pool } from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';

export default {
  getInternReport: async (user, filters = {}) => {
    if (user.role !== 'intern') {
      throw new AppError('Only interns can access this', 403, 'FORBIDDEN');
    }

    const { range, week, month } = filters;
    let whereClause = 'WHERE assigned_to_id = $1';
    const params = [user.id];

    const IST_DATE = "(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date";
    const IST_TIMESTAMP = "(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')";

    if (range === 'today') {
      whereClause += ` AND DATE(created_at AT TIME ZONE 'Asia/Kolkata') = ${IST_DATE}`;
    } else if (range === 'week' && week) {
      whereClause += ` AND FLOOR((EXTRACT(DAY FROM (${IST_TIMESTAMP} - (created_at AT TIME ZONE 'Asia/Kolkata'))) / 7)) + 1 = $${params.length + 1}`;
      params.push(parseInt(week, 10));
    } else if (range === 'month' && month) {
      whereClause += ` AND FLOOR((EXTRACT(DAY FROM (${IST_TIMESTAMP} - (created_at AT TIME ZONE 'Asia/Kolkata'))) / 30)) + 1 = $${params.length + 1}`;
      params.push(parseInt(month, 10));
    }

    const query = `
      SELECT 
        COUNT(*) as total_leads,
        SUM(CASE WHEN status != 'Not Contacted' THEN 1 ELSE 0 END) as contacted_leads,
        SUM(CASE WHEN status = 'Demo Scheduled' THEN 1 ELSE 0 END) as demo_scheduled,
        SUM(CASE WHEN status = 'Converted' THEN 1 ELSE 0 END) as converted_leads,
        SUM(CASE WHEN status = 'Converted' THEN COALESCE(plan_value * duration, 0) ELSE 0 END) as revenue
      FROM leads
      ${whereClause}
    `;

    const res = await pool.query(query, params);
    const data = res.rows[0];

    const scheduled = parseInt(data.demo_scheduled, 10) || 0;
    const converted = parseInt(data.converted_leads, 10) || 0;
    const contacted = parseInt(data.contacted_leads, 10) || 0;

    const totalDemos = scheduled + converted;

    const conversion_rate =
      contacted > 0
        ? ((totalDemos / contacted) * 100).toFixed(2)
        : '0.00';

    return {
      total_leads: parseInt(data.total_leads, 10) || 0,
      contacted_leads: contacted,
      demo_scheduled: totalDemos,
      converted_leads: converted,
      conversion_rate: parseFloat(conversion_rate),
      revenue: parseFloat(data.revenue) || 0
    };
  }
};
