/**
 * ============================================
 * CONFIGURATION ELASTICSEARCH
 * Pour recherche avancée dans les messages
 * ============================================
 */

const { Client } = require('@elastic/elasticsearch');
const logger = require('../utils/logger');

let esClient = null;

/**
 * Créer le client Elasticsearch
 */
function createElasticsearchClient() {
  const client = new Client({
    node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
    auth: {
      username: process.env.ELASTICSEARCH_USERNAME || 'elastic',
      password: process.env.ELASTICSEARCH_PASSWORD || 'changeme'
    },
    maxRetries: 3,
    requestTimeout: 10000,
  });

  return client;
}

/**
 * Connexion à Elasticsearch
 */
async function connectElasticsearch() {
  try {
    esClient = createElasticsearchClient();
    
    // Vérifier la connexion
    const health = await esClient.cluster.health();
    logger.info('✅ Connecté à Elasticsearch');
    logger.debug(`🟢 Cluster status: ${health.status}`);
    
    // Créer l'index messages s'il n'existe pas
    await createMessagesIndex();
    
    return esClient;
  } catch (error) {
    logger.error('❌ Impossible de se connecter à Elasticsearch:', error.message);
    throw error;
  }
}

/**
 * Créer l'index pour les messages
 */
async function createMessagesIndex() {
  const indexName = `${process.env.ELASTICSEARCH_INDEX_PREFIX || 'unz_'}messages`;
  
  try {
    const exists = await esClient.indices.exists({ index: indexName });
    
    if (!exists) {
      await esClient.indices.create({
        index: indexName,
        body: {
          mappings: {
            properties: {
              message_id: { type: 'integer' },
              channel_id: { type: 'integer' },
              sender_id: { type: 'integer' },
              sender_name: { type: 'text' },
              content: { 
                type: 'text',
                analyzer: 'french'
              },
              message_type: { type: 'keyword' },
              created_at: { type: 'date' },
              mentions: { type: 'integer' }
            }
          }
        }
      });
      
      logger.info(`✅ Index Elasticsearch créé: ${indexName}`);
    }
  } catch (error) {
    logger.error('❌ Erreur création index Elasticsearch:', error);
  }
}

/**
 * Indexer un message
 */
async function indexMessage(message) {
  const indexName = `${process.env.ELASTICSEARCH_INDEX_PREFIX || 'unz_'}messages`;
  
  try {
    await esClient.index({
      index: indexName,
      id: message.id.toString(),
      body: {
        message_id: message.id,
        channel_id: message.channel_id,
        sender_id: message.sender_id,
        sender_name: message.sender_name,
        content: message.content,
        message_type: message.message_type,
        created_at: message.created_at,
        mentions: message.mentions || []
      }
    });
    
    logger.debug(`📝 Message ${message.id} indexé dans Elasticsearch`);
  } catch (error) {
    logger.error('❌ Erreur indexation message:', error);
  }
}

/**
 * Rechercher dans les messages
 */
async function searchMessages(query, channelId = null, limit = 20) {
  const indexName = `${process.env.ELASTICSEARCH_INDEX_PREFIX || 'unz_'}messages`;
  
  try {
    const searchBody = {
      query: {
        bool: {
          must: [
            {
              multi_match: {
                query: query,
                fields: ['content^2', 'sender_name'],
                fuzziness: 'AUTO'
              }
            }
          ]
        }
      },
      size: limit,
      sort: [{ created_at: 'desc' }]
    };
    
    // Filtrer par canal si spécifié
    if (channelId) {
      searchBody.query.bool.filter = [
        { term: { channel_id: channelId } }
      ];
    }
    
    const result = await esClient.search({
      index: indexName,
      body: searchBody
    });
    
    return result.hits.hits.map(hit => hit._source);
  } catch (error) {
    logger.error('❌ Erreur recherche Elasticsearch:', error);
    return [];
  }
}

/**
 * Supprimer un message de l'index
 */
async function deleteMessageFromIndex(messageId) {
  const indexName = `${process.env.ELASTICSEARCH_INDEX_PREFIX || 'unz_'}messages`;
  
  try {
    await esClient.delete({
      index: indexName,
      id: messageId.toString()
    });
    
    logger.debug(`🗑️  Message ${messageId} supprimé de l'index`);
  } catch (error) {
    logger.error('❌ Erreur suppression message Elasticsearch:', error);
  }
}

/**
 * Vérifier si Elasticsearch est disponible
 */
async function isElasticsearchAvailable() {
  try {
    if (!esClient) return false;
    await esClient.ping();
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Fermer la connexion Elasticsearch
 */
async function closeElasticsearch() {
  try {
    if (esClient) {
      await esClient.close();
      esClient = null;
      logger.info('👋 Connexion Elasticsearch fermée');
    }
  } catch (error) {
    logger.error('❌ Erreur fermeture Elasticsearch:', error);
  }
}

module.exports = {
  connectElasticsearch,
  indexMessage,
  searchMessages,
  deleteMessageFromIndex,
  isElasticsearchAvailable,
  closeElasticsearch
};