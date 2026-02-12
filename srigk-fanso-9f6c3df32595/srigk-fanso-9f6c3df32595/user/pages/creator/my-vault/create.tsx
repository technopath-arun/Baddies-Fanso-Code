import { FireOutlined } from '@ant-design/icons';
import PageHeading from '@components/common/page-heading';
import SeoMetaHead from '@components/common/seo-meta-head';
import FormVault from '@components/vault/vault-form';
import { IUIConfig } from '@interfaces/index';
import { useSelector } from 'react-redux';

function CreateVault() {
  const ui: IUIConfig = useSelector((state: any) => state.ui);
  return (
    <>
      <SeoMetaHead pageTitle="New Vault" />
      <div className="main-container">
        <div className="page-heading" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <PageHeading
            icon={<FireOutlined />}
            title="New Vault"
          />
        </div>
        <div className="main-container">
          <FormVault />
        </div>
      </div>
    </>
  );
}

export default CreateVault;
