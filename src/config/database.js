/**
 * ============================================
 * CONFIGURATION POSTGRESQL
 * ============================================
 */

const { Pool } = require('pg');
const logger = require('../utils/logger');

// Configuration de la pool de connexions
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'unz_communication',
  max: parseInt(process.env.DB_POOL_MAX) || 10,
  min: parseInt(process.env.DB_POOL_MIN) || 2,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Gestion des événements
pool.on('connect', () => {
  logger.debug('🔗 Nouvelle connexion PostgreSQL établie');
});

pool.on('error', (err) => {
  logger.error('❌ Erreur PostgreSQL inattendue:', err);
  process.exit(-1);
});

/**
 * Fonction de connexion et vérification
 */
async function connectDatabase() {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    client.release();
    
    logger.info(`✅ Connecté à PostgreSQL: ${process.env.DB_NAME}`);
    logger.debug(`⏰ Heure serveur DB: ${result.rows[0].now}`);
    
    return true;
  } catch (error) {
    logger.error('❌ Erreur de connexion PostgreSQL:', error.message);
    throw error;
  }
}

/**
 * Exécuter une requête SQL
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    
    logger.debug('Requête exécutée', {
      text: text.substring(0, 100),
      duration: `${duration}ms`,
      rows: result.rowCount
    });
    
    return result;
  } catch (error) {
    logger.error('❌ Erreur requête SQL:', error);
    throw error;
  }
}

/**
 * Obtenir un client pour les transactions
 */
async function getClient() {
  const client = await pool.connect();
  const query = client.query;
  const release = client.release;

  // Timeout de transaction
  const timeout = setTimeout(() => {
    logger.error('⏱️  Timeout de transaction');
    client.release();
  }, 5000);

  // Override de la méthode release
  client.release = () => {
    clearTimeout(timeout);
    client.query = query;
    client.release = release;
    return release.apply(client);
  };

  return client;
}

/**
 * Fermer toutes les connexions
 */
async function closeDatabase() {
  try {
    await pool.end();
    logger.info('👋 Connexions PostgreSQL fermées');
  } catch (error) {
    logger.error('❌ Erreur fermeture PostgreSQL:', error);
  }
}

module.exports = {
  pool,
  query,
  getClient,
  connectDatabase,
  closeDatabase
};