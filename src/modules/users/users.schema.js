import { DEFAULT_ROLE, USER_ROLES } from './users.roles.js';

/**
 * User management request validation schemas.
 */

/**
 * User creation request and response schemas.
 */
export const createUserSchema = {
  tags: ['Users'],
  summary: 'Create a user.',
  description:
    'Creates a project account that can sign in. Requires an admin or the technical account. Only the technical account can create administrators.',

  security: [{ bearerAuth: [] }],

  body: {
    type: 'object',
    additionalProperties: false,
    required: ['username', 'name', 'email', 'password'],
    properties: {
      username: {
        type: 'string',
        description: 'Stored in lowercase.',
        pattern: '^[A-Za-z0-9._-]+$',
        minLength: 3,
        maxLength: 100,
      },
      name: {
        type: 'string',
        minLength: 2,
        maxLength: 100,
      },
      email: {
        type: 'string',
        format: 'email',
        maxLength: 254,
      },
      password: {
        type: 'string',
        minLength: 12,
        maxLength: 128,
      },
      role: {
        type: 'string',
        enum: USER_ROLES,
        default: DEFAULT_ROLE,
      },
    },
  },

  response: {
    201: {
      description: 'User created successfully.',
      type: 'object',
      properties: {
        message: {
          type: 'string',
          example: 'User created successfully.',
        },
        data: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            username: { type: 'string', example: 'john.doe' },
            name: { type: 'string', example: 'John Doe' },
            email: { type: 'string', format: 'email', example: 'john@example.com' },
            role: { type: 'string', enum: USER_ROLES, example: DEFAULT_ROLE },
            created_at: { type: 'string', format: 'date-time' },
          },
          required: ['id', 'username', 'name', 'email', 'role', 'created_at'],
        },
      },
      required: ['message', 'data'],
    },

    400: {
      description: 'Invalid request body.',
      type: 'object',
      properties: {
        statusCode: { type: 'integer', example: 400 },
        error: { type: 'string', example: 'Bad Request' },
        message: { type: 'string' },
      },
      required: ['statusCode', 'error', 'message'],
    },

    401: {
      description: 'Missing or invalid authentication token.',
      type: 'object',
      properties: {
        statusCode: { type: 'integer', example: 401 },
        error: { type: 'string', example: 'Unauthorized' },
        message: { type: 'string' },
      },
      required: ['statusCode', 'error', 'message'],
    },

    403: {
      description: 'The account is not allowed to create this user.',
      type: 'object',
      properties: {
        statusCode: { type: 'integer', example: 403 },
        error: { type: 'string', example: 'Forbidden' },
        message: { type: 'string' },
      },
      required: ['statusCode', 'error', 'message'],
    },

    409: {
      description: 'The username or email already exists.',
      type: 'object',
      properties: {
        statusCode: { type: 'integer', example: 409 },
        error: { type: 'string', example: 'Conflict' },
        message: {
          type: 'string',
          example: 'A user with this email already exists.',
        },
      },
      required: ['statusCode', 'error', 'message'],
    },
  },
};
