import Head from 'next/head';
import { useEffect, useState } from 'react';
import { message, Layout } from 'antd';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { IUIConfig, IVault } from 'src/interfaces/index';
import { PlusCircleOutlined } from '@ant-design/icons';
import { vaultService } from '@services/vault.service';
import TableListVault from '@components/vault/table-list-vault';
import SeoMetaHead from '@components/common/seo-meta-head';
import PageHeading from '@components/common/page-heading';

function VaultListing() {
  const ui: IUIConfig = useSelector((state: any) => state.ui);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 12, total: 0 });
  const [vaults, setVaults] = useState<IVault[]>([] as any);
  const [loading, setLoading] = useState(false);

  const getVaults = async () => {
    try {
      setLoading(true);
      const { data } = await vaultService.search({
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
    getVaults();
  }, [pagination.current]);

  const handleTableChange = (pag) => {
    const pager = { ...pagination };
    pager.current = pag.current;
    setPagination(pager);
  };
  const deleteVault = async (id) => {
    if (
      !window.confirm('All earnings related to this post will be refunded. Are you sure to remove it?')
    ) {
      return;
    }
    try {
      await vaultService.delete(id);
      message.success('Post deleted successfully');
      getVaults();
    } catch (e) {
      const err = (await Promise.resolve(e)) || {};
      message.error(err.message || 'Error occurred, please try again later');
    }
  };

  return (
    <>
      <SeoMetaHead pageTitle="My Vault" />
      <div className="main-container">
        <div className="page-heading" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <PageHeading title="My Vault" />
          <Link href="/creator/my-vault/create">
            <PlusCircleOutlined />
            {' '}
            New Vault
          </Link>
        </div>
        <TableListVault
          vaults={vaults}
          total={pagination.total}
          pageSize={pagination.pageSize}
          searching={loading}
          onChange={handleTableChange}
          onDelete={deleteVault}
        />
      </div>
    </>
  );
}

export default VaultListing;
