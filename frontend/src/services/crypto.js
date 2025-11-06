import CryptoJS from 'crypto-js';

class CryptoService {
  /**
   * Generate AES key for symmetric encryption
   */
  generateAESKey() {
    const key = CryptoJS.lib.WordArray.random(32); // 256 bits
    return key.toString(CryptoJS.enc.Hex);
  }

  /**
   * Generate initialization vector
   */
  generateIV() {
    const iv = CryptoJS.lib.WordArray.random(16); // 128 bits
    return iv.toString(CryptoJS.enc.Hex);
  }

  /**
   * Encrypt message with AES-256
   */
  encryptMessage(message, key) {
    try {
      const iv = this.generateIV();
      
      // Convert key and IV to WordArray
      const keyWordArray = CryptoJS.enc.Hex.parse(key);
      const ivWordArray = CryptoJS.enc.Hex.parse(iv);

      // Encrypt
      const encrypted = CryptoJS.AES.encrypt(message, keyWordArray, {
        iv: ivWordArray,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });

      return {
        encryptedContent: encrypted.toString(),
        iv: iv
      };
    } catch (error) {
      console.error('Encryption error:', error);
      throw new Error('Failed to encrypt message');
    }
  }

  /**
   * Decrypt message with AES-256
   */
  decryptMessage(encryptedContent, key, iv) {
    try {
      // Convert key and IV to WordArray
      const keyWordArray = CryptoJS.enc.Hex.parse(key);
      const ivWordArray = CryptoJS.enc.Hex.parse(iv);

      // Decrypt
      const decrypted = CryptoJS.AES.decrypt(encryptedContent, keyWordArray, {
        iv: ivWordArray,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });

      return decrypted.toString(CryptoJS.enc.Utf8);
    } catch (error) {
      console.error('Decryption error:', error);
      throw new Error('Failed to decrypt message');
    }
  }

  /**
   * Hash data (for verification)
   */
  hash(data) {
    return CryptoJS.SHA256(data).toString();
  }

  /**
   * Generate random string
   */
  generateRandomString(length = 32) {
    const randomWords = CryptoJS.lib.WordArray.random(length);
    return randomWords.toString(CryptoJS.enc.Hex);
  }

  /**
   * Store encryption key securely in session storage
   */
  storeKey(userId, key) {
    const keyName = `chat_key_${userId}`;
    sessionStorage.setItem(keyName, key);
  }

  /**
   * Retrieve encryption key
   */
  getKey(userId) {
    const keyName = `chat_key_${userId}`;
    let key = sessionStorage.getItem(keyName);
    
    // Generate new key if doesn't exist
    if (!key) {
      key = this.generateAESKey();
      this.storeKey(userId, key);
    }
    
    return key;
  }

  /**
   * Remove encryption key
   */
  removeKey(userId) {
    const keyName = `chat_key_${userId}`;
    sessionStorage.removeItem(keyName);
  }

  /**
   * Clear all keys
   */
  clearAllKeys() {
    const keys = Object.keys(sessionStorage);
    keys.forEach(key => {
      if (key.startsWith('chat_key_')) {
        sessionStorage.removeItem(key);
      }
    });
  }
}

export default new CryptoService();