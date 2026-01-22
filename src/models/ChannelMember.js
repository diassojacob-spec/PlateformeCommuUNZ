/**
 * ============================================
 * MODÈLE: CHANNEL_MEMBERS
 * ============================================
 */

const { query, getClient } = require('../config/database');
const logger = require('../utils/logger');

class ChannelMember {
  /**
   * Ajouter un membre à un canal
   */
  static async add(channelId, userId, role = 'member') {
    try {
      const result = await query(
        `INSERT INTO channel_members (channel_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (channel_id, user_id) DO NOTHING
         RETURNING *`,
        [channelId, userId, role]
      );
      
      if (result.rowCount > 0) {
        // Incrémenter le compteur de membres
        await query(
          'UPDATE channels SET member_count = member_count + 1 WHERE id = $1',
          [channelId]
        );
        
        logger.info(`✅ Membre ajouté: User ${userId} → Channel ${channelId}`);
        return result.rows[0];
      }
      
      return null;
    } catch (error) {
      logger.error('Erreur add member:', error);
      throw error;
    }
  }

  /**
   * Retirer un membre d'un canal
   */
  static async remove(channelId, userId) {
    try {
      const result = await query(
        'DELETE FROM channel_members WHERE channel_id = $1 AND user_id = $2 RETURNING *',
        [channelId, userId]
      );
      
      if (result.rowCount > 0) {
        // Décrémenter le compteur de membres
        await query(
          'UPDATE channels SET member_count = GREATEST(member_count - 1, 0) WHERE id = $1',
          [channelId]
        );
        
        logger.info(`✅ Membre retiré: User ${userId} ← Channel ${channelId}`);
        return true;
      }
      
      return false;
    } catch (error) {
      logger.error('Erreur remove member:', error);
      throw error;
    }
  }

  /**
   * Obtenir les membres d'un canal
   */
  static async findByChannel(channelId) {
    try {
      const result = await query(
        `SELECT cm.*, 
          u.nom_complet, u.email, u.avatar_url, u.status, u.role as user_role, u.UFR
         FROM channel_members cm
         INNER JOIN users u ON cm.user_id = u.id
         WHERE cm.channel_id = $1
         ORDER BY 
          CASE cm.role 
            WHEN 'admin' THEN 1
            WHEN 'moderator' THEN 2
            ELSE 3
          END,
          u.nom_complet`,
        [channelId]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findByChannel:', error);
      throw error;
    }
  }

  /**
   * Obtenir le rôle d'un membre
   */
  static async getRole(channelId, userId) {
    try {
      const result = await query(
        'SELECT role FROM channel_members WHERE channel_id = $1 AND user_id = $2',
        [channelId, userId]
      );
      
      return result.rows[0]?.role || null;
    } catch (error) {
      logger.error('Erreur getRole:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour le rôle d'un membre
   */
  static async updateRole(channelId, userId, newRole) {
    try {
      await query(
        'UPDATE channel_members SET role = $1 WHERE channel_id = $2 AND user_id = $3',
        [newRole, channelId, userId]
      );
      
      logger.info(`✅ Rôle mis à jour: User ${userId} → ${newRole} dans Channel ${channelId}`);
    } catch (error) {
      logger.error('Erreur updateRole:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour le compteur de non-lus
   */
  static async updateUnreadCount(channelId, userId, increment = true) {
    try {
      const operation = increment ? '+' : '-';
      
      await query(
        `UPDATE channel_members 
         SET unread_count = GREATEST(unread_count ${operation} 1, 0)
         WHERE channel_id = $1 AND user_id = $2`,
        [channelId, userId]
      );
    } catch (error) {
      logger.error('Erreur updateUnreadCount:', error);
      throw error;
    }
  }

  /**
   * Réinitialiser le compteur de non-lus
   */
  static async resetUnreadCount(channelId, userId) {
    try {
      await query(
        `UPDATE channel_members 
         SET unread_count = 0, last_read_at = NOW()
         WHERE channel_id = $1 AND user_id = $2`,
        [channelId, userId]
      );
      
      logger.debug(`Compteur non-lus réinitialisé: User ${userId} dans Channel ${channelId}`);
    } catch (error) {
      logger.error('Erreur resetUnreadCount:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour last_read_message_id
   */
  static async updateLastRead(channelId, userId, messageId) {
    try {
      await query(
        `UPDATE channel_members 
         SET last_read_message_id = $1, last_read_at = NOW()
         WHERE channel_id = $2 AND user_id = $3`,
        [messageId, channelId, userId]
      );
    } catch (error) {
      logger.error('Erreur updateLastRead:', error);
      throw error;
    }
  }

  /**
   * Mute/Unmute un canal
   */
  static async toggleMute(channelId, userId, isMuted) {
    try {
      await query(
        'UPDATE channel_members SET is_muted = $1 WHERE channel_id = $2 AND user_id = $3',
        [isMuted, channelId, userId]
      );
      
      logger.info(`✅ Canal ${isMuted ? 'muté' : 'démuté'}: User ${userId} dans Channel ${channelId}`);
    } catch (error) {
      logger.error('Erreur toggleMute:', error);
      throw error;
    }
  }

  /**
   * Activer/Désactiver les notifications
   */
  static async toggleNotifications(channelId, userId, enabled) {
    try {
      await query(
        'UPDATE channel_members SET notifications_enabled = $1 WHERE channel_id = $2 AND user_id = $3',
        [enabled, channelId, userId]
      );
      
      logger.info(`✅ Notifications ${enabled ? 'activées' : 'désactivées'}: User ${userId} dans Channel ${channelId}`);
    } catch (error) {
      logger.error('Erreur toggleNotifications:', error);
      throw error;
    }
  }

  /**
   * Obtenir le nombre total de non-lus pour un utilisateur
   */
  static async getTotalUnread(userId) {
    try {
      const result = await query(
        'SELECT COALESCE(SUM(unread_count), 0) as total FROM channel_members WHERE user_id = $1',
        [userId]
      );
      
      return parseInt(result.rows[0].total);
    } catch (error) {
      logger.error('Erreur getTotalUnread:', error);
      throw error;
    }
  }
}

module.exports = ChannelMember;