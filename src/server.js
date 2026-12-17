import { buildApp } from './app.js';
import { env } from './config/env.js';

/**
 * Starts the NORA HTTP server.
 */
async function startServer() {
  const app = buildApp();

  // Finish active requests and close the database pool when the platform stops NORA.
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, async () => {
      app.log.info({ signal }, 'Stopping NORA server');

      try {
        await app.close();
      } catch (error) {
        app.log.error(error, 'Failed to stop NORA server cleanly');
        process.exitCode = 1;
      }
    });
  }

  try {
    await app.listen({
      host: env.host,
      port: env.port,
    });
  } catch (error) {
    app.log.error(error, 'Failed to start NORA server');
    await app.close();
    process.exitCode = 1;
  }
}

startServer();
