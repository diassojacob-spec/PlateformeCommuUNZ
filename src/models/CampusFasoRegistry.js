/**
 * ============================================
 * MODÈLE: CAMPUSFASO_REGISTRY
 * ============================================
 */

const { query } = require('../config/database');
const logger = require('../utils/logger');

class CampusFasoRegistry {
  /**
   * Trouver par matricule
   */
  static async findByMatricule(matricule) {
    try {
      const result = await query(
        'SELECT * FROM campusfaso_registry WHERE matricule = $1',
        [matricule]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findByMatricule:', error);
      throw error;
    }
  }

  /**
   * Trouver par email
   */
  static async findByEmail(email) {
    try {
      const result = await query(
        'SELECT * FROM campusfaso_registry WHERE email_institutionnel = $1',
        [email]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Erreur findByEmail:', error);
      throw error;
    }
  }

  /**
   * Vérifier si un matricule est actif
   */
  static async isActive(matricule) {
    try {
      const result = await query(
        'SELECT is_active FROM campusfaso_registry WHERE matricule = $1',
        [matricule]
      );
      
      return result.rows[0]?.is_active || false;
    } catch (error) {
      logger.error('Erreur isActive:', error);
      throw error;
    }
  }

  /**
   * Obtenir tous les étudiants d'une UFR
   */
  static async findByUFR(ufr, niveau = null) {
    try {
      let sql = 'SELECT * FROM campusfaso_registry WHERE UFR = $1 AND type_utilisateur = $2';
      const params = [ufr, 'etudiant'];
      
      if (niveau) {
        sql += ' AND niveau = $3';
        params.push(niveau);
      }
      
      sql += ' ORDER BY nom, prenom';
      
      const result = await query(sql, params);
      return result.rows;
    } catch (error) {
      logger.error('Erreur findByUFR:', error);
      throw error;
    }
  }

  /**
   * Obtenir tous les enseignants
   */
  static async findAllTeachers() {
    try {
      const result = await query(
        'SELECT * FROM campusfaso_registry WHERE type_utilisateur = $1 ORDER BY nom, prenom',
        ['enseignant']
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur findAllTeachers:', error);
      throw error;
    }
  }

  /**
   * Statistiques par UFR
   */
  static async getStatsByUFR() {
    try {
      const result = await query(`
        SELECT 
          UFR,
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE type_utilisateur = 'etudiant') as etudiants,
          COUNT(*) FILTER (WHERE type_utilisateur = 'enseignant') as enseignants
        FROM campusfaso_registry
        GROUP BY UFR
        ORDER BY UFR
      `);
      
      return result.rows;
    } catch (error) {
      logger.error('Erreur getStatsByUFR:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour la dernière connexion
   */
  static async updateLastConnection(matricule) {
    try {
      await query(
        'UPDATE campusfaso_registry SET derniere_connexion = NOW() WHERE matricule = $1',
        [matricule]
      );
      
      logger.debug(`Dernière connexion mise à jour pour ${matricule}`);
    } catch (error) {
      logger.error('Erreur updateLastConnection:', error);
      throw error;
    }
  }
}

module.exports = CampusFasoRegistry;