/* eslint-disable consistent-return */
/* eslint-disable operator-linebreak */
/* eslint-disable indent */
import { ReactNode, useEffect, useState } from 'react';
import {
  Modal,
  message,
  Pagination,
  Upload,
  Checkbox,
  Divider,
  Empty,
  Button
} from 'antd';
import _, { uniqBy } from 'lodash';
import { IVault } from 'src/interfaces';
import {
  LoadingOutlined,
  CameraOutlined,
  PlayCircleOutlined
} from '@ant-design/icons';
import { getGlobalConfig } from '@services/config';
import { authService } from '@services/auth.service';
import { vaultService } from '../../services/vault.service';
import styles from './vault.module.scss';

interface IProps {
  accept?: string;
  action?: string;
  onSubmit: Function;
  multiple?: boolean; // 'single' | 'multiple';
  vaultType?: string; // photo | video
  btnLabel?: ReactNode;
  options?: any;
  disabled?: boolean;
  vaultExisted?: any;
  needDefaultOpen?: boolean;
  reset?: number;
}

function UploadFilesModal({
  action,
  accept,
  onSubmit,
  multiple,
  vaultType,
  btnLabel,
  options,
  disabled,
  vaultExisted,
  needDefaultOpen,
  reset
}: IProps) {
  const [pagination, setPagination] = useState({ current: 1, pageSize: 12, total: 0 });
  const [vaults, setVaults] = useState<IVault[]>([] as any);
  const [loading, setLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [openModal, setOpenModal] = useState(needDefaultOpen || false);

  const getVaults = async () => {
    try {
      setLoading(true);
      const { data } = await vaultService.search({
        type: vaultType || '',
        limit: pagination.pageSize,
        offset: (pagination.current - 1) * pagination.pageSize
      });
      setVaults(data.data);
      setPagination({ ...pagination, total: data.total });
    } catch (error) {
      const e = await error;
      message.error(e?.message || 'Something went wrong, please try again!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    openModal && getVaults();
  }, [pagination.current, openModal]);

  useEffect(() => {
    if (vaultExisted) {
      const fileSelected = [
        { ...vaultExisted, _id: vaultExisted.fileId, url: vaultExisted.fileUrl }
      ];
      setSelectedItems([...fileSelected]);
      onSubmit([...fileSelected]);
    }
  }, [vaultExisted]);

  useEffect(() => {
    setOpenModal(needDefaultOpen);
  }, [needDefaultOpen]);

  useEffect(() => {
    setSelectedItems([]);
    setUploadFiles([]);
  }, [reset]);

  const handleSelect = (item: IVault) => {
    const data = { ...item, url: item.fileUrl, _id: item.fileId };
    const isSelected = !!selectedItems.find(
      (i) => `${i?._id}` === `${data._id}`
    );
    switch (multiple) {
      case false:
        if (isSelected) {
          setSelectedItems([]);
        } else {
          setSelectedItems([data]);
        }
        break;
      case true:
        if (isSelected) {
          const result = selectedItems.filter(
            (i) => `${i?._id}` !== `${data._id}`
          );
          setSelectedItems(result);
          break;
        } else {
          setSelectedItems(
            uniqBy([...selectedItems, ...[data]], (i) => i?._id || i?.uid)
          );
        }

        break;
      default:
    }
  };

  const handleCancel = () => {
    setSelectedItems([]);
    setOpenModal(false);
  };

  const handlePageChange = (page, pageSize) => {
    setPagination({ ...pagination, current: page, pageSize });
  };

  const handleSubmit = () => {
    onSubmit(selectedItems);
    setOpenModal(false);
  };

  const beforeUpload = (file, files) => {
    try {
      const config = getGlobalConfig();
      const isLt5M =
        file.size / 1024 / 1024 <
        (options?.maxFileSize || config.NEXT_PUBLIC_MAX_SIZE_IMAGE || 5);
      if (!isLt5M) {
        // eslint-disable-next-line no-nested-ternary
        const fileType = accept?.includes('image')
          ? 'Image'
          : accept?.includes('video')
            ? 'Video'
            : 'File';
        message.error(
          `${fileType} is too large please provide a file ${options?.maxFileSize || config.NEXT_PUBLIC_MAX_SIZE_IMAGE || 5
          }MB or below`
        );
        return false;
      }
      const _file = _.uniqBy([...selectedItems, file], (i) => i.name || i?.uid || i?._id);
      setSelectedItems((prev) => {
        const newFiles = [...prev, file];
        const _files = uniqBy(newFiles, (item) => item.name || item?.uid || item?._id);
        return _files;
      });
      setUploadFiles(_file);
      return true;
    } catch (error) {
      const e = error;
      message.error(e?.message || 'Something went wrong, please try again!');
    }
  };

  const handelRemove = (file) => {
    const _uploaded = uploadFiles.filter((item) => item.uid !== file.uid);
    const _selected = selectedItems.filter((item) => item.uid !== file.uid);
    setUploadFiles(_uploaded);
    setSelectedItems(_selected);
    return true;
  };

  const uploadProps = {
    accept,
    name: options.fieldName || 'file',
    listType: 'picture-card',
    showUploadList: {
      showPreviewIcon: false,
      showRemoveIcon: true,
      showDownloadIcon: false
    },
    fileList: uploadFiles,
    action,
    beforeUpload: beforeUpload.bind(this),
    onRemove: handelRemove.bind(this),
    headers: {
      authorization: authService.getToken()
    },
    multiple,
    disabled
  } as any;

  if (!action) {
    uploadProps.customRequest = () => false;
  }

  return (
    <>
      <div
        aria-hidden
        onClick={() => !disabled && setOpenModal(true)}
      >
        {btnLabel}
      </div>
      {openModal && (
        <Modal
          title={null}
          open={openModal}
          onOk={handleSubmit}
          onCancel={handleCancel}
          width={990}
          destroyOnClose
        >
          <div>
            <Upload
              className={styles['vault-upload']}
              {...uploadProps}
            >
              {loading ? <LoadingOutlined /> : <CameraOutlined />}
            </Upload>
          </div>
          <Divider>Upload new or select from the gallery below</Divider>
          {vaults.length > 0 && (
            <div className={styles['vault-grid-items']}>
              {vaults.map((item: IVault) => (
                <div
                  key={item?._id}
                  className={styles['item-vault']}
                  aria-hidden
                  onClick={() => handleSelect(item)}
                >
                  <img
                    src={
                      item?.type === 'photo'
                        ? item.fileUrl
                        : item?.thumbnails && item?.thumbnails[0]
                    }
                    alt="img"
                    className={styles['item-vault-image']}
                  />
                  {item?.type === 'video' && (
                    <span className={styles['play-icon']}>
                      <PlayCircleOutlined />
                    </span>
                  )}
                  <Checkbox
                    className={styles['item-vault-checkbox']}
                    checked={
                      !!selectedItems.find(
                        (i) => `${i._id}` === `${item.fileId}`
                      )
                    }
                  />
                </div>
              ))}
            </div>
          )}
          {!loading && !pagination.total && <Empty />}
          {pagination.total > pagination.pageSize && (
            <Pagination
              current={pagination.current}
              pageSize={pagination.pageSize}
              total={pagination.total}
              onChange={handlePageChange}
            />
          )}
        </Modal>
      )}
    </>
  );
}

UploadFilesModal.defaultProps = {
  action: null,
  accept: 'image/*',
  multiple: false,
  vaultType: '',
  btnLabel: 'Upload',
  options: {},
  disabled: false,
  vaultExisted: null
};

export default UploadFilesModal;
