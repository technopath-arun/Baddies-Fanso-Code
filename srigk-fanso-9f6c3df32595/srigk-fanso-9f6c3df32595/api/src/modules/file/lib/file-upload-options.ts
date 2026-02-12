import { UserDto } from 'src/modules/user/dtos';
import { S3ObjectCannelACL } from 'src/modules/file/constants';
import { ObjectId } from 'mongodb';

/**
 * @param storage Storage
 * @uploadImmediately Upload to Storage immediately
 * @acl Access Control List
 */
export interface IFileUploadOptions {
  uploader?: UserDto;
  convertMp4?: boolean;
  generateThumbnail?: boolean;
  // TODO - add option to replace image with thumbnail
  thumbnailSize?: {
    width: number;
    height: number;
  },
  refItem?: {
    itemId: ObjectId;
    itemType: string;
  };
  fileName?: string;
  destination?: string;
  server?: string;
  /**
   * flag to upload thumbnail immediately
   */
  uploadImmediately?: boolean;
  acl?: S3ObjectCannelACL;
}
