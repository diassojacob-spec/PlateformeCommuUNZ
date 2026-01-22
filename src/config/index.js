/**
 * ============================================
 * EXPORT DE TOUTES LES CONFIGURATIONS
 * ============================================
 */

module.exports = {
  // Database
  ...require('./database'),
  
  // Redis
  ...require('./redis'),
  
  // Elasticsearch
  ...require('./elasticsearch'),
  
  // Asterisk
  ...require('./asterisk'),
};