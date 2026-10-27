import { Pool } from 'pg';
import { randomBytes } from 'crypto';

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

type CallRecord = {
  id: number;
  [key: string]: unknown;
};

type TaskRecord = {
  id: number;
  [key: string]: unknown;
};

const getPool = () => {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
  if (!connectionString) {
    throw new Error('Missing database connection string. Set DATABASE_URL or POSTGRES_URL.');
  }

  pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  return pool;
};

const buildWhereClause = (filters: Array<{ sql: string; value: unknown }>) => {
  const values: unknown[] = [];
  const clauses = filters.map((filter) => {
    values.push(filter.value);
    return filter.sql.replace('?', `$${values.length}`);
  });

  return {
    where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    values,
  };
};

const createTrackingCode = () => {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `TBK-${date}-${randomBytes(3).toString('hex').toUpperCase()}`;
};

const getSlaHours = (urgency: string) => {
  if (urgency === 'Dangerous') return 2;
  if (urgency === 'High') return 8;
  if (urgency === 'Low') return 72;
  return 24;
};

const ensureDatabase = async () => {
  if (!schemaReady) {
    schemaReady = getPool().query(`
      CREATE TABLE IF NOT EXISTS calls (
        id SERIAL PRIMARY KEY,
        full_name TEXT NOT NULL,
        district TEXT,
        neighborhood TEXT,
        city TEXT,
        phone_number TEXT NOT NULL,
        urgent_level TEXT NOT NULL,
        reason_of_call TEXT NOT NULL,
        summary TEXT NOT NULL,
        transcript TEXT NOT NULL,
        authority TEXT NOT NULL,
        category TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      ALTER TABLE calls ADD COLUMN IF NOT EXISTS tracking_code TEXT;
      ALTER TABLE calls ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'received';
      ALTER TABLE calls ADD COLUMN IF NOT EXISTS priority_score INTEGER NOT NULL DEFAULT 50;
      ALTER TABLE calls ADD COLUMN IF NOT EXISTS duplicate_group TEXT;
      ALTER TABLE calls ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMPTZ;
      ALTER TABLE calls ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
      ALTER TABLE calls ADD COLUMN IF NOT EXISTS analysis JSONB;

      UPDATE calls
      SET tracking_code = 'TBK-' || TO_CHAR(created_at, 'YYMMDD') || '-' || LPAD(id::text, 6, '0')
      WHERE tracking_code IS NULL;

      UPDATE calls
      SET sla_due_at = created_at + CASE urgent_level
        WHEN 'Dangerous' THEN INTERVAL '2 hours'
        WHEN 'High' THEN INTERVAL '8 hours'
        WHEN 'Low' THEN INTERVAL '72 hours'
        ELSE INTERVAL '24 hours'
      END
      WHERE sla_due_at IS NULL;

      CREATE TABLE IF NOT EXISTS tasks (
        id SERIAL PRIMARY KEY,
        call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
        authority TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        priority TEXT NOT NULL DEFAULT 'medium',
        assigned_to TEXT,
        due_date TIMESTAMPTZ,
        completed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS call_status_history (
        id BIGSERIAL PRIMARY KEY,
        call_id INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
        status TEXT NOT NULL,
        note TEXT,
        actor TEXT NOT NULL DEFAULT 'system',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS problem_insights (
        group_key TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        authority TEXT NOT NULL,
        city TEXT,
        occurrence_count INTEGER NOT NULL DEFAULT 1,
        title TEXT NOT NULL,
        root_cause TEXT NOT NULL,
        recommendation TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS citizen_notifications (
        id BIGSERIAL PRIMARY KEY,
        call_id INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
        channel TEXT NOT NULL DEFAULT 'in_app',
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'recorded',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_calls_city ON calls(city);
      CREATE INDEX IF NOT EXISTS idx_calls_category ON calls(category);
      CREATE INDEX IF NOT EXISTS idx_calls_urgent_level ON calls(urgent_level);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_calls_tracking_code ON calls(tracking_code);
      CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status);
      CREATE INDEX IF NOT EXISTS idx_calls_duplicate_group ON calls(duplicate_group);
      CREATE INDEX IF NOT EXISTS idx_calls_sla_due_at ON calls(sla_due_at);
      CREATE INDEX IF NOT EXISTS idx_tasks_call_id ON tasks(call_id);
      CREATE INDEX IF NOT EXISTS idx_tasks_authority ON tasks(authority);
      CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
      CREATE INDEX IF NOT EXISTS idx_call_status_history_call_id ON call_status_history(call_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_problem_insights_count ON problem_insights(occurrence_count DESC);
    `).then(() => undefined);
  }

  await schemaReady;
};

