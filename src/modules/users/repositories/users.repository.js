import { pool } from '../../../config/database.js';

// PostgreSQL error code for unique constraint violations.
const UNIQUE_VIOLATION = '23505';

// Unique index created by database/migrations/002_create_users.sql.
const UNIQUE_EMAIL_INDEX = 'uq_users_email_lower';

/**
 * Creates a user record in PostgreSQL.
 *
 * Uses parameterized SQL queries to prevent SQL injection.
 *
 * @param {{ name: string, email: string }} userData
 * @returns {Promise<{ id: number, name: string, email: string, created_at: Date }>}
 */
export const usersRepository = {
  async createUserRecord(userData) {
    try {
      const result = await pool.query(
        `
          INSERT INTO users (name, email)
          VALUES ($1, $2)
          RETURNING id, name, email, created_at;
        `,
        [userData.name, userData.email],
      );

      return result.rows[0];
    } catch (error) {
      if (error.code === UNIQUE_VIOLATION && error.constraint === UNIQUE_EMAIL_INDEX) {
        const duplicateError = new Error('A user with this email already exists.');
        duplicateError.code = 'DUPLICATE_USER_EMAIL';

        throw duplicateError;
      }

      throw error;
    }
  },
};
