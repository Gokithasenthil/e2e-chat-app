// encryption.js
export const encryptMessage = (message) => {
  // Simple encryption (Base64) - for demo only
  return btoa(message);
};

export const decryptMessage = (encryptedMessage) => {
  return atob(encryptedMessage);
};
