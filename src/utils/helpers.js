/**
 * ============================================
 * FONCTIONS UTILITAIRES
 * ============================================
 */

const { format, formatDistance, formatRelative } = require('date-fns');
const { fr } = require('date-fns/locale');

/**
 * Générer un slug à partir d'un texte
 */
function generateSlug(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Enlever les accents
    .replace(/[^\w\s-]/g, '') // Enlever caractères spéciaux
    .replace(/\s+/g, '-') // Remplacer espaces par tirets
    .replace(/-+/g, '-') // Remplacer multiples tirets par un seul
    .trim();
}

/**
 * Formater une date
 */
function formatDate(date, formatStr = 'dd/MM/yyyy HH:mm') {
  return format(new Date(date), formatStr, { locale: fr });
}

/**
 * Obtenir la distance entre deux dates
 */
function getTimeAgo(date) {
  return formatDistance(new Date(date), new Date(), {
    addSuffix: true,
    locale: fr
  });
}

/**
 * Formater une date relative
 */
function formatRelativeDate(date) {
  return formatRelative(new Date(date), new Date(), { locale: fr });
}

/**
 * Générer un identifiant unique
 */
function generateUniqueId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Pagination helper
 */
function paginate(page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  return {
    limit: parseInt(limit),
    offset: parseInt(offset),
    page: parseInt(page)
  };
}

/**
 * Calculer le nombre de pages
 */
function calculateTotalPages(totalItems, itemsPerPage) {
  return Math.ceil(totalItems / itemsPerPage);
}

/**
 * Tronquer un texte
 */
function truncate(text, maxLength = 100, suffix = '...') {
  if (!text || text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength - suffix.length) + suffix;
}

/**
 * Capitaliser la première lettre
 */
function capitalize(text) {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

/**
 * Capitaliser chaque mot
 */
function capitalizeWords(text) {
  if (!text) return '';
  return text
    .split(' ')
    .map(word => capitalize(word))
    .join(' ');
}

/**
 * Formater un nombre de bytes
 */
function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Générer un code aléatoire
 */
function generateRandomCode(length = 6) {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = '';
  
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return code;
}

/**
 * Extraire les mentions d'un texte (@username)
 */
function extractMentions(text) {
  const mentionPattern = /@(\w+)/g;
  const mentions = [];
  let match;
  
  while ((match = mentionPattern.exec(text)) !== null) {
    mentions.push(match[1]);
  }
  
  return [...new Set(mentions)]; // Retirer les doublons
}

/**
 * Formater un nom complet
 */
function formatFullName(nom, prenom) {
  if (!nom && !prenom) return '';
  if (!nom) return capitalize(prenom);
  if (!prenom) return nom.toUpperCase();
  
  return `${capitalize(prenom)} ${nom.toUpperCase()}`;
}

/**
 * Vérifier si une chaîne est vide ou null
 */
function isEmpty(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim().length === 0) ||
    (Array.isArray(value) && value.length === 0) ||
    (typeof value === 'object' && Object.keys(value).length === 0)
  );
}

/**
 * Deep clone d'un objet
 */
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Attendre un certain temps (pour tests)
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Générer une couleur aléatoire (pour avatars)
 */
function generateRandomColor() {
  const colors = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
    '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1'
  ];
  
  return colors[Math.floor(Math.random() * colors.length)];
}

/**
 * Obtenir les initiales d'un nom
 */
function getInitials(name) {
  if (!name) return '??';
  
  const parts = name.trim().split(' ');
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Réponse API standard
 */
function successResponse(data, message = 'Succès') {
  return {
    success: true,
    message,
    data
  };
}

/**
 * Réponse d'erreur API standard
 */
function errorResponse(message, errors = null) {
  const response = {
    success: false,
    message
  };
  
  if (errors) {
    response.errors = errors;
  }
  
  return response;
}

module.exports = {
  generateSlug,
  formatDate,
  getTimeAgo,
  formatRelativeDate,
  generateUniqueId,
  paginate,
  calculateTotalPages,
  truncate,
  capitalize,
  capitalizeWords,
  formatBytes,
  generateRandomCode,
  extractMentions,
  formatFullName,
  isEmpty,
  deepClone,
  sleep,
  generateRandomColor,
  getInitials,
  successResponse,
  errorResponse
};