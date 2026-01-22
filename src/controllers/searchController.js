/**
 * ============================================
 * CONTRÔLEUR: RECHERCHE AVANCÉE
 * ============================================
 */

const User = require('../models/User');
const Channel = require('../models/Channel');
const Message = require('../models/Message');
const { successResponse, errorResponse } = require('../utils/helpers');
const { searchMessages, isElasticsearchAvailable } = require('../config/elasticsearch');
const logger = require('../utils/logger');

/**
 * Recherche globale (utilisateurs, canaux, messages)
 * GET /api/search?q=term&type=all
 */
exports.globalSearch = async (req, res, next) => {
  try {
    const { q, type = 'all' } = req.query;
    const limit = parseInt(req.query.limit) || 10;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json(
        errorResponse('Le terme de recherche doit contenir au moins 2 caractères')
      );
    }
    
    const searchTerm = q.trim();
    const results = {};
    
    // Rechercher dans les utilisateurs
    if (type === 'all' || type === 'users') {
      results.users = await User.search(searchTerm, limit);
    }
    
    // Rechercher dans les canaux
    if (type === 'all' || type === 'channels') {
      results.channels = await Channel.search(searchTerm, limit);
    }
    
    // Rechercher dans les messages (si Elasticsearch disponible)
    if (type === 'all' || type === 'messages') {
      const esAvailable = await isElasticsearchAvailable();
      
      if (esAvailable) {
        results.messages = await searchMessages(searchTerm, null, limit);
      } else {
        results.messages = [];
        results.note = 'Recherche Elasticsearch non disponible';
      }
    }
    
    res.status(200).json(
      successResponse({
        query: searchTerm,
        results,
        counts: {
          users: results.users?.length || 0,
          channels: results.channels?.length || 0,
          messages: results.messages?.length || 0
        }
      })
    );
    
  } catch (error) {
    logger.error('Erreur globalSearch:', error);
    next(error);
  }
};

/**
 * Rechercher des utilisateurs
 * GET /api/search/users?q=term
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
 * Rechercher des canaux
 * GET /api/search/channels?q=term
 */
exports.searchChannels = async (req, res, next) => {
  try {
    const { q } = req.query;
    const limit = parseInt(req.query.limit) || 20;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json(
        errorResponse('Le terme de recherche doit contenir au moins 2 caractères')
      );
    }
    
    const channels = await Channel.search(q.trim(), limit);
    
    res.status(200).json(
      successResponse({
        channels,
        count: channels.length
      })
    );
    
  } catch (error) {
    logger.error('Erreur searchChannels:', error);
    next(error);
  }
};

/**
 * Rechercher dans les messages (Elasticsearch)
 * GET /api/search/messages?q=term&channel_id=123
 */
exports.searchMessagesAdvanced = async (req, res, next) => {
  try {
    const { q, channel_id } = req.query;
    const limit = parseInt(req.query.limit) || 20;
    const userId = req.user.id;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json(
        errorResponse('Le terme de recherche doit contenir au moins 2 caractères')
      );
    }
    
    // Vérifier si Elasticsearch est disponible
    const esAvailable = await isElasticsearchAvailable();
    
    let messages = [];
    
    if (esAvailable) {
      // Recherche avec Elasticsearch
      messages = await searchMessages(
        q.trim(),
        channel_id ? parseInt(channel_id) : null,
        limit
      );
    } else {
      // Fallback : recherche PostgreSQL
      if (channel_id) {
        // Vérifier si l'utilisateur est membre du canal
        const Channel = require('../models/Channel');
        const isMember = await Channel.isMember(channel_id, userId);
        
        if (!isMember) {
          return res.status(403).json(
            errorResponse('Accès refusé')
          );
        }
        
        messages = await Message.search(channel_id, q.trim(), limit);
      }
    }
    
    res.status(200).json(
      successResponse({
        messages,
        count: messages.length,
        source: esAvailable ? 'elasticsearch' : 'postgresql'
      })
    );
    
  } catch (error) {
    logger.error('Erreur searchMessagesAdvanced:', error);
    next(error);
  }
};

