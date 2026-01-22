/**
 * ============================================
 * MODÈLE: CHANNELS
 * ============================================
 */

const { query, getClient } = require('../config/database');
const logger = require('../utils/logger');

class Channel {
  /**
   * Créer un canal
   */
  static async create(channelData) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      const result = await client.query(
        `INSERT INTO channels (
          name, slug, description, type, created_by, category,
          allow_student_post, allow_file_upload
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          channelData.name,
          channelData.slug,
          channelData.description,
          channelData.type,
          channelData.created_by,
          channelData.category || 'Général',
          channelData.allow_student_post !== false,
          channelData.allow_file_upload !== false
        ]
      );
      
      const channel = result.rows[0];
      
      // Ajouter le créateur comme admin du canal
      if (channelData.created_by) {
        await client.query(
          `INSERT INTO channel_members (channel_id, user_id, role)
           VALUES ($1, $2, $3)`,
          [channel.id, channelData.created_by, 'admin']
        );
      }
      
      await client.query('COMMIT');
      
      logger.info(`✅ Canal créé: ${channel.name} (ID: ${channel.id})`);
      return channel;
      
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Erreur create channel:', error);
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
        `SELECT c.*, 
          u.nom_complet as creator_name,
          (SELECT COUNT(*) FROM channel_members WHERE channel_id = c.id) as member_count
         FROM channels c
         LEFT JOIN users u ON c.created_by = u.id
         WHERE c.id = $1`,
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findById:', error);
      throw error;
    }
  }

  /**
   * Trouver par slug
   */
  static async findBySlug(slug) {
    try {
      const result = await query(
        'SELECT * FROM channels WHERE slug = $1',
        [slug]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findBySlug:', error);
      throw error;
    }
  }

  /**
   * Obtenir tous les canaux publics
   */
  static async findAllPublic() {
    try {
      const result = await query(
        `SELECT c.*, 
          (SELECT COUNT(*) FROM channel_members WHERE channel_id = c.id) as member_count
         FROM channels c
         WHERE c.type = 'public' AND c.is_archived = false
         ORDER BY c.name`
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findAllPublic:', error);
      throw error;
    }
  }

  /**
   * Obtenir les canaux d'un utilisateur
   */
  static async findByUser(userId) {
    try {
      const result = await query(
        `SELECT c.*, 
          cm.role as user_role,
          cm.unread_count,
          cm.is_muted,
          (SELECT COUNT(*) FROM channel_members WHERE channel_id = c.id) as member_count,
          (SELECT created_at FROM messages WHERE channel_id = c.id ORDER BY created_at DESC LIMIT 1) as last_activity
         FROM channels c
         INNER JOIN channel_members cm ON c.id = cm.channel_id
         WHERE cm.user_id = $1 AND c.is_archived = false
         ORDER BY last_activity DESC NULLS LAST, c.name`,
        [userId]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findByUser:', error);
      throw error;
    }
  }

  /**
   * Obtenir les canaux par catégorie
   */
  static async findByCategory(category) {
    try {
      const result = await query(
        `SELECT c.*, 
          (SELECT COUNT(*) FROM channel_members WHERE channel_id = c.id) as member_count
         FROM channels c
         WHERE c.category = $1 AND c.type = 'public' AND c.is_archived = false
         ORDER BY c.name`,
        [category]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findByCategory:', error);
      throw error;
    }
  }

  /**
   * Rechercher des canaux
   */
  static async search(searchTerm, limit = 20) {
    try {
      const result = await query(
        `SELECT c.*, 
          (SELECT COUNT(*) FROM channel_members WHERE channel_id = c.id) as member_count
         FROM channels c
         WHERE (c.name ILIKE $1 OR c.description ILIKE $1)
         AND c.type = 'public' AND c.is_archived = false
         ORDER BY member_count DESC
         LIMIT $2`,
        [`%${searchTerm}%`, limit]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur search:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour un canal
   */
  static async update(channelId, updates) {
    try {
      const allowedFields = ['name', 'slug', 'description', 'avatar_url', 'category', 'allow_student_post', 'allow_file_upload'];
      const fields = [];
      const values = [];
      let paramIndex = 1;
      
      Object.keys(updates).forEach(key => {
        if (allowedFields.includes(key)) {
          fields.push(`${key} = $${paramIndex}`);
          values.push(updates[key]);
          paramIndex++;
        }
      });
      
      if (fields.length === 0) {
        throw new Error('Aucun champ valide à mettre à jour');
      }
      
      values.push(channelId);
      
      const result = await query(
        `UPDATE channels SET ${fields.join(', ')}, updated_at = NOW()
         WHERE id = $${paramIndex}
         RETURNING *`,
        values
      );
      
      logger.info(`✅ Canal mis à jour: ID ${channelId}`);
      return result.rows[0];
      
    } catch (error) {
      logger.error('Erreur update channel:', error);
      throw error;
    }
  }

  /**
   * Incrémenter le compteur de messages
   */
  static async incrementMessageCount(channelId) {
    try {
      await query(
        'UPDATE channels SET message_count = message_count + 1 WHERE id = $1',
        [channelId]
      );
    } catch (error) {
      logger.error('Erreur incrementMessageCount:', error);
      throw error;
    }
  }

  /**
   * Archiver un canal
   */
  static async archive(channelId) {
    try {
      await query(
        'UPDATE channels SET is_archived = true, updated_at = NOW() WHERE id = $1',
        [channelId]
      );
      
      logger.info(`✅ Canal archivé: ID ${channelId}`);
    } catch (error) {
      logger.error('Erreur archive:', error);
      throw error;
    }
  }

  /**
   * Désarchiver un canal
   */
  static async unarchive(channelId) {
    try {
      await query(
        'UPDATE channels SET is_archived = false, updated_at = NOW() WHERE id = $1',
        [channelId]
      );
      
      logger.info(`✅ Canal désarchivé: ID ${channelId}`);
    } catch (error) {
      logger.error('Erreur unarchive:', error);
      throw error;
    }
  }

  /**
   * Supprimer un canal
   */
  static async delete(channelId) {
    try {
      await query('DELETE FROM channels WHERE id = $1', [channelId]);
      
      logger.info(`✅ Canal supprimé: ID ${channelId}`);
    } catch (error) {
      logger.error('Erreur delete:', error);
      throw error;
    }
  }

  /**
   * Vérifier si un utilisateur est membre
   */
  static async isMember(channelId, userId) {
    try {
      const result = await query(
        'SELECT COUNT(*) as count FROM channel_members WHERE channel_id = $1 AND user_id = $2',
        [channelId, userId]
      );
      
      return parseInt(result.rows[0].count) > 0;
    } catch (error) {
      logger.error('Erreur isMember:', error);
      throw error;
    }
  }

  /**
   * Vérifier si un utilisateur est admin
   */
  static async isAdmin(channelId, userId) {
    try {
      const result = await query(
        'SELECT role FROM channel_members WHERE channel_id = $1 AND user_id = $2',
        [channelId, userId]
      );
      
      return result.rows[0]?.role === 'admin';
    } catch (error) {
      logger.error('Erreur isAdmin:', error);
      throw error;
    }
  }
}

module.exports = Channel;