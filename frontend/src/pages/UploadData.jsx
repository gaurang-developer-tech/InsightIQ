import Layout from '../components/layout/Layout';
import FileUpload from '../components/FileUpload';
import SampleDatasetsPanel from '../components/SampleDatasetsPanel';

export default function UploadData() {
  return (
    <Layout title="Data Management" subtitle="Upload and manage your datasets">
      <div className="max-w-4xl mx-auto mt-6 space-y-8 pb-8">
        <FileUpload onUploadSuccess={() => {}} />
        <SampleDatasetsPanel />
      </div>
    </Layout>
  );
}