/**
 * Rechercher par UFR
 * GET /api/search/ufr/:ufr?type=users|channels
 */
exports.searchByUFR = async (req, res, next) => {
  try {
    const { ufr } = req.params;
    const { type = 'all' } = req.query;
    const limit = parseInt(req.query.limit) || 50;
    
    const results = {};
    
    // Rechercher les utilisateurs de l'UFR
    if (type === 'all' || type === 'users') {
      results.users = await User.findByUFR(ufr.toUpperCase(), limit);
    }
    
    // Rechercher les canaux de l'UFR
    if (type === 'all' || type === 'channels') {
      const allChannels = await Channel.findAllPublic();
      results.channels = allChannels.filter(c => 
        c.name.toLowerCase().includes(ufr.toLowerCase()) ||
        c.description?.toLowerCase().includes(ufr.toLowerCase())
      );
    }
    
    res.status(200).json(
      successResponse({
        UFR: ufr.toUpperCase(),
        results,
        counts: {
          users: results.users?.length || 0,
          channels: results.channels?.length || 0
        }
      })
    );
    
  } catch (error) {
    logger.error('Erreur searchByUFR:', error);
    next(error);
  }
};

/**
 * Obtenir les suggestions de recherche
 * GET /api/search/suggestions?q=term
 */
exports.getSuggestions = async (req, res, next) => {
  try {
    const { q } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(200).json(
        successResponse({ suggestions: [] })
      );
    }
    
    const searchTerm = q.trim();
    const suggestions = [];
    
    // Suggestions d'utilisateurs (limité à 5)
    const users = await User.search(searchTerm, 5);
    users.forEach(user => {
      suggestions.push({
        type: 'user',
        id: user.id,
        label: user.nom_complet,
        sublabel: user.role,
        avatar: user.avatar_url
      });
    });
    
    // Suggestions de canaux (limité à 5)
    const channels = await Channel.search(searchTerm, 5);
    channels.forEach(channel => {
      suggestions.push({
        type: 'channel',
        id: channel.id,
        label: channel.name,
        sublabel: channel.category,
        icon: '📢'
      });
    });
    
    res.status(200).json(
      successResponse({
        query: searchTerm,
        suggestions
      })
    );
    
  } catch (error) {
    logger.error('Erreur getSuggestions:', error);
    next(error);
  }
};

/**
 * Recherche avancée avec filtres
 * POST /api/search/advanced
 */
exports.advancedSearch = async (req, res, next) => {
  try {
    const {
      query,
      filters = {},
      limit = 20,
      offset = 0
    } = req.body;
    
    if (!query || query.trim().length < 2) {
      return res.status(400).json(
        errorResponse('Le terme de recherche doit contenir au moins 2 caractères')
      );
    }
    
    const results = {};
    
    // Filtres disponibles: type, UFR, role, date_from, date_to, channel_id
    
    // Rechercher selon les filtres
    if (!filters.type || filters.type === 'users') {
      let users = await User.search(query.trim(), limit);
      
      // Appliquer les filtres
      if (filters.UFR) {
        users = users.filter(u => u.UFR === filters.UFR);
      }
      
      if (filters.role) {
        users = users.filter(u => u.role === filters.role);
      }
      
      results.users = users.slice(offset, offset + limit);
    }
    
    if (!filters.type || filters.type === 'channels') {
      let channels = await Channel.search(query.trim(), limit);
      
      // Appliquer les filtres
      if (filters.category) {
        channels = channels.filter(c => c.category === filters.category);
      }
      
      results.channels = channels.slice(offset, offset + limit);
    }
    
    if (!filters.type || filters.type === 'messages') {
      const esAvailable = await isElasticsearchAvailable();
      
      if (esAvailable) {
        results.messages = await searchMessages(
          query.trim(),
          filters.channel_id || null,
          limit
        );
      }
    }
    
    res.status(200).json(
      successResponse({
        query: query.trim(),
        filters,
        results,
        counts: {
          users: results.users?.length || 0,
          channels: results.channels?.length || 0,
          messages: results.messages?.length || 0
        }
      })
    );
    
  } catch (error) {
    logger.error('Erreur advancedSearch:', error);
    next(error);
  }
};