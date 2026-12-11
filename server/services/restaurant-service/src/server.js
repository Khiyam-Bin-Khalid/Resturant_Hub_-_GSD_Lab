       /**
        * restaurant-service: restaurants, subscriptions and menu versions.
* Owns database <prefix>_restaurants (restaurants, menus, counters) and the Cloudinary menu images.
        */
       import { env } from './config/env.js';
       import app from './app.js';
       import { connectDB, disconnectDB } from './config/db.js';

       async function start() {
         await connectDB();
         const server = app.listen(env.port, () => console.log(`[${env.serviceName}] listening on :${env.port}`));

         const shutdown = (signal) => {
           console.log(`[${env.serviceName}] ${signal} received, shutting down`);
           server.close(() => Promise.resolve(disconnectDB()).finally(() => process.exit(0)));
           setTimeout(() => process.exit(1), 10_000).unref();
         };
         process.on('SIGTERM', shutdown);
         process.on('SIGINT', shutdown);
       }

       start().catch((err) => {
         console.error(`[${env.serviceName}] Failed to start:`, err);
         process.exit(1);
       });
