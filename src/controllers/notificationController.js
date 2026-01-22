/**
 * ============================================
 * CONTRÔLEUR: NOTIFICATIONS
 * ============================================
 */

const Notification = require('../models/Notification');
const { successResponse, errorResponse } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * Obtenir toutes les notifications de l'utilisateur
 * GET /api/notifications
 */
exports.getNotifications = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const unreadOnly = req.query.unread === 'true';
    const limit = parseInt(req.query.limit) || 50;
    
    const notifications = await Notification.findByUser(userId, unreadOnly, limit);
    
    res.status(200).json(
      successResponse({
        notifications,
        count: notifications.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur getNotifications:', error);
    next(error);
  }
};

/**
 * Obtenir le nombre de notifications non lues
 * GET /api/notifications/unread/count
 */
exports.getUnreadCount = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const count = await Notification.countUnread(userId);
    
    res.status(200).json(
      successResponse({ count })
    );
    
  } catch (error) {
    logger.error('Erreur getUnreadCount:', error);
    next(error);
  }
};

/**
 * Marquer une notification comme lue
 * PUT /api/notifications/:id/read
 */
exports.markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const notification = await Notification.markAsRead(id, userId);
    
    if (!notification) {
      return res.status(404).json(
        errorResponse('Notification non trouvée')
      );
    }
    
    logger.debug(`Notification ${id} marquée comme lue`);
    
    res.status(200).json(
      successResponse(notification, 'Notification marquée comme lue')
    );
    
  } catch (error) {
    logger.error('Erreur markAsRead:', error);
    next(error);
  }
};

/**
 * Marquer toutes les notifications comme lues
 * PUT /api/notifications/read-all
 */
exports.markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const count = await Notification.markAllAsRead(userId);
    
    logger.info(`✅ ${count} notifications marquées comme lues pour user ${userId}`);
    
    res.status(200).json(
      successResponse({ count }, `${count} notification(s) marquée(s) comme lue(s)`)
    );
    
  } catch (error) {
    logger.error('Erreur markAllAsRead:', error);
    next(error);
  }
};

/**
 * Supprimer une notification
 * DELETE /api/notifications/:id
 */
exports.deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const deleted = await Notification.delete(id, userId);
    
    if (!deleted) {
      return res.status(404).json(
        errorResponse('Notification non trouvée')
      );
    }
    
    logger.debug(`Notification ${id} supprimée`);
    
    res.status(200).json(
      successResponse(null, 'Notification supprimée')
    );
    
  } catch (error) {
    logger.error('Erreur deleteNotification:', error);
    next(error);
  }
};

/**
 * Supprimer toutes les notifications lues
 * DELETE /api/notifications/read
 */
exports.deleteAllRead = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const count = await Notification.deleteAllRead(userId);
    
    logger.info(`✅ ${count} notifications lues supprimées pour user ${userId}`);
    
    res.status(200).json(
      successResponse({ count }, `${count} notification(s) supprimée(s)`)
    );
    
  } catch (error) {
    logger.error('Erreur deleteAllRead:', error);
    next(error);
  }
};

/**
 * Créer une notification système (Admin uniquement)
 * POST /api/notifications/system
 */
exports.createSystemNotification = async (req, res, next) => {
  try {
    const { user_id, title, content, link } = req.body;
    
    const notification = await Notification.createSystem(
      user_id,
      title,
      content,
      link
    );
    
    logger.info(`✅ Notification système créée pour user ${user_id}`);
    
    res.status(201).json(
      successResponse(notification, 'Notification créée avec succès')
    );
    
  } catch (error) {
    logger.error('Erreur createSystemNotification:', error);
    next(error);
  }
};

/**
 * Nettoyer les notifications expirées (Tâche planifiée)
 * DELETE /api/notifications/cleanup
 */
exports.cleanupExpired = async (req, res, next) => {
  try {
    const count = await Notification.cleanExpired();
    
    logger.info(`✅ ${count} notifications expirées nettoyées`);
    
    res.status(200).json(
      successResponse({ count }, `${count} notification(s) expirée(s) supprimée(s)`)
    );
    
  } catch (error) {
    logger.error('Erreur cleanupExpired:', error);
    next(error);
  }
};