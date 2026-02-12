export const REF_TYPE = {
  BANNER: 'banner',
  VIDEO: 'video',
  PERFORMER: 'performer',
  PHOTO: 'photo',
  PRODUCT: 'product',
  FEED: 'feed',
  MESSAGE: 'message',
  GIFT: 'gift',
  USER: 'user',
  VAULT: 'vault'
};

/* eslint-disable no-shadow */
export enum Storage {
  DiskStorage = 'diskStorage',
  MemoryStorage = 'memoryStorage',
  S3 = 's3'
}

export enum S3ObjectCannelACL {
  PublicRead = 'public-read',
  AuthenticatedRead = 'authenticated-read'
}
