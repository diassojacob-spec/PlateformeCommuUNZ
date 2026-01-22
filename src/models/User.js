/**
 * ============================================
 * MODÈLE: USERS
 * ============================================
 */

const { query, getClient } = require('../config/database');
const { hashPassword } = require('../utils/hash');
const logger = require('../utils/logger');

class User {
  /**
   * Créer un nouvel utilisateur
   */
  static async create(userData) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // Hasher le mot de passe
      const passwordHash = await hashPassword(userData.password);
      
      // Insérer l'utilisateur
      const result = await client.query(
        `INSERT INTO users (
          campusfaso_id, matricule, email, password_hash,
          nom, prenom, nom_complet, role, UFR, filiere, niveau
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id, matricule, email, nom, prenom, nom_complet, role, UFR, filiere, niveau, avatar_url, created_at`,
        [
          userData.campusfaso_id,
          userData.matricule,
          userData.email,
          passwordHash,
          userData.nom,
          userData.prenom,
          `${userData.prenom} ${userData.nom}`,
          userData.role,
          userData.UFR,
          userData.filiere,
          userData.niveau
        ]
      );
      
      await client.query('COMMIT');
      
      logger.info(`✅ Utilisateur créé: ${userData.email}`);
      return result.rows[0];
      
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Erreur create user:', error);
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
        `SELECT id, campusfaso_id, matricule, email, nom, prenom, nom_complet,
          avatar_url, bio, role, UFR, filiere, niveau, status, is_active,
          email_verified, theme, notifications_enabled, language, last_seen, created_at
        FROM users WHERE id = $1`,
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findById:', error);
      throw error;
    }
  }

  /**
   * Trouver par matricule
   */
  static async findByMatricule(matricule) {
    try {
      const result = await query(
        `SELECT * FROM users WHERE matricule = $1`,
        [matricule]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findByMatricule:', error);
      throw error;
    }
  }

  /**
   * Trouver par email*/
  static async findByEmail(email) {
    try {
      const result = await query(
        `SELECT * FROM users WHERE email = $1`,
        [email]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findByEmail:', error);
      throw error;
    }
  }

  /**
   * Trouver par email OU matricule
   */
  static async findByEmailOrMatricule(identifier) {
    try {
      const result = await query(
        `SELECT * FROM users WHERE email = $1 OR matricule = $1`,
        [identifier]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findByEmailOrMatricule:', error);
      throw error;
    }
  }

  /**
   * Vérifier si un utilisateur existe
   */
  static async exists(matricule) {
    try {
      const result = await query(
        'SELECT COUNT(*) as count FROM users WHERE matricule = $1',
        [matricule]
      );
      
      return parseInt(result.rows[0].count) > 0;
    } catch (error) {
      logger.error('Erreur exists:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour le profil
   */
  static async updateProfile(userId, updates) {
    try {
      const allowedFields = ['bio', 'avatar_url', 'theme', 'notifications_enabled', 'language'];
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
      
      values.push(userId);
      
      const result = await query(
        `UPDATE users SET ${fields.join(', ')}, updated_at = NOW()
         WHERE id = $${paramIndex}
         RETURNING id, matricule, email, nom, prenom, nom_complet, avatar_url, bio, role, UFR, theme`,
        values
      );
      
      logger.info(`✅ Profil mis à jour pour user ID: ${userId}`);
      return result.rows[0];
      
    } catch (error) {
      logger.error('Erreur updateProfile:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour le mot de passe
   */
  static async updatePassword(userId, newPassword) {
    try {
      const passwordHash = await hashPassword(newPassword);
      
      await query(
        'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
        [passwordHash, userId]
      );
      
      logger.info(`✅ Mot de passe mis à jour pour user ID: ${userId}`);
    } catch (error) {
      logger.error('Erreur updatePassword:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour le statut (online, offline, away, busy)
   */
  static async updateStatus(userId, status) {
    try {
      await query(
        'UPDATE users SET status = $1, last_seen = NOW() WHERE id = $2',
        [status, userId]
      );
      
      logger.debug(`Statut mis à jour: ${status} pour user ID: ${userId}`);
    } catch (error) {
      logger.error('Erreur updateStatus:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour last_seen
   */
  static async updateLastSeen(userId) {
    try {
      await query(
        'UPDATE users SET last_seen = NOW() WHERE id = $1',
        [userId]
      );
    } catch (error) {
      logger.error('Erreur updateLastSeen:', error);
      throw error;
    }
  }

  /**
   * Rechercher des utilisateurs
   */
  static async search(searchTerm, limit = 20) {
    try {
      const result = await query(
        `SELECT id, matricule, nom_complet, email, avatar_url, role, UFR, niveau, status
         FROM users
         WHERE nom_complet ILIKE $1 OR email ILIKE $1 OR matricule ILIKE $1
         AND is_active = true
         ORDER BY nom_complet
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
   * Obtenir les utilisateurs d'une UFR
   */
  static async findByUFR(ufr, limit = 50) {
    try {
      const result = await query(
        `SELECT id, matricule, nom_complet, email, avatar_url, role, UFR, filiere, niveau, status
         FROM users
         WHERE UFR = $1 AND is_active = true
         ORDER BY nom_complet
         LIMIT $2`,
        [ufr, limit]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findByUFR:', error);
      throw error;
    }
  }

  /**
   * Obtenir les utilisateurs en ligne
   */
  static async getOnlineUsers() {
    try {
      const result = await query(
        `SELECT id, matricule, nom_complet, avatar_url, role, UFR, status
         FROM users
         WHERE status = 'online' AND is_active = true
         ORDER BY nom_complet`
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur getOnlineUsers:', error);
      throw error;
    }
  }

  /**
   * Désactiver un compte
   */
  static async deactivate(userId) {
    try {
      await query(
        'UPDATE users SET is_active = false, status = $1, updated_at = NOW() WHERE id = $2',
        ['offline', userId]
      );
      
      logger.info(`✅ Compte désactivé pour user ID: ${userId}`);
    } catch (error) {
      logger.error('Erreur deactivate:', error);
      throw error;
    }
  }

  /**
   * Réactiver un compte
   */
  static async activate(userId) {
    try {
      await query(
        'UPDATE users SET is_active = true, updated_at = NOW() WHERE id = $1',
        [userId]
      );
      
      logger.info(`✅ Compte réactivé pour user ID: ${userId}`);
    } catch (error) {
      logger.error('Erreur activate:', error);
      throw error;
    }
  }

  /**
   * Obtenir les statistiques d'un utilisateur
   */
  static async getStats(userId) {
    try {
      const result = await query(
        `SELECT 
          (SELECT COUNT(*) FROM messages WHERE sender_id = $1) as total_messages,
          (SELECT COUNT(DISTINCT channel_id) FROM channel_members WHERE user_id = $1) as total_channels,
          (SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = false) as unread_notifications
        FROM users WHERE id = $1`,
        [userId]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Erreur getStats:', error);
      throw error;
    }
  }
}

module.exports = User;