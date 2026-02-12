/* eslint-disable no-await-in-loop */
import {
  useEffect, useState, useCallback, useReducer
} from 'react';
import {
  PlayCircleOutlined,
  PlusOutlined,
  DeleteOutlined
} from '@ant-design/icons';
import {
  Progress, Button, Upload, Tooltip, message
} from 'antd';
import { useRouter } from 'next/router';
import { vaultService } from '@services/vault.service';
import { showError } from '@lib/utils';
import UploadFilesModal from '@components/vault/upload-files-modal';
import { uniqBy } from 'lodash';
import styles from './MessageUploadMedia.module.scss';

interface IProps {
  type: string;
  onFilesSelected: Function;
}

export function MessageUploadList({ type, onFilesSelected }: IProps) {
  const [files, setFiles] = useState([]);
  const [_, forceUpdate] = useReducer((x) => x + 1, 0);
  const router = useRouter();
  const [existedVault, setVault] = useState(null);

  const onBeforeUpload = async (vaultFiles) => {
    const _files = await Promise.all(vaultFiles.map((f) => {
      const newFile = f;
      if (newFile.type.includes('image') && !newFile._id) {
        newFile.url = URL.createObjectURL(newFile);
      }
      if (newFile.type.includes('video') && !newFile._id) {
        handleLoadPreviewVideo(newFile);
      }
      return newFile;
    }));
    if (type === 'photo') {
      setFiles(uniqBy([...files, ..._files], (f) => (f?._id || f?.uid)));
      onFilesSelected(uniqBy([...files, ..._files], (f) => (f?._id || f?.uid)));
    }
    if (type === 'video') {
      setFiles(_files);
      onFilesSelected(_files);
    }
  };

  const handleLoadPreviewVideo = (file) => {
    const video = document.createElement('video');
    const blobUrl = URL.createObjectURL(file);
    video.src = blobUrl;
    file.url = blobUrl;
    // Load video in Safari / IE11
    video.muted = true;
    video.playsInline = true;

    video.addEventListener('loadeddata', () => {
      setTimeout(() => {
        video.currentTime = 0;
      }, 1000);
    });

    video.addEventListener('seeked', () => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      canvas.width = 500;
      canvas.height = 500;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      // eslint-disable-next-line no-param-reassign
      file.thumbnail = canvas.toDataURL();
      forceUpdate();
    });
  };

  const onRemove = (file) => {
    setFiles(files.filter((f) => f?._id !== file?._id || f?.uid !== file?.uid));
    onFilesSelected(files.filter((f) => f?._id !== file?._id || f?.uid !== file?.uid));
  };

  useEffect(() => {
    setFiles([]);
    onFilesSelected([]);
  }, [type]);

  const getVault = async () => {
    if (!router.query.vaultId) return;
    try {
      const resp = await vaultService.findOne(`${router.query.vaultId}`);
      setVault(resp.data);
    } catch (e) {
      showError(e);
    }
  };

  useEffect(() => {
    getVault();
  }, []);

  return (
    <div
      className={`${styles['f-upload-list']} ${styles['message-upload-list']}`}
    >
      <div className={styles['list-files']}>
        {files.map((file) => (
          <div className={styles['f-upload-item']} key={file._id || file.uid}>
            {/* eslint-disable-next-line no-nested-ternary */}
            {file.type.includes('image') ? (
              <span
                className={styles['f-upload-thumb']}
                style={{
                  backgroundImage: `url(${file?.thumbnail || file?.url || '/leaf.jpg'})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              />
            ) : file.type.includes('video') ? (
              <span
                style={{
                  backgroundImage: `url(${file?.thumbnail || (file?.thumbnails && file?.thumbnails[0]) || '/leaf.jpg'})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
                className={styles['f-thumb-vid']}
              >
                <PlayCircleOutlined />
              </span>
            ) : (
              <span
                className={styles['f-upload-thumb']}
                style={{
                  backgroundImage: `url(${'/leaf.jpg'})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              />
            )}
            <div className={styles['desc-video-upload']}>
              <div className={styles['f-upload-name']}>
                <Tooltip title={file?.name}>{file?.name}</Tooltip>
              </div>
              <div className={styles['f-upload-size']}>
                {((file?.size || 0) / (1024 * 1024)).toFixed(2)}
                {' '}
                MB
              </div>
            </div>

            {file.status !== 'uploading' && (
              <span className={styles['f-remove']}>
                <Button type="primary" onClick={() => onRemove(file)}>
                  <DeleteOutlined />
                </Button>
              </span>
            )}
            {file.percent && <Progress percent={Math.round(file?.percent)} />}
          </div>
        ))}
        {((type === 'photo' && files.length < 12) || (type === 'video' && !files.length)) && (
          <div className={styles['add-more']}>
            <UploadFilesModal
              accept={type === 'video' ? 'video/*' : 'image/*'}
              onSubmit={onBeforeUpload}
              multiple={type === 'photo'}
              btnLabel={type === 'photo' ? (
                <Button className="ant-btn ant-btn-primary">
                  <PlusOutlined />
                  &nbsp;Upload Photos
                </Button>
              ) : (
                <Button className="ant-btn ant-btn-primary">
                  <PlusOutlined />
                  &nbsp;Upload Video
                </Button>
              )}
              vaultType={type === 'photo' ? 'image' : 'video'}
              vaultExisted={existedVault}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default MessageUploadList;
