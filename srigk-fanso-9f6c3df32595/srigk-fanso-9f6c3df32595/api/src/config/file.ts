import { join } from 'path';

export default {
  publicDir: join(__dirname, '..', '..', 'public'),
  avatarDir: join(__dirname, '..', '..', 'public', 'avatars'),
  coverDir: join(__dirname, '..', '..', 'public', 'covers'),
  settingDir: join(__dirname, '..', '..', 'public', 'settings'),
  imageDir: join(__dirname, '..', '..', 'public', 'images'), // common images here
  documentDir: join(__dirname, '..', '..', 'public', 'documents'),
  videoDir: join(__dirname, '..', '..', 'public', 'videos'),
  messageDir: join(__dirname, '..', '..', 'public', 'messages'),
  // protected with auth and some permissions, will check via http-auth-module
  videoProtectedDir: join(
    __dirname,
    '..',
    '..',
    'public',
    'videos',
    'protected'
  ),
  feedDir: join(
    __dirname,
    '..',
    '..',
    'public',
    'feeds'
  ),
  // store performer photo here?
  photoDir: join(__dirname, '..', '..', 'public', 'photos'),
  digitalProductDir: join(
    __dirname,
    '..',
    '..',
    'public',
    'digital-products'
  ),
  messageFileDir: join(__dirname, '..', '..', 'public', 'message-files'),
  messageProtectedDir: join(
    __dirname,
    '..',
    '..',
    'public',
    'messages',
    'protected'
  )
};
