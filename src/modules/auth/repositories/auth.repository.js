import { pool } from '../../../config/database.js';

export const authRepository = {
  /**
   * Finds an individual user account by its normalized username.
   *
   * Aliases are quoted because PostgreSQL folds unquoted identifiers to lowercase.
   *
   * @param {string} username Lowercase username.
   * @param {Pick<import('pg').Pool, 'query'>} [database=pool] Database connection pool.
   * @returns {Promise<{
   *   id: number,
   *   username: string,
   *   displayName: string,
   *   passwordHash: string,
   *   role: string,
   *   isActive: boolean
   * } | undefined>}
   */
  async findUserByUsername(username, database = pool) {
    const result = await database.query(
      `
        SELECT
          id,
          username,
          display_name AS "displayName",
          password_hash AS "passwordHash",
          role,
          is_active AS "isActive"
        FROM auth_users
        WHERE username = $1;
      `,
      [username],
    );

    return result.rows[0];
  },
};
