import { Button, Upload, message } from 'antd';
import { useState } from 'react';
import { getGlobalConfig } from '@services/config';
import { vaultService } from '@services/vault.service';
import { UploadOutlined } from '@ant-design/icons';
import Router, { useRouter } from 'next/router';
import { showError } from '@lib/utils';
import _ from 'lodash';
import styles from './vault.module.scss';

function FormVault() {
  const router = useRouter();
  const [fileList, setFileList] = useState([]);
  const [uploading, setUploading] = useState(false);

  const beforeUpload = (file, files) => {
    const config = getGlobalConfig();
    if (file.type.includes('image')) {
      const valid = file.size / 1024 / 1024 < (config.NEXT_PUBLIC_MAX_SIZE_IMAGE || 5);
      if (!valid) {
        message.error(
          `Image ${file.name} must be smaller than ${config.NEXT_PUBLIC_MAX_SIZE_IMAGE || 5
          }MB!`
        );
        return false;
      }
    }
    if (file.type.includes('video')) {
      const valid = file.size / 1024 / 1024 < (config.NEXT_PUBLIC_MAX_SIZE_TEASER || 200);
      if (!valid) {
        message.error(
          `Video ${file.name} must be smaller than ${config.NEXT_PUBLIC_MAX_SIZE_TEASER || 200
          }MB!`
        );
        return false;
      }
    }

    setFileList((prev) => {
      const newFiles = [...prev, file];
      const _files = _.uniqBy(newFiles, (item) => item.name);
      return _files;
    });
    return true;
  };

  const onSubmit = async () => {
    try {
      setUploading(true);
      if (fileList.length === 0) {
        message.error('Missing file to upload');
        return;
      }
      await fileList.reduce(async (cb, fileItem) => {
        await cb;
        try {
          (fileItem.type.includes('image')
            ? await vaultService.uploadPhoto(fileItem, {}, () => { })
            : await vaultService.uploadVideo(fileItem, {}, () => { })) as any;
        } catch (e) {
          setUploading(false);
          message.error(`File ${fileItem.name} error!`);
        }
        return Promise.resolve();
      }, Promise.resolve());
      message.success('Your vault are processing!');
      Router.push('/creator/my-vault');
    } catch (error) {
      showError(error);
    } finally {
      setUploading(false);
    }
  };

  const onCancel = () => {
    router.push('/creator/my-vault');
  };

  const onRemove = (file) => {
    const newFileList = fileList.filter((item) => item.name !== file.name);
    setFileList(newFileList);
    URL.revokeObjectURL(file?.url);
  };

  return (
    <div className={styles['vault-form']}>
      <Upload
        className={styles['vault-upload']}
        accept="video/*,image/*"
        name="file"
        listType="picture"
        showUploadList={{
          showPreviewIcon: false,
          showRemoveIcon: true,
          showDownloadIcon: false
        }}
        beforeUpload={beforeUpload}
        multiple
        fileList={fileList}
      >
        <div className={styles['btn-upload']}>
          <UploadOutlined />
          Click to Upload
        </div>
      </Upload>
      <div className={styles['vault-form-footer']}>
        <Button
          loading={uploading}
          disabled={uploading}
          onClick={() => onCancel()}
          style={{ marginTop: 10 }}
        >
          Cancel
        </Button>
        <Button
          className="primary"
          htmlType="submit"
          loading={uploading}
          disabled={uploading}
          onClick={() => onSubmit()}
          style={{ marginTop: 10 }}
        >
          SUBMIT
        </Button>
      </div>
    </div>
  );
}

export default FormVault;
