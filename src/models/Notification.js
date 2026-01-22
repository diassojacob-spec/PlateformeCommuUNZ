/**
 * ============================================
 * MODÈLE: NOTIFICATIONS
 * ============================================
 */

const { query } = require('../config/database');
const logger = require('../utils/logger');

class Notification {
  /**
   * Créer une notification
   */
  static async create(notificationData) {
    try {
      const result = await query(
        `INSERT INTO notifications (
          user_id, type, title, content, link,
          related_user_id, related_channel_id, related_message_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          notificationData.user_id,
          notificationData.type,
          notificationData.title,
          notificationData.content,
          notificationData.link || null,
          notificationData.related_user_id || null,
          notificationData.related_channel_id || null,
          notificationData.related_message_id || null
        ]
      );
      
      logger.info(`✅ Notification créée pour user ${notificationData.user_id}`);
      return result.rows[0];
      
    } catch (error) {
      logger.error('Erreur create notification:', error);
      throw error;
    }
  }

  /**
   * Créer une notification de mention
   */
  static async createMention(userId, senderId, channelId, messageId, content) {
    const senderResult = await query(
      'SELECT nom_complet FROM users WHERE id = $1',
      [senderId]
    );
    
    const channelResult = await query(
      'SELECT name FROM channels WHERE id = $1',
      [channelId]
    );
    
    const senderName = senderResult.rows[0]?.nom_complet || 'Quelqu\'un';
    const channelName = channelResult.rows[0]?.name || 'un canal';
    
    return this.create({
      user_id: userId,
      type: 'mention',
      title: 'Vous avez été mentionné',
      content: `${senderName} vous a mentionné dans #${channelName}`,
      link: `/chat/${channelId}`,
      related_user_id: senderId,
      related_channel_id: channelId,
      related_message_id: messageId
    });
  }

  /**
   * Créer une notification de message
   */
  static async createMessage(userId, senderId, channelId, messageId) {
    const senderResult = await query(
      'SELECT nom_complet FROM users WHERE id = $1',
      [senderId]
    );
    
    const channelResult = await query(
      'SELECT name FROM channels WHERE id = $1',
      [channelId]
    );
    
    const senderName = senderResult.rows[0]?.nom_complet || 'Quelqu\'un';
    const channelName = channelResult.rows[0]?.name || 'un canal';
    
    return this.create({
      user_id: userId,
      type: 'message',
      title: 'Nouveau message',
      content: `${senderName} a envoyé un message dans #${channelName}`,
      link: `/chat/${channelId}`,
      related_user_id: senderId,
      related_channel_id: channelId,
      related_message_id: messageId
    });
  }

  /**
   * Créer une notification d'invitation à un canal
   */
  static async createChannelInvite(userId, inviterId, channelId) {
    const inviterResult = await query(
      'SELECT nom_complet FROM users WHERE id = $1',
      [inviterId]
    );
    
    const channelResult = await query(
      'SELECT name FROM channels WHERE id = $1',
      [channelId]
    );
    
    const inviterName = inviterResult.rows[0]?.nom_complet || 'Quelqu\'un';
    const channelName = channelResult.rows[0]?.name || 'un canal';
    
    return this.create({
      user_id: userId,
      type: 'channel_invite',
      title: 'Invitation à rejoindre un canal',
      content: `${inviterName} vous a invité à rejoindre #${channelName}`,
      link: `/chat/${channelId}`,
      related_user_id: inviterId,
      related_channel_id: channelId
    });
  }

  /**
   * Créer une notification système
   */
  static async createSystem(userId, title, content, link = null) {
    return this.create({
      user_id: userId,
      type: 'system',
      title,
      content,
      link
    });
  }

  /**
   * Obtenir les notifications d'un utilisateur
   */
  static async findByUser(userId, unreadOnly = false, limit = 50) {
    try {
      let sql = `
        SELECT n.*,
          u.nom_complet as related_user_name,
          u.avatar_url as related_user_avatar,
          c.name as related_channel_name
        FROM notifications n
        LEFT JOIN users u ON n.related_user_id = u.id
        LEFT JOIN channels c ON n.related_channel_id = c.id
        WHERE n.user_id = $1
      `;
      
      const params = [userId];
      
      if (unreadOnly) {
        sql += ' AND n.is_read = false';
      }
      
      sql += ' ORDER BY n.created_at DESC LIMIT $2';
      params.push(limit);
      
      const result = await query(sql, params);
      return result.rows;
      
    } catch (error) {
      logger.error('Erreur findByUser:', error);
      throw error;
    }
  }

  /**
   * Compter les notifications non lues
   */
  static async countUnread(userId) {
    try {
      const result = await query(
        'SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = false',
        [userId]
      );
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Erreur countUnread:', error);
      throw error;
    }
  }

  /**
   * Marquer comme lue
   */
  static async markAsRead(notificationId, userId) {
    try {
      const result = await query(
        `UPDATE notifications 
         SET is_read = true, read_at = NOW()
         WHERE id = $1 AND user_id = $2
         RETURNING *`,
        [notificationId, userId]
      );
      
      if (result.rowCount > 0) {
        logger.debug(`Notification ${notificationId} marquée comme lue`);
        return result.rows[0];
      }
      
      return null;
    } catch (error) {
      logger.error('Erreur markAsRead:', error);
      throw error;
    }
  }

  /**
   * Marquer toutes comme lues
   */
  static async markAllAsRead(userId) {
    try {
      const result = await query(
        `UPDATE notifications 
         SET is_read = true, read_at = NOW()
         WHERE user_id = $1 AND is_read = false
         RETURNING id`,
        [userId]
      );
      
      logger.info(`✅ ${result.rowCount} notifications marquées comme lues pour user ${userId}`);
      return result.rowCount;
      
    } catch (error) {
      logger.error('Erreur markAllAsRead:', error);
      throw error;
    }
  }

  /**
   * Supprimer une notification
   */
  static async delete(notificationId, userId) {
    try {
      const result = await query(
        'DELETE FROM notifications WHERE id = $1 AND user_id = $2',
        [notificationId, userId]
      );
      
      return result.rowCount > 0;
    } catch (error) {
      logger.error('Erreur delete notification:', error);
      throw error;
    }
  }

  /**
   * Supprimer toutes les notifications lues
   */
  static async deleteAllRead(userId) {
    try {
      const result = await query(
        'DELETE FROM notifications WHERE user_id = $1 AND is_read = true',
        [userId]
      );
      
      logger.info(`✅ ${result.rowCount} notifications lues supprimées pour user ${userId}`);
      return result.rowCount;
      
    } catch (error) {
      logger.error('Erreur deleteAllRead:', error);
      throw error;
    }
  }

  /**
   * Nettoyer les notifications expirées
   */
  static async cleanExpired() {
    try {
      const result = await query(
        'DELETE FROM notifications WHERE expires_at < NOW() RETURNING id'
      );
      
      logger.info(`✅ ${result.rowCount} notifications expirées nettoyées`);
      return result.rowCount;
      
    } catch (error) {
      logger.error('Erreur cleanExpired:', error);
      throw error;
    }
  }
}

module.exports = Notification;