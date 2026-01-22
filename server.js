/**
 * ============================================
 * UNZ COMMUNICATION PLATFORM - SERVER
 * Point d'entrée principal du backend
 * ============================================
 */

require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const { initializeSocket } = require('./src/socket');
const logger = require('./src/utils/logger');
const { connectDatabase } = require('./src/config/database');
const { connectRedis } = require('./src/config/redis');
const { connectElasticsearch } = require('./src/config/elasticsearch');

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Créer le serveur HTTP
const server = http.createServer(app);

// Initialiser Socket.io
initializeSocket(server);

// Fonction de démarrage
async function startServer() {
  try {
    // 1. Connexion à PostgreSQL
    logger.info('🔄 Connexion à PostgreSQL...');
    await connectDatabase();
    logger.info('✅ Connecté à PostgreSQL');

    // 2. Connexion à Redis (optionnel, gérer l'erreur)
    try {
      logger.info('🔄 Connexion à Redis...');
      await connectRedis();
      logger.info('✅ Connecté à Redis');
    } catch (error) {
      logger.warn('⚠️  Redis non disponible, fonctionnement en mode dégradé');
    }

    // 3. Connexion à Elasticsearch (optionnel)
    try {
      logger.info('🔄 Connexion à Elasticsearch...');
      await connectElasticsearch();
      logger.info('✅ Connecté à Elasticsearch');
    } catch (error) {
      logger.warn('⚠️  Elasticsearch non disponible, recherche basique activée');
    }

    // 4. Démarrer le serveur
    server.listen(PORT, () => {
      logger.info('');
      logger.info('========================================');
      logger.info('🚀 Serveur UNZ Communication démarré');
      logger.info('========================================');
      logger.info(`📡 Port: ${PORT}`);
      logger.info(`🔗 URL: http://localhost:${PORT}`);
      logger.info(`🌍 Environnement: ${NODE_ENV}`);
      logger.info(`⏰ Démarré à: ${new Date().toLocaleString('fr-FR')}`);
      logger.info('========================================');
      logger.info('');
    });
  } catch (error) {
    logger.error('❌ Erreur au démarrage du serveur:', error);
    process.exit(1);
  }
}

// Gestion propre de l'arrêt
process.on('SIGTERM', () => {
  logger.info('👋 SIGTERM reçu, arrêt du serveur...');
  server.close(() => {
    logger.info('✅ Serveur arrêté proprement');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('👋 SIGINT reçu, arrêt du serveur...');
  server.close(() => {
    logger.info('✅ Serveur arrêté proprement');
    process.exit(0);
  });
});

// Gestion des erreurs non capturées
process.on('uncaughtException', (error) => {
  logger.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Démarrer le serveur
startServer();