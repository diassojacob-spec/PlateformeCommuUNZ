/**
 * ============================================
 * MODÈLE: MESSAGES
 * ============================================
 */

const { query, getClient } = require('../config/database');
const logger = require('../utils/logger');
const { indexMessage, deleteMessageFromIndex } = require('../config/elasticsearch');

class Message {
  /**
   * Créer un message
   */
  static async create(messageData) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      const result = await client.query(
        `INSERT INTO messages (
          channel_id, sender_id, content, message_type, 
          parent_message_id, mentions
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          messageData.channel_id,
          messageData.sender_id,
          messageData.content,
          messageData.message_type || 'text',
          messageData.parent_message_id || null,
          messageData.mentions || []
        ]
      );
      
      const message = result.rows[0];
      
      // Incrémenter le compteur de messages du canal
      await client.query(
        'UPDATE channels SET message_count = message_count + 1 WHERE id = $1',
        [messageData.channel_id]
      );
      
      // Si c'est une réponse, incrémenter le compteur du thread
      if (messageData.parent_message_id) {
        await client.query(
          'UPDATE messages SET thread_reply_count = thread_reply_count + 1 WHERE id = $1',
          [messageData.parent_message_id]
        );
      }
      
      await client.query('COMMIT');
      
      // Indexer dans Elasticsearch (asynchrone)
      try {
        const senderResult = await query(
          'SELECT nom_complet FROM users WHERE id = $1',
          [messageData.sender_id]
        );
        
        await indexMessage({
          ...message,
          sender_name: senderResult.rows[0]?.nom_complet
        });
      } catch (esError) {
        logger.warn('Erreur indexation Elasticsearch:', esError.message);
      }
      
      logger.info(`✅ Message créé: ID ${message.id} dans Channel ${message.channel_id}`);
      return message;
      
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Erreur create message:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Trouver par ID
   */
  static async findById(id) {
    try {
      const result = await query(
        `SELECT m.*, 
          u.nom_complet as sender_name,
          u.avatar_url as sender_avatar,
          u.role as sender_role
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.id = $1 AND m.deleted = false`,
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findById:', error);
      throw error;
    }
  }

  /**
   * Obtenir les messages d'un canal
   */
  static async findByChannel(channelId, limit = 50, offset = 0) {
    try {
      const result = await query(
        `SELECT m.*, 
          u.nom_complet as sender_name,
          u.avatar_url as sender_avatar,
          u.role as sender_role,
          u.UFR as sender_ufr,
          (SELECT COUNT(*) FROM attachments WHERE message_id = m.id) as attachment_count
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.channel_id = $1 AND m.deleted = false AND m.parent_message_id IS NULL
         ORDER BY m.created_at DESC
         LIMIT $2 OFFSET $3`,
        [channelId, limit, offset]
      );
      
      return result.rows.reverse(); // Plus récent en bas
    } catch (error) {
      logger.error('Erreur findByChannel:', error);
      throw error;
    }
  }

  /**
   * Obtenir les réponses d'un thread
   */
  static async findReplies(parentMessageId) {
    try {
      const result = await query(
        `SELECT m.*, 
          u.nom_complet as sender_name,
          u.avatar_url as sender_avatar,
          u.role as sender_role
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.parent_message_id = $1 AND m.deleted = false
         ORDER BY m.created_at ASC`,
        [parentMessageId]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findReplies:', error);
      throw error;
    }
  }

  /**
   * Obtenir les messages après un certain ID (pour temps réel)
   */
  static async findAfter(channelId, afterId) {
    try {
      const result = await query(
        `SELECT m.*, 
          u.nom_complet as sender_name,
          u.avatar_url as sender_avatar,
          u.role as sender_role
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.channel_id = $1 AND m.id > $2 AND m.deleted = false
         ORDER BY m.created_at ASC`,
        [channelId, afterId]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findAfter:', error);
      throw error;
    }
  }

  /**
   * Rechercher dans les messages
   */
  static async search(channelId, searchTerm, limit = 20) {
    try {
      const result = await query(
        `SELECT m.*, 
          u.nom_complet as sender_name,
          u.avatar_url as sender_avatar,
          ts_rank(to_tsvector('french', m.content), plainto_tsquery('french', $2)) as rank
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.channel_id = $1 
         AND m.deleted = false
         AND to_tsvector('french', m.content) @@ plainto_tsquery('french', $2)
         ORDER BY rank DESC, m.created_at DESC
         LIMIT $3`,
        [channelId, searchTerm, limit]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur search:', error);
      throw error;
    }
  }

  /**
   * Obtenir les messages avec mentions d'un utilisateur
   */
  static async findMentions(userId, limit = 20) {
    try {
      const result = await query(
        `SELECT m.*, 
          u.nom_complet as sender_name,
          u.avatar_url as sender_avatar,
          c.name as channel_name,
          c.slug as channel_slug
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         LEFT JOIN channels c ON m.channel_id = c.id
         WHERE $1 = ANY(m.mentions) AND m.deleted = false
         ORDER BY m.created_at DESC
         LIMIT $2`,
        [userId, limit]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findMentions:', error);
      throw error;
    }
  }

  /**
   * Modifier un message
   */
  static async update(messageId, userId, newContent) {
    try {
      const result = await query(
        `UPDATE messages 
         SET content = $1, edited = true, edited_at = NOW()
         WHERE id = $2 AND sender_id = $3 AND deleted = false
         RETURNING *`,
        [newContent, messageId, userId]
      );
      
      if (result.rowCount > 0) {
        logger.info(`✅ Message modifié: ID ${messageId}`);
        
        // Réindexer dans Elasticsearch
        try {
          const message = result.rows[0];
          const senderResult = await query(
            'SELECT nom_complet FROM users WHERE id = $1',
            [userId]
          );
          
          await indexMessage({
            ...message,
            sender_name: senderResult.rows[0]?.nom_complet
          });
        } catch (esError) {
          logger.warn('Erreur réindexation Elasticsearch:', esError.message);
        }
        
        return result.rows[0];
      }
      
      return null;
    } catch (error) {
      logger.error('Erreur update message:', error);
      throw error;
    }
  }

  /**
   * Supprimer un message (soft delete)
   */
  static async delete(messageId, userId) {
    try {
      const result = await query(
        `UPDATE messages 
         SET deleted = true, deleted_at = NOW(), content = '[Message supprimé]'
         WHERE id = $1 AND sender_id = $2
         RETURNING *`,
        [messageId, userId]
      );
      
      if (result.rowCount > 0) {
        logger.info(`✅ Message supprimé: ID ${messageId}`);
        
        // Supprimer de l'index Elasticsearch
        try {
          await deleteMessageFromIndex(messageId);
        } catch (esError) {
          logger.warn('Erreur suppression Elasticsearch:', esError.message);
        }
        
        return true;
      }
      
      return false;
    } catch (error) {
      logger.error('Erreur delete message:', error);
      throw error;
    }
  }

  /**
   * Supprimer définitivement (hard delete - admin uniquement)
   */
  static async hardDelete(messageId) {
    try {
      await query('DELETE FROM messages WHERE id = $1', [messageId]);
      
      logger.info(`✅ Message supprimé définitivement: ID ${messageId}`);
      
      // Supprimer de l'index Elasticsearch
      try {
        await deleteMessageFromIndex(messageId);
      } catch (esError) {
        logger.warn('Erreur suppression Elasticsearch:', esError.message);
      }
    } catch (error) {
      logger.error('Erreur hardDelete message:', error);
      throw error;
    }
  }

  /**
   * Obtenir les statistiques d'un canal
   */
  static async getChannelStats(channelId) {
    try {
      const result = await query(
        `SELECT 
          COUNT(*) as total_messages,
          COUNT(DISTINCT sender_id) as unique_senders,
          MAX(created_at) as last_message_at,
          COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours') as messages_24h,
          COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days') as messages_7d
         FROM messages
         WHERE channel_id = $1 AND deleted = false`,
        [channelId]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Erreur getChannelStats:', error);
      throw error;
    }
  }

  /**
   * Compter les messages non lus dans un canal
   */
  static async countUnread(channelId, userId, lastReadMessageId) {
    try {
      const result = await query(
        `SELECT COUNT(*) as count 
         FROM messages 
         WHERE channel_id = $1 
         AND id > $2 
         AND sender_id != $3
         AND deleted = false`,
        [channelId, lastReadMessageId || 0, userId]
      );
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Erreur countUnread:', error);
      throw error;
    }
  }
}

module.exports = Message;