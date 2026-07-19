import Layout from '../components/layout/Layout';
import FileUpload from '../components/FileUpload';

export default function UploadData() {
  return (
    <Layout title="Data Management" subtitle="Upload and manage your datasets">
      <div className="max-w-3xl mx-auto mt-8">
        <FileUpload onUploadSuccess={() => {}} />
      </div>
    </Layout>
  );
}
