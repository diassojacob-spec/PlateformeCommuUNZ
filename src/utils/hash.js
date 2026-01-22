/**
 * ============================================
 * HASHAGE ET VÉRIFICATION MOTS DE PASSE
 * ============================================
 */

const bcrypt = require('bcryptjs');
const logger = require('./logger');

const SALT_ROUNDS = 10;

/**
 * Hasher un mot de passe
 */
async function hashPassword(password) {
  try {
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    const hashed = await bcrypt.hash(password, salt);
    
    logger.debug('🔒 Mot de passe hashé');
    return hashed;
  } catch (error) {
    logger.error('❌ Erreur hashage mot de passe:', error);
    throw new Error('Erreur lors du hashage du mot de passe');
  }
}

/**
 * Comparer un mot de passe avec son hash
 */
async function comparePassword(password, hashedPassword) {
  try {
    const isMatch = await bcrypt.compare(password, hashedPassword);
    
    if (isMatch) {
      logger.debug('✅ Mot de passe correct');
    } else {
      logger.debug('❌ Mot de passe incorrect');
    }
    
    return isMatch;
  } catch (error) {
    logger.error('❌ Erreur comparaison mot de passe:', error);
    throw new Error('Erreur lors de la vérification du mot de passe');
  }
}

/**
 * Vérifier la force d'un mot de passe
 */
function validatePasswordStrength(password) {
  const minLength = 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  
  const errors = [];
  
  if (password.length < minLength) {
    errors.push(`Le mot de passe doit contenir au moins ${minLength} caractères`);
  }
  
  if (!hasUpperCase) {
    errors.push('Le mot de passe doit contenir au moins une majuscule');
  }
  
  if (!hasLowerCase) {
    errors.push('Le mot de passe doit contenir au moins une minuscule');
  }
  
  if (!hasNumbers) {
    errors.push('Le mot de passe doit contenir au moins un chiffre');
  }
  
  // Optionnel : caractère spécial
  // if (!hasSpecialChar) {
  //   errors.push('Le mot de passe doit contenir au moins un caractère spécial');
  // }
  
  return {
    isValid: errors.length === 0,
    errors,
    strength: calculatePasswordStrength(password)
  };
}

/**
 * Calculer la force du mot de passe (0-100)
 */
function calculatePasswordStrength(password) {
  let strength = 0;
  
  // Longueur
  if (password.length >= 8) strength += 20;
  if (password.length >= 12) strength += 10;
  if (password.length >= 16) strength += 10;
  
  // Complexité
  if (/[a-z]/.test(password)) strength += 15;
  if (/[A-Z]/.test(password)) strength += 15;
  if (/\d/.test(password)) strength += 15;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) strength += 15;
  
  return Math.min(strength, 100);
}

module.exports = {
  hashPassword,
  comparePassword,
  validatePasswordStrength,
  calculatePasswordStrength
};