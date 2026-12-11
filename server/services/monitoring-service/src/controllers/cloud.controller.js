import { env } from '../config/env.js';
import { MICROSERVICES } from '../config/catalog.js';
import { callService } from '../utils/serviceClient.js';
import { getHostMetrics } from '../services/metrics.service.js';
import { getHealth } from '../services/health.service.js';
import { soft } from './overview.controller.js';

/** GET /api/cloud   (VM, databases per service, object storage, microservices) */
export async function getCloud(req, res) {
  const { host } = getHostMetrics();
  const { health } = getHealth();
  const facts = await soft(callService('restaurant', '/internal/storage-stats'), null);
  const db = facts?.database;
  res.json({
    provider: env.cloud.provider,
    vm: {
      name: env.cloud.vmName,
      details: env.cloud.vmDetails,
      hostname: host.hostname,
      platform: host.platform,
      cpus: host.cpus,
      inContainer: host.inContainer,
      uptimeSeconds: host.uptimeSeconds,
    },
    database: {
      service: 'MongoDB Atlas',
      host: db?.host || 'unavailable',
      name: db?.name || `${env.dbPrefix}_restaurants`,
      state: db?.state || 'disconnected',
      perService: MICROSERVICES.filter((m) => m.db).map((m) => ({
        service: m.name,
        database: `${env.dbPrefix}_${m.db}`,
        collections: m.collections,
      })),
    },
    storage: facts?.storage || { service: 'Cloudinary', cloudName: '—', folder: '—', objects: 0, bytes: 0 },
    microservices: MICROSERVICES.map((m) => ({ ...m, health: health?.services?.[m.key] || null })),
    health,
    pollSeconds: env.pollSeconds,
  });
}
