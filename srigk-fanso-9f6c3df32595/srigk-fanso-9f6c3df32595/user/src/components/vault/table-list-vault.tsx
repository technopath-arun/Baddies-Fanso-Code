import {
  Table, Button, Dropdown, Menu
} from 'antd';
import {
  FileImageOutlined, VideoCameraOutlined, DeleteOutlined, FireOutlined, DownOutlined, MessageOutlined
} from '@ant-design/icons';
import { formatDate } from 'src/lib';
import { IVault } from '@interfaces/vaut';
import Link from 'next/link';

interface IProps {
  vaults: IVault[];
  searching: boolean;
  total: number;
  pageSize: number;
  onChange: Function;
  onDelete: Function;
}

function TableListVault({
  vaults,
  searching,
  total,
  pageSize,
  onChange,
  onDelete
}: IProps) {
  const columns = [
    {
      title: 'Vault Type',
      key: 'id',
      render: (record: any) => (
        <>
          {/* eslint-disable-next-line react/destructuring-assignment */}
          {(record.type === 'photo' || record.type === 'image') && (
            <span>
              <FileImageOutlined />
              {' '}
            </span>
          )}
          {/* eslint-disable-next-line react/destructuring-assignment */}
          {record.type === 'video' && (
            <span>
              <VideoCameraOutlined />
            </span>
          )}
        </>
      )

    },
    {
      title: 'Thumbnail',
      dataIndex: 'thumbnail',
      render(data, record) {
        const url = (record?.thumbnails && record?.thumbnails[0]) || '/static/no-image.jpg';
        return <img alt="" src={url} style={{ width: 70, height: 70, objectFit: 'cover' }} />;
      }
    },
    {
      title: 'Updated On',
      key: 'updatedAt',
      dataIndex: 'updatedAt',
      render: (updatedAt: Date) => <span>{formatDate(updatedAt)}</span>,
      sorter: true
    },
    {
      title: 'Send to',
      dataIndex: '_id',
      render(data, record) {
        return (
          <Dropdown
            overlay={(
              <Menu>
                <Menu.Item key="feed">
                  <Link
                    href={
                      {
                        pathname: '/creator/my-post/create',
                        query: { type: record?.type, vaultId: record?._id }
                      }
                    }
                  >
                    <span>
                      <FireOutlined />
                      {' '}
                      Feed
                    </span>
                  </Link>
                </Menu.Item>
                <Menu.Item key="messages">
                  <Link
                    href={{
                      pathname: '/messages',
                      query: { type: record?.type, vaultId: record?._id }
                    }}
                  >
                    <span>
                      <MessageOutlined />
                      {' '}
                      Message
                    </span>
                  </Link>
                </Menu.Item>
              </Menu>
            )}
          >
            <Button>
              Actions
              {' '}
              <DownOutlined />
            </Button>
          </Dropdown>
        );
      }
    },
    {
      title: 'Action',
      key: 'details',
      render: (record) => (
        <Button
          key="status"
          className="danger"
          onClick={() => onDelete(record._id)}
        >
          <DeleteOutlined />
        </Button>
      )
    }
  ];

  return (
    <Table
      dataSource={vaults}
      columns={columns}
      className="table"
      pagination={{
        total,
        pageSize
      }}
      rowKey="_id"
      showSorterTooltip={false}
      loading={searching}
      onChange={onChange.bind(this)}
    />
  );
}
TableListVault.defaultProps = {};
export default TableListVault;