export const initDatabase = async () => {
  await ensureDatabase();
  console.log('Postgres database ready');
};

export const db = {
  async getCalls(filters?: { authority?: string; category?: string; page?: number; limit?: number; urgency?: string; search?: string }) {
    await ensureDatabase();

    const activeFilters: Array<{ sql: string; value: unknown }> = [];

    if (filters?.authority && filters.authority !== 'All') {
      activeFilters.push({ sql: 'calls.authority = ?', value: filters.authority });
    }
    if (filters?.category && filters.category !== 'All') {
      activeFilters.push({ sql: 'calls.category = ?', value: filters.category });
    }
    if (filters?.urgency && filters.urgency !== 'All') {
      activeFilters.push({ sql: 'calls.urgent_level = ?', value: filters.urgency });
    }
    if (filters?.search) {
      activeFilters.push({
        sql: '(calls.full_name ILIKE ? OR calls.summary ILIKE ? OR calls.transcript ILIKE ? OR calls.tracking_code ILIKE ?)',
        value: `%${filters.search}%`,
      });
    }

    const values: unknown[] = [];
    const clauses = activeFilters.map((filter) => {
      if (filter.sql.includes('? OR')) {
        const placeholderCount = (filter.sql.match(/\?/g) || []).length;
        const start = values.length + 1;
        for (let index = 0; index < placeholderCount; index += 1) values.push(filter.value);
        let replacementIndex = start;
        return filter.sql.replace(/\?/g, () => `$${replacementIndex++}`);
      }

      values.push(filter.value);
      return filter.sql.replace('?', `$${values.length}`);
    });

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const countResult = await getPool().query(`SELECT COUNT(*)::int AS count FROM calls ${where}`, values);

    const page = filters?.page || 1;
    const limit = filters?.limit || 10;
    const offset = (page - 1) * limit;
    const dataResult = await getPool().query(
      `SELECT calls.*,
        COALESCE(problem_insights.occurrence_count, 1)::int AS duplicate_count
       FROM calls
       LEFT JOIN problem_insights ON problem_insights.group_key = calls.duplicate_group
       ${where}
       ORDER BY calls.created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

    return { data: dataResult.rows, count: countResult.rows[0]?.count || 0 };
  },

  async getStats() {
    await ensureDatabase();

    const [summary, categories, cities, statuses] = await Promise.all([
      getPool().query(`
        SELECT COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE urgent_level = 'Dangerous')::int AS dangerous,
          COUNT(*) FILTER (WHERE duplicate_group IS NOT NULL)::int AS repetitive
        FROM calls
      `),
      getPool().query(`
        SELECT category, COUNT(*)::int AS count,
          COUNT(*) FILTER (WHERE urgent_level = 'Dangerous')::int AS dangerous,
          COUNT(*) FILTER (WHERE duplicate_group IS NOT NULL)::int AS repetitive
        FROM calls GROUP BY category ORDER BY count DESC
      `),
      getPool().query(`
        SELECT COALESCE(NULLIF(TRIM(city), ''), 'غير محدد') AS city, COUNT(*)::int AS count
        FROM calls GROUP BY COALESCE(NULLIF(TRIM(city), ''), 'غير محدد')
        ORDER BY count DESC LIMIT 12
      `),
      getPool().query(`
        SELECT status, COUNT(*)::int AS count FROM calls GROUP BY status ORDER BY count DESC
      `),
    ]);

    return {
      total: summary.rows[0]?.total || 0,
      dangerous: summary.rows[0]?.dangerous || 0,
      repetitive: summary.rows[0]?.repetitive || 0,
      byCategory: categories.rows,
      byCity: cities.rows,
      byStatus: statuses.rows,
    };
  },

  async createCall(callData: {
    full_name: string;
    district?: string;
    neighborhood?: string;
    city?: string;
    phone_number: string;
    urgent_level: string;
    reason_of_call: string;
    summary: string;
    transcript: string;
    authority: string;
    category: string;
    analysis?: Record<string, unknown>;
  }) {
    await ensureDatabase();

    const trackingCode = createTrackingCode();
    const priorityScoreMap: Record<string, number> = { Dangerous: 100, High: 80, Normal: 50, Low: 20 };
    const slaHours = getSlaHours(callData.urgent_level);

    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
      `INSERT INTO calls (
        full_name, district, neighborhood, city, phone_number, urgent_level,
        reason_of_call, summary, transcript, authority, category, tracking_code,
        status, priority_score, sla_due_at, analysis
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
        'assigned', $13, NOW() + ($14 * INTERVAL '1 hour'), $15)
      RETURNING *`,
      [
        callData.full_name,
        callData.district || null,
        callData.neighborhood || null,
        callData.city || null,
        callData.phone_number,
        callData.urgent_level,
        callData.reason_of_call,
        callData.summary,
        callData.transcript,
        callData.authority,
        callData.category,
        trackingCode,
        priorityScoreMap[callData.urgent_level] || 50,
        slaHours,
        callData.analysis ? JSON.stringify(callData.analysis) : null,
      ]
      );

      const call = result.rows[0] as CallRecord;
      await client.query(
        `INSERT INTO call_status_history (call_id, status, note, actor) VALUES
          ($1, 'received', 'تم استلام البلاغ', 'system'),
          ($1, 'analyzed', 'تم تحليل البلاغ وتصنيفه بالذكاء الاصطناعي', 'ai'),
          ($1, 'assigned', 'تم توجيه البلاغ تلقائيًا إلى الجهة المختصة', 'system')`,
        [call.id]
      );
      await client.query(
        `INSERT INTO citizen_notifications (call_id, message)
         VALUES ($1, $2)`,
        [call.id, `تم استلام بلاغك وتوجيهه. رقم التتبع: ${trackingCode}`]
      );
      await client.query('COMMIT');
      return call;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async updateCallStatus(id: number, status: string, note?: string, actor = 'admin') {
    await ensureDatabase();
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `UPDATE calls
         SET status = $1, updated_at = NOW(),
             resolved_at = CASE WHEN $1 IN ('resolved', 'closed') THEN COALESCE(resolved_at, NOW()) ELSE resolved_at END
         WHERE id = $2 RETURNING *`,
        [status, id]
      );
      if (!result.rows[0]) throw new Error('Call not found');

      await client.query(
        `INSERT INTO call_status_history (call_id, status, note, actor) VALUES ($1, $2, $3, $4)`,
        [id, status, note || null, actor]
      );

      const taskStatus = status === 'closed' || status === 'resolved'
        ? 'completed'
        : status === 'in_progress'
          ? 'in_progress'
          : 'pending';
      await client.query(
        `UPDATE tasks SET status = $1, updated_at = NOW(),
          completed_at = CASE WHEN $1 = 'completed' THEN COALESCE(completed_at, NOW()) ELSE NULL END
         WHERE call_id = $2`,
        [taskStatus, id]
      );

      await client.query(
        `INSERT INTO citizen_notifications (call_id, message) VALUES ($1, $2)`,
        [id, note || `تم تحديث حالة بلاغك إلى ${status}`]
      );
      await client.query('COMMIT');
      return result.rows[0] as CallRecord;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async trackCall(trackingCode: string, phoneLast4: string) {
    await ensureDatabase();
    const callResult = await getPool().query(
      `SELECT tracking_code, status, category, urgent_level, authority, summary,
        city, neighborhood, created_at, updated_at, sla_due_at
       FROM calls
       WHERE UPPER(tracking_code) = UPPER($1) AND RIGHT(regexp_replace(phone_number, '\\D', '', 'g'), 4) = $2`,
      [trackingCode.trim(), phoneLast4]
    );
    if (!callResult.rows[0]) throw new Error('Call not found');
    const historyResult = await getPool().query(
      `SELECT id, status, note, actor, created_at
       FROM call_status_history
       WHERE call_id = (SELECT id FROM calls WHERE UPPER(tracking_code) = UPPER($1))
       ORDER BY created_at ASC`,
      [trackingCode.trim()]
    );
    return { ...callResult.rows[0], history: historyResult.rows };
  },

  async getDuplicateCandidates(category: string, callId: number) {
    await ensureDatabase();
    const result = await getPool().query(
      `SELECT id, summary, reason_of_call, city, neighborhood, duplicate_group, created_at
       FROM calls
       WHERE category = $1 AND id <> $2 AND created_at >= NOW() - INTERVAL '90 days'
       ORDER BY created_at DESC LIMIT 500`,
      [category, callId]
    );
    return result.rows;
  },

  async setDuplicateInsight(params: {
    callId: number;
    matchingIds: number[];
    groupKey: string;
    category: string;
    authority: string;
    city?: string;
    title: string;
    rootCause: string;
    recommendation: string;
  }) {
    await ensureDatabase();
    const ids = [...new Set([params.callId, ...params.matchingIds])];
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE calls SET duplicate_group = $1, updated_at = NOW() WHERE id = ANY($2::int[])`,
        [params.groupKey, ids]
      );
      const countResult = await client.query(
        `SELECT COUNT(*)::int AS count, MIN(created_at) AS first_seen, MAX(created_at) AS last_seen
         FROM calls WHERE duplicate_group = $1`,
        [params.groupKey]
      );
      const aggregate = countResult.rows[0];
      await client.query(
        `INSERT INTO problem_insights (
          group_key, category, authority, city, occurrence_count, title,
          root_cause, recommendation, first_seen, last_seen
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (group_key) DO UPDATE SET
          occurrence_count = EXCLUDED.occurrence_count,
          title = EXCLUDED.title,
          root_cause = EXCLUDED.root_cause,
          recommendation = EXCLUDED.recommendation,
          first_seen = EXCLUDED.first_seen,
          last_seen = EXCLUDED.last_seen,
          updated_at = NOW()`,
        [params.groupKey, params.category, params.authority, params.city || null,
          aggregate.count, params.title, params.rootCause, params.recommendation,
          aggregate.first_seen, aggregate.last_seen]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async getProblemInsights() {
    await ensureDatabase();
    const result = await getPool().query(
      `SELECT * FROM problem_insights WHERE occurrence_count > 1 ORDER BY occurrence_count DESC, last_seen DESC`
    );
    return result.rows;
  },

  async deleteCall(id: number) {
    await ensureDatabase();

    await getPool().query('DELETE FROM calls WHERE id = $1', [id]);
  },

  async getTasks(filters?: { authority?: string; status?: string }) {
    await ensureDatabase();

    const activeFilters: Array<{ sql: string; value: unknown }> = [];
    if (filters?.authority) activeFilters.push({ sql: 'authority = ?', value: filters.authority });
    if (filters?.status) activeFilters.push({ sql: 'status = ?', value: filters.status });

    const { where, values } = buildWhereClause(activeFilters);
    const result = await getPool().query(`SELECT * FROM tasks ${where} ORDER BY created_at DESC`, values);
    return result.rows;
  },

  async getTask(id: number) {
    await ensureDatabase();

    const result = await getPool().query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (!result.rows[0]) throw new Error('Task not found');
    return result.rows[0] as TaskRecord;
  },

  async createTask(taskData: {
    call_id: number;
    authority: string;
    title: string;
    description: string;
    priority: string;
  }) {
    await ensureDatabase();

    const result = await getPool().query(
      `INSERT INTO tasks (call_id, authority, title, description, priority)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *`,
      [taskData.call_id, taskData.authority, taskData.title, taskData.description, taskData.priority]
    );

    return result.rows[0] as TaskRecord;
  },

  async updateTask(id: number, updates: Record<string, any>) {
    await ensureDatabase();

    const allowedColumns = ['authority', 'title', 'description', 'status', 'priority', 'assigned_to', 'due_date', 'completed_at'];
    const entries = Object.entries(updates).filter(([key]) => allowedColumns.includes(key));

    if (entries.length === 0) {
      return this.getTask(id);
    }

    const values = entries.map(([, value]) => value);
    const setClause = entries.map(([key], index) => `${key} = $${index + 1}`).join(', ');
    const result = await getPool().query(
      `UPDATE tasks SET ${setClause}, updated_at = NOW() WHERE id = $${values.length + 1} RETURNING *`,
      [...values, id]
    );

    if (!result.rows[0]) throw new Error('Task not found');
    return result.rows[0] as TaskRecord;
  },

  async deleteTask(id: number) {
    await ensureDatabase();

    await getPool().query('DELETE FROM tasks WHERE id = $1', [id]);
  },
};

export default getPool;
