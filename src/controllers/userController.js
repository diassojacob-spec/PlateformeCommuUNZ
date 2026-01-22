/**
 * ============================================
 * CONTRÔLEUR: UTILISATEURS
 * ============================================
 */

const User = require('../models/User');
const { successResponse, errorResponse, paginate } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * Obtenir le profil d'un utilisateur
 * GET /api/users/:id
 */
exports.getUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const user = await User.findById(id);
    
    if (!user) {
      return res.status(404).json(
        errorResponse('Utilisateur non trouvé')
      );
    }
    
    // Ne pas exposer certaines infos sensibles
    const publicProfile = {
      id: user.id,
      matricule: user.matricule,
      nom_complet: user.nom_complet,
      avatar_url: user.avatar_url,
      bio: user.bio,
      role: user.role,
      UFR: user.UFR,
      filiere: user.filiere,
      niveau: user.niveau,
      status: user.status,
      created_at: user.created_at
    };
    
    // Si c'est l'utilisateur lui-même, montrer plus d'infos
    if (req.user.id === parseInt(id)) {
      publicProfile.email = user.email;
      publicProfile.theme = user.theme;
      publicProfile.notifications_enabled = user.notifications_enabled;
      publicProfile.language = user.language;
    }
    
    res.status(200).json(
      successResponse(publicProfile)
    );
    
  } catch (error) {
    logger.error('Erreur getUser:', error);
    next(error);
  }
};

/**
 * Mettre à jour le profil
 * PUT /api/users/profile
 */
exports.updateProfile = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const updates = req.body;
    
    const updatedUser = await User.updateProfile(userId, updates);
    
    if (!updatedUser) {
      return res.status(404).json(
        errorResponse('Utilisateur non trouvé')
      );
    }
    
    logger.info(`✅ Profil mis à jour: user ${userId}`);
    
    res.status(200).json(
      successResponse(updatedUser, 'Profil mis à jour avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur updateProfile:', error);
    next(error);
  }
};

/**
 * Mettre à jour l'avatar
 * PUT /api/users/avatar
 */
exports.updateAvatar = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    if (!req.file) {
      return res.status(400).json(
        errorResponse('Aucun fichier fourni')
      );
    }
    
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    
    const updatedUser = await User.updateProfile(userId, { avatar_url: avatarUrl });
    
    logger.info(`✅ Avatar mis à jour: user ${userId}`);
    
    res.status(200).json(
      successResponse({
        avatar_url: updatedUser.avatar_url
      }, 'Avatar mis à jour avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur updateAvatar:', error);
    next(error);
  }
};

/**
 * Mettre à jour le statut (online, offline, away, busy)
 * PUT /api/users/status
 */
exports.updateStatus = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { status } = req.body;
    
    await User.updateStatus(userId, status);
    
    logger.debug(`Statut mis à jour: ${status} pour user ${userId}`);
    
    res.status(200).json(
      successResponse({ status }, 'Statut mis à jour')
    );
    
  } catch (error) {
    logger.error('Erreur updateStatus:', error);
    next(error);
  }
};

/**
 * Rechercher des utilisateurs
 * GET /api/users/search?q=term
 */
exports.searchUsers = async (req, res, next) => {
  try {
    const { q } = req.query;
    const limit = parseInt(req.query.limit) || 20;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json(
        errorResponse('Le terme de recherche doit contenir au moins 2 caractères')
      );
    }
    
    const users = await User.search(q.trim(), limit);
    
    res.status(200).json(
      successResponse({
        users,
        count: users.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur searchUsers:', error);
    next(error);
  }
};

/**
 * Obtenir les utilisateurs d'une UFR
 * GET /api/users/ufr/:ufr
 */
exports.getUsersByUFR = async (req, res, next) => {
  try {
    const { ufr } = req.params;
    const limit = parseInt(req.query.limit) || 50;
    
    const users = await User.findByUFR(ufr.toUpperCase(), limit);
    
    res.status(200).json(
      successResponse({
        UFR: ufr.toUpperCase(),
        users,
        count: users.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getUsersByUFR:', error);
    next(error);
  }
};

/**
 * Obtenir les utilisateurs en ligne
 * GET /api/users/online
 */
exports.getOnlineUsers = async (req, res, next) => {
  try {
    const users = await User.getOnlineUsers();
    
    res.status(200).json(
      successResponse({
        users,
        count: users.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getOnlineUsers:', error);
    next(error);
  }
};

/**
 * Obtenir les statistiques d'un utilisateur
 * GET /api/users/:id/stats
 */
exports.getUserStats = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const stats = await User.getStats(id);
    
    res.status(200).json(
      successResponse(stats)
    );
    
  } catch (error) {
    logger.error('Erreur getUserStats:', error);
    next(error);
  }
};

/**
 * Désactiver son propre compte
 * DELETE /api/users/account
 */
exports.deactivateAccount = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    await User.deactivate(userId);
    
    logger.info(`✅ Compte désactivé: user ${userId}`);
    
    res.status(200).json(
      successResponse(null, 'Compte désactivé avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur deactivateAccount:', error);
    next(error);
  }
};

/**
 * Désactiver un utilisateur (Admin uniquement)
 * DELETE /api/users/:id/deactivate
 */
exports.deactivateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    await User.deactivate(id);
    
    logger.info(`✅ Utilisateur désactivé par admin: user ${id}`);
    
    res.status(200).json(
      successResponse(null, 'Utilisateur désactivé')
    );
    
  } catch (error) {
    logger.error('Erreur deactivateUser:', error);
    next(error);
  }
};

/**
 * Réactiver un utilisateur (Admin uniquement)
 * PUT /api/users/:id/activate
 */
exports.activateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    await User.activate(id);
    
    logger.info(`✅ Utilisateur réactivé par admin: user ${id}`);
    
    res.status(200).json(
      successResponse(null, 'Utilisateur réactivé')
    );
    
  } catch (error) {
    logger.error('Erreur activateUser:', error);
    next(error);
  }
};