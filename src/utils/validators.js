/**
 * ============================================
 * VALIDATEURS PERSONNALISÉS
 * ============================================
 */

/**
 * Valider un matricule UNZ
 * Format: N20240020221 (étudiant) ou ENS202001 (enseignant)
 */
function isValidMatricule(matricule) {
  if (!matricule) return false;
  
  // Étudiant: N suivi de 11 chiffres
  const studentPattern = /^N\d{11}$/;
  
  // Enseignant: ENS suivi de 6 chiffres
  const teacherPattern = /^ENS\d{6}$/;
  
  return studentPattern.test(matricule) || teacherPattern.test(matricule);
}

/**
 * Valider un email UNZ
 */
function isValidUnzEmail(email) {
  if (!email) return false;
  
  const emailPattern = /^[a-zA-Z0-9._-]+@(gmail\.com|unz\.bf)$/;
  return emailPattern.test(email);
}

/**
 * Valider un email générique
 */
function isValidEmail(email) {
  if (!email) return false;
  
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(email);
}

/**
 * Valider un nom de canal
 * Doit commencer par une lettre, peut contenir lettres, chiffres, tirets
 */
function isValidChannelName(name) {
  if (!name) return false;
  
  const channelPattern = /^[a-z][a-z0-9-]{2,49}$/;
  return channelPattern.test(name);
}

/**
 * Valider un slug
 */
function isValidSlug(slug) {
  if (!slug) return false;
  
  const slugPattern = /^[a-z0-9-]+$/;
  return slugPattern.test(slug);
}

/**
 * Valider un numéro de téléphone burkinabé
 */
function isValidPhoneBF(phone) {
  if (!phone) return false;
  
  // Format: +226 XX XX XX XX ou 226XXXXXXXX ou XXXXXXXX
  const phonePattern = /^(\+226|226)?[567]\d{7}$/;
  return phonePattern.test(phone.replace(/\s/g, ''));
}

/**
 * Valider une URL
 */
function isValidURL(url) {
  if (!url) return false;
  
  try {
    new URL(url);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Valider une date
 */
function isValidDate(dateString) {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date);
}

/**
 * Valider un type de fichier
 */
function isValidFileType(mimetype, allowedTypes) {
  if (!mimetype || !allowedTypes) return false;
  
  const allowed = allowedTypes.split(',').map(t => t.trim());
  return allowed.includes(mimetype);
}

/**
 * Valider la taille d'un fichier
 */
function isValidFileSize(size, maxSize) {
  if (!size || !maxSize) return false;
  return size <= maxSize;
}

/**
 * Sanitize une chaîne (enlever HTML/scripts)
 */
function sanitizeString(str) {
  if (!str) return '';
  
  return str
    .replace(/<script[^>]*>.*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

/**
 * Valider un identifiant (ID)
 */
function isValidId(id) {
  return Number.isInteger(parseInt(id)) && parseInt(id) > 0;
}

/**
 * Valider une UFR
 */
function isValidUFR(ufr) {
  const validUFRs = ['ST', 'SEG', 'LSH'];
  return validUFRs.includes(ufr);
}

/**
 * Valider un niveau
 */
function isValidNiveau(niveau) {
  const validNiveaux = ['L1', 'L2', 'L3', 'M1', 'M2'];
  return validNiveaux.includes(niveau);
}

/**
 * Valider un rôle utilisateur
 */
function isValidRole(role) {
  const validRoles = ['student', 'teacher', 'admin'];
  return validRoles.includes(role);
}

/**
 * Valider un type de message
 */
function isValidMessageType(type) {
  const validTypes = ['text', 'file', 'image', 'video', 'system'];
  return validTypes.includes(type);
}

/**
 * Valider un statut utilisateur
 */
function isValidUserStatus(status) {
  const validStatuses = ['online', 'offline', 'away', 'busy'];
  return validStatuses.includes(status);
}

module.exports = {
  isValidMatricule,
  isValidUnzEmail,
  isValidEmail,
  isValidChannelName,
  isValidSlug,
  isValidPhoneBF,
  isValidURL,
  isValidDate,
  isValidFileType,
  isValidFileSize,
  sanitizeString,
  isValidId,
  isValidUFR,
  isValidNiveau,
  isValidRole,
  isValidMessageType,
  isValidUserStatus
};