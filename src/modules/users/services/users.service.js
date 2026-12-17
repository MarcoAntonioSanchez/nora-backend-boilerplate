import argon2 from 'argon2';

import { env } from '../../../config/env.js';
import { usersRepository } from '../repositories/users.repository.js';
import { ADMIN_ROLE, DEFAULT_ROLE } from '../users.roles.js';

/**
 * Creates an error with an HTTP status code.
 *
 * @param {number} statusCode
 * @param {string} message
 * @returns {Error}
 */
function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;

  return error;
}

/**
 * Processes user creation requests.
 *
 * Only the technical account can create administrators. The password is stored
 * exclusively as an Argon2id hash.
 *
 * @param {{
 *   username: string,
 *   name: string,
 *   email: string,
 *   password: string,
 *   role?: string
 * }} userData
 * @param {{ accountType: string }} actor Authenticated account that creates the user.
 * @returns {Promise<{ message: string, data: object }>}
 */
export async function createUser(userData, actor) {
  const role = userData.role ?? DEFAULT_ROLE;
  const username = userData.username.toLowerCase();

  if (role === ADMIN_ROLE && actor.accountType !== 'technical') {
    throw createHttpError(403, 'Only the technical account can create administrators.');
  }

  // The technical account takes precedence at login: a user sharing its name could never sign in.
  if (username === env.auth.username.toLowerCase()) {
    throw createHttpError(409, 'A user with this username already exists.');
  }

  const passwordHash = await argon2.hash(userData.password);

  try {
    const user = await usersRepository.createUserRecord({
      username,
      name: userData.name,
      email: userData.email,
      passwordHash,
      role,
    });

    return {
      message: 'User created successfully.',
      data: user,
    };
  } catch (error) {
    if (['DUPLICATE_USERNAME', 'DUPLICATE_USER_EMAIL'].includes(error.code)) {
      throw createHttpError(409, error.message);
    }

    throw error;
  }
}
