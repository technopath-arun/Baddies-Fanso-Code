import { Express } from 'express';
import { createAlias, getExt, randomString } from './string.helper';

export const formatFileName = (file: Express.Multer.File) => {
  const ext = (
    getExt(file.originalname) || ''
  ).toLocaleLowerCase();
  // const orgName = StringHelper.getFileName(file.originalname, true);
  const randomText = randomString(12); // avoid duplicated name, we might check file name first?
  return (
    createAlias(`${randomText}`).toLocaleLowerCase()
    + ext
  );
};
