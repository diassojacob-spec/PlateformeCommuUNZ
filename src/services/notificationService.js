/**
 * ============================================
 * SERVICE: NOTIFICATIONS
 * ============================================
 */

const Notification = require('../models/Notification');
const { emitNotification } = require('../socket');
const logger = require('../utils/logger');

/**
 * Créer et envoyer une notification de mention
 */
async function sendMentionNotification(mentionedUserId, senderId, channelId, messageId, messageContent) {
  try {
    const notification = await Notification.createMention(
      mentionedUserId,
      senderId,
      channelId,
      messageId,
      messageContent
    );
    
    // Envoyer en temps réel via Socket.io
    emitNotification(mentionedUserId, notification);
    
    logger.info(`📬 Notification mention envoyée à user ${mentionedUserId}`);
    return notification;
    
  } catch (error) {
    logger.error('Erreur sendMentionNotification:', error);
    throw error;
  }
}

/**
 * Créer et envoyer une notification de message
 */
async function sendMessageNotification(recipientId, senderId, channelId, messageId) {
  try {
    const notification = await Notification.createMessage(
      recipientId,
      senderId,
      channelId,
      messageId
    );
    
    // Envoyer en temps réel via Socket.io
    emitNotification(recipientId, notification);
    
    logger.debug(`📬 Notification message envoyée à user ${recipientId}`);
    return notification;
    
  } catch (error) {
    logger.error('Erreur sendMessageNotification:', error);
    throw error;
  }
}

/**
 * Créer et envoyer une notification d'invitation
 */
async function sendChannelInviteNotification(invitedUserId, inviterId, channelId) {
  try {
    const notification = await Notification.createChannelInvite(
      invitedUserId,
      inviterId,
      channelId
    );
    
    // Envoyer en temps réel via Socket.io
    emitNotification(invitedUserId, notification);
    
    logger.info(`📬 Notification invitation envoyée à user ${invitedUserId}`);
    return notification;
    
  } catch (error) {
    logger.error('Erreur sendChannelInviteNotification:', error);
    throw error;
  }
}

/**
 * Créer et envoyer une notification système
 */
async function sendSystemNotification(userId, title, content, link = null) {
  try {
    const notification = await Notification.createSystem(
      userId,
      title,
      content,
      link
    );
    
    // Envoyer en temps réel via Socket.io
    emitNotification(userId, notification);
    
    logger.info(`📬 Notification système envoyée à user ${userId}`);
    return notification;
    
  } catch (error) {
    logger.error('Erreur sendSystemNotification:', error);
    throw error;
  }
}

/**
 * Envoyer une notification broadcast à tous les utilisateurs
 */
async function sendBroadcastNotification(title, content, link = null) {
  try {
    const User = require('../models/User');
    const users = await User.findAll(); // TODO: Implémenter findAll()
    
    const notifications = [];
    
    for (const user of users) {
      const notification = await Notification.createSystem(
        user.id,
        title,
        content,
        link
      );
      
      // Envoyer en temps réel
      emitNotification(user.id, notification);
      notifications.push(notification);
    }
    
    logger.info(`📢 ${notifications.length} notifications broadcast envoyées`);
    return notifications;
    
  } catch (error) {
    logger.error('Erreur sendBroadcastNotification:', error);
    throw error;
  }
}

/**
 * Nettoyer les notifications expirées (à exécuter périodiquement)
 */
async function cleanupExpiredNotifications() {
  try {
    const count = await Notification.cleanExpired();
    
    if (count > 0) {
      logger.info(`🧹 ${count} notifications expirées nettoyées`);
    }
    
    return count;
    
  } catch (error) {
    logger.error('Erreur cleanupExpiredNotifications:', error);
    throw error;
  }
}

/**
 * Planifier le nettoyage automatique (toutes les 24h)
 */
function scheduleCleanup() {
  const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 heures
  
  setInterval(async () => {
    await cleanupExpiredNotifications();
  }, CLEANUP_INTERVAL);
  
  logger.info('✅ Nettoyage automatique des notifications planifié (toutes les 24h)');
}

module.exports = {
  sendMentionNotification,
  sendMessageNotification,
  sendChannelInviteNotification,
  sendSystemNotification,
  sendBroadcastNotification,
  cleanupExpiredNotifications,
  scheduleCleanup
};