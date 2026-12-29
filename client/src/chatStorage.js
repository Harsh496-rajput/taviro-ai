// Persist text only; attachments remain in this session's memory.
export function serializableChats(chats) {
  return chats.map(chat => ({ ...chat, messages: chat.messages.filter(message => message && typeof message === 'object' && !Array.isArray(message)).map(({ imagePreview: _imagePreview, ...message }) => message) }));
}
export function clearLocalChats(storage, key) {
  if (key) storage.removeItem(key);
}
