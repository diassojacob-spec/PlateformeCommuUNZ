/**
 * ============================================
 * MODÈLE: ATTACHMENTS
 * ============================================
 */

const { query } = require('../config/database');
const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');

class Attachment {
  /**
   * Créer une pièce jointe
   */
  static async create(attachmentData) {
    try {
      const result = await query(
        `INSERT INTO attachments (
          message_id, file_name, file_path, file_size,
          mime_type, file_type, thumbnail_path
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
          attachmentData.message_id,
          attachmentData.file_name,
          attachmentData.file_path,
          attachmentData.file_size,
          attachmentData.mime_type,
          attachmentData.file_type,
          attachmentData.thumbnail_path || null
        ]
      );
      
      logger.info(`✅ Pièce jointe créée: ${attachmentData.file_name}`);
      return result.rows[0];
      
    } catch (error) {
      logger.error('Erreur create attachment:', error);
      throw error;
    }
  }

  /**
   * Trouver par ID
   */
  static async findById(id) {
    try {
      const result = await query(
        'SELECT * FROM attachments WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findById:', error);
      throw error;
    }
  }

  /**
   * Obtenir les pièces jointes d'un message
   */
  static async findByMessage(messageId) {
    try {
      const result = await query(
        'SELECT * FROM attachments WHERE message_id = $1 ORDER BY uploaded_at ASC',
        [messageId]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findByMessage:', error);
      throw error;
    }
  }

  /**
   * Obtenir les pièces jointes d'un canal
   */
  static async findByChannel(channelId, fileType = null, limit = 50) {
    try {
      let sql = `
        SELECT a.*, m.channel_id, m.sender_id, u.nom_complet as uploader_name
        FROM attachments a
        INNER JOIN messages m ON a.message_id = m.id
        LEFT JOIN users u ON m.sender_id = u.id
        WHERE m.channel_id = $1
      `;
      
      const params = [channelId];
      
      if (fileType) {
        sql += ' AND a.file_type = $2';
        params.push(fileType);
      }
      
      sql += ' ORDER BY a.uploaded_at DESC LIMIT $' + (params.length + 1);
      params.push(limit);
      
      const result = await query(sql, params);
      return result.rows;
      
    } catch (error) {
      logger.error('Erreur findByChannel:', error);
      throw error;
    }
  }

  /**
   * Obtenir les images d'un canal
   */
  static async findImages(channelId, limit = 50) {
    return this.findByChannel(channelId, 'image', limit);
  }

  /**
   * Obtenir les documents d'un canal
   */
  static async findDocuments(channelId, limit = 50) {
    return this.findByChannel(channelId, 'document', limit);
  }

  /**
   * Obtenir les vidéos d'un canal
   */
  static async findVideos(channelId, limit = 50) {
    return this.findByChannel(channelId, 'video', limit);
  }

  /**
   * Supprimer une pièce jointe
   */
  static async delete(id) {
    try {
      // Récupérer les chemins des fichiers
      const attachment = await this.findById(id);
      
      if (!attachment) {
        return false;
      }
      
      // Supprimer de la base de données
      await query('DELETE FROM attachments WHERE id = $1', [id]);
      
      // Supprimer les fichiers du disque
      try {
        const filePath = path.join(__dirname, '../../', attachment.file_path);
        await fs.unlink(filePath);
        
        if (attachment.thumbnail_path) {
          const thumbPath = path.join(__dirname, '../../', attachment.thumbnail_path);
          await fs.unlink(thumbPath);
        }
        
        logger.info(`✅ Fichier supprimé: ${attachment.file_name}`);
      } catch (fileError) {
        logger.warn('Erreur suppression fichier:', fileError.message);
      }
      
      return true;
      
    } catch (error) {
      logger.error('Erreur delete attachment:', error);
      throw error;
    }
  }

  /**
   * Obtenir les statistiques de stockage
   */
  static async getStorageStats(channelId = null) {
    try {
      let sql = `
        SELECT 
          COUNT(*) as total_files,
          SUM(file_size) as total_size,
          file_type,
          COUNT(*) FILTER (WHERE file_type = 'image') as images,
          COUNT(*) FILTER (WHERE file_type = 'document') as documents,
          COUNT(*) FILTER (WHERE file_type = 'video') as videos,
          COUNT(*) FILTER (WHERE file_type = 'audio') as audios
        FROM attachments a
      `;
      
      const params = [];
      
      if (channelId) {
        sql += ' INNER JOIN messages m ON a.message_id = m.id WHERE m.channel_id = $1';
        params.push(channelId);
      }
      
      sql += ' GROUP BY file_type';
      
      const result = await query(sql, params);
      return result.rows;
      
    } catch (error) {
      logger.error('Erreur getStorageStats:', error);
      throw error;
    }
  }

  /**
   * Nettoyer les pièces jointes orphelines
   */
  static async cleanOrphans() {
    try {
      const result = await query(`
        DELETE FROM attachments 
        WHERE message_id NOT IN (SELECT id FROM messages)
        RETURNING *
      `);
      
      // Supprimer les fichiers du disque
      for (const attachment of result.rows) {
        try {
          const filePath = path.join(__dirname, '../../', attachment.file_path);
          await fs.unlink(filePath);
          
          if (attachment.thumbnail_path) {
            const thumbPath = path.join(__dirname, '../../', attachment.thumbnail_path);
            await fs.unlink(thumbPath);
          }
        } catch (fileError) {
          logger.warn('Erreur suppression fichier orphelin:', fileError.message);
        }
      }
      
      logger.info(`✅ ${result.rowCount} pièces jointes orphelines nettoyées`);
      return result.rowCount;
      
    } catch (error) {
      logger.error('Erreur cleanOrphans:', error);
      throw error;
    }
  }
}

module.exports = Attachment;