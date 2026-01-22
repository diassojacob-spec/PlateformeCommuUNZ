/**
 * ============================================
 * CONFIGURATION ASTERISK/FREEPBX
 * Pour les appels VoIP
 * ============================================
 */

const AsteriskManager = require('asterisk-manager');
const logger = require('../utils/logger');

let amiClient = null;

/**
 * Créer la connexion Asterisk Manager Interface (AMI)
 */
function createAsteriskClient() {
  const client = new AsteriskManager(
    process.env.ASTERISK_PORT || 5038,
    process.env.ASTERISK_HOST || 'localhost',
    process.env.ASTERISK_USER || 'admin',
    process.env.ASTERISK_PASSWORD || 'amp111',
    true // keepalive
  );

  // Événements AMI
  client.on('connect', () => {
    logger.info('✅ Connecté à Asterisk AMI');
  });

  client.on('error', (err) => {
    logger.error('❌ Erreur Asterisk AMI:', err.message);
  });

  client.on('close', () => {
    logger.warn('🔌 Connexion Asterisk AMI fermée');
  });

  // Événements des appels
  client.on('managerevent', (event) => {
    handleAsteriskEvent(event);
  });

  return client;
}

/**
 * Gérer les événements Asterisk
 */
function handleAsteriskEvent(event) {
  switch (event.event) {
    case 'Newchannel':
      logger.debug('📞 Nouveau canal Asterisk:', event.channel);
      break;
      
    case 'Hangup':
      logger.debug('📴 Appel terminé:', event.channel);
      break;
      
    case 'DialBegin':
      logger.debug('📲 Début d\'appel:', event.destchannel);
      break;
      
    case 'DialEnd':
      logger.debug('✅ Appel établi:', event.destchannel);
      break;
      
    default:
      // Ignorer les autres événements
      break;
  }
}

/**
 * Connexion à Asterisk
 */
async function connectAsterisk() {
  return new Promise((resolve, reject) => {
    try {
      amiClient = createAsteriskClient();
      
      amiClient.on('connect', () => {
        logger.info('✅ Asterisk AMI opérationnel');
        resolve(amiClient);
      });
      
      amiClient.on('error', (err) => {
        logger.error('❌ Impossible de se connecter à Asterisk:', err.message);
        reject(err);
      });
      
      // Timeout de connexion
      setTimeout(() => {
        reject(new Error('Timeout connexion Asterisk'));
      }, 5000);
      
    } catch (error) {
      logger.error('❌ Erreur connexion Asterisk:', error);
      reject(error);
    }
  });
}

/**
 * Initier un appel
 */
async function originateCall(fromExtension, toExtension, callerId) {
  try {
    const action = {
      action: 'Originate',
      channel: `PJSIP/${fromExtension}`,
      exten: toExtension,
      context: 'from-internal',
      priority: 1,
      callerid: callerId || `UNZ Call <${fromExtension}>`,
      timeout: 30000
    };
    
    return new Promise((resolve, reject) => {
      amiClient.action(action, (err, res) => {
        if (err) {
          logger.error('❌ Erreur originate call:', err);
          reject(err);
        } else {
          logger.info(`📞 Appel initié: ${fromExtension} → ${toExtension}`);
          resolve(res);
        }
      });
    });
  } catch (error) {
    logger.error('❌ Erreur originateCall:', error);
    throw error;
  }
}

/**
 * Raccrocher un appel
 */
async function hangupCall(channel) {
  try {
    const action = {
      action: 'Hangup',
      channel: channel
    };
    
    return new Promise((resolve, reject) => {
      amiClient.action(action, (err, res) => {
        if (err) {
          logger.error('❌ Erreur hangup:', err);
          reject(err);
        } else {
          logger.info(`📴 Appel raccroché: ${channel}`);
          resolve(res);
        }
      });
    });
  } catch (error) {
    logger.error('❌ Erreur hangupCall:', error);
    throw error;
  }
}

/**
 * Obtenir les canaux actifs
 */
async function getActiveChannels() {
  try {
    const action = { action: 'CoreShowChannels' };
    
    return new Promise((resolve, reject) => {
      amiClient.action(action, (err, res) => {
        if (err) {
          reject(err);
        } else {
          resolve(res);
        }
      });
    });
  } catch (error) {
    logger.error('❌ Erreur getActiveChannels:', error);
    throw error;
  }
}

/**
 * Vérifier si Asterisk est disponible
 */
async function isAsteriskAvailable() {
  try {
    if (!amiClient) return false;
    const action = { action: 'Ping' };
    
    return new Promise((resolve) => {
      amiClient.action(action, (err) => {
        resolve(!err);
      });
    });
  } catch (error) {
    return false;
  }
}

/**
 * Fermer la connexion Asterisk
 */
async function closeAsterisk() {
  try {
    if (amiClient) {
      amiClient.disconnect();
      amiClient = null;
      logger.info('👋 Connexion Asterisk AMI fermée');
    }
  } catch (error) {
    logger.error('❌ Erreur fermeture Asterisk:', error);
  }
}

module.exports = {
  connectAsterisk,
  originateCall,
  hangupCall,
  getActiveChannels,
  isAsteriskAvailable,
  closeAsterisk
};