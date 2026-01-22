/**
 * ============================================
 * CONFIGURATION REDIS
 * Pour cache et sessions temps réel
 * ============================================
 */

const Redis = require('ioredis');
const logger = require('../utils/logger');

let redisClient = null;

/**
 * Créer et configurer le client Redis
 */
function createRedisClient() {
  const client = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    retryStrategy: (times) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    maxRetriesPerRequest: 3,
  });

  // Événements Redis
  client.on('connect', () => {
    logger.info('✅ Connecté à Redis');
  });

  client.on('ready', () => {
    logger.info('🚀 Redis prêt');
  });

  client.on('error', (err) => {
    logger.error('❌ Erreur Redis:', err.message);
  });

  client.on('close', () => {
    logger.warn('🔌 Connexion Redis fermée');
  });

  client.on('reconnecting', () => {
    logger.info('🔄 Reconnexion à Redis...');
  });

  return client;
}

/**
 * Connexion à Redis
 */
async function connectRedis() {
  try {
    if (!redisClient) {
      redisClient = createRedisClient();
      await redisClient.ping();
      logger.info('✅ Redis opérationnel');
    }
    return redisClient;
  } catch (error) {
    logger.error('❌ Impossible de se connecter à Redis:', error.message);
    throw error;
  }
}

/**
 * Obtenir le client Redis
 */
function getRedisClient() {
  if (!redisClient) {
    throw new Error('Redis client not initialized. Call connectRedis() first.');
  }
  return redisClient;
}

/**
 * Stocker une valeur avec expiration
 */
async function setCache(key, value, expirationSeconds = 3600) {
  try {
    const client = getRedisClient();
    const serialized = JSON.stringify(value);
    await client.setex(key, expirationSeconds, serialized);
    logger.debug(`📝 Cache enregistré: ${key}`);
  } catch (error) {
    logger.error('❌ Erreur setCache:', error);
  }
}

/**
 * Récupérer une valeur du cache
 */
async function getCache(key) {
  try {
    const client = getRedisClient();
    const data = await client.get(key);
    
    if (!data) {
      logger.debug(`📭 Cache manquant: ${key}`);
      return null;
    }
    
    logger.debug(`📬 Cache trouvé: ${key}`);
    return JSON.parse(data);
  } catch (error) {
    logger.error('❌ Erreur getCache:', error);
    return null;
  }
}

/**
 * Supprimer une clé du cache
 */
async function deleteCache(key) {
  try {
    const client = getRedisClient();
    await client.del(key);
    logger.debug(`🗑️  Cache supprimé: ${key}`);
  } catch (error) {
    logger.error('❌ Erreur deleteCache:', error);
  }
}

/**
 * Supprimer toutes les clés correspondant à un pattern
 */
async function deleteCachePattern(pattern) {
  try {
    const client = getRedisClient();
    const keys = await client.keys(pattern);
    
    if (keys.length > 0) {
      await client.del(...keys);
      logger.debug(`🗑️  ${keys.length} clés supprimées (pattern: ${pattern})`);
    }
  } catch (error) {
    logger.error('❌ Erreur deleteCachePattern:', error);
  }
}

/**
 * Vérifier si Redis est disponible
 */
async function isRedisAvailable() {
  try {
    if (!redisClient) return false;
    await redisClient.ping();
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Fermer la connexion Redis
 */
async function closeRedis() {
  try {
    if (redisClient) {
      await redisClient.quit();
      redisClient = null;
      logger.info('👋 Connexion Redis fermée');
    }
  } catch (error) {
    logger.error('❌ Erreur fermeture Redis:', error);
  }
}

module.exports = {
  connectRedis,
  getRedisClient,
  setCache,
  getCache,
  deleteCache,
  deleteCachePattern,
  isRedisAvailable,
  closeRedis
};