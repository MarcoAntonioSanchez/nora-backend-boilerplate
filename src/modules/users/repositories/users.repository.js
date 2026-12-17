import { pool } from '../../../config/database.js';

// PostgreSQL error code for unique constraint violations.
const UNIQUE_VIOLATION = '23505';

// Unique constraints created by database/migrations/001_create_users.sql.
const DUPLICATE_ERRORS = {
  uq_users_username: {
    code: 'DUPLICATE_USERNAME',
    message: 'A user with this username already exists.',
  },
  uq_users_email_lower: {
    code: 'DUPLICATE_USER_EMAIL',
    message: 'A user with this email already exists.',
  },
};

/**
 * Creates a user record in PostgreSQL.
 *
 * Uses parameterized SQL queries to prevent SQL injection.
 *
 * @param {{
 *   username: string,
 *   name: string,
 *   email: string,
 *   passwordHash: string,
 *   role: string
 * }} userData
 * @returns {Promise<{
 *   id: number,
 *   username: string,
 *   name: string,
 *   email: string,
 *   role: string,
 *   created_at: Date
 * }>}
 */
export const usersRepository = {
  async createUserRecord(userData) {
    try {
      const result = await pool.query(
        `
          INSERT INTO users (username, name, email, password_hash, role)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id, username, name, email, role, created_at;
        `,
        [userData.username, userData.name, userData.email, userData.passwordHash, userData.role],
      );

      return result.rows[0];
    } catch (error) {
      const duplicate = error.code === UNIQUE_VIOLATION && DUPLICATE_ERRORS[error.constraint];

      if (duplicate) {
        const duplicateError = new Error(duplicate.message);
        duplicateError.code = duplicate.code;

        throw duplicateError;
      }

      // PostgreSQL may include the whole row, with its password hash, in the error detail.
      // Remove it so that it never reaches the logs.
      delete error.detail;

      throw error;
    }
  },
};
