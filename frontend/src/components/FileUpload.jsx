import React, { useState, useRef } from 'react';
import api from '../lib/api';
import { UploadCloud, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

const FileUpload = ({ onUploadSuccess }) => {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('idle'); // idle, uploading, success, error
  const [message, setMessage] = useState('');
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setUploadStatus('idle');
      setMessage('');
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setUploadStatus('idle');
      setMessage('');
    }
  };

  const uploadFile = async () => {
    if (!file) return;

    setUploadStatus('uploading');
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post('/api/v1/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      if (response.data.success) {
        api.clearCache('/api/v1/datasets');
        setUploadStatus('success');
        setMessage(response.data.message || `Success! Processed the dataset.`);
        onUploadSuccess();
      } else {
        setUploadStatus('error');
        setMessage(response.data.message || 'Error processing file');
      }
    } catch (err) {
      setUploadStatus('error');
      setMessage(err.response?.data?.message || 'Server error occurred during upload.');
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 transition-all hover:shadow-md">
      <div className="flex flex-col md:flex-row items-center gap-8">
        
        {/* Dropzone */}
        <div 
          className={`flex-1 w-full border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-colors cursor-pointer
            ${isDragging ? 'border-brand-500 bg-brand-50' : 'border-gray-300 hover:border-brand-400 hover:bg-gray-50'}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept=".csv" 
            className="hidden" 
          />
          <div className="p-4 bg-brand-50 text-brand-600 rounded-full mb-4">
            <UploadCloud size={32} />
          </div>
          <h3 className="text-lg font-semibold text-gray-800 mb-1">Upload Sales Data</h3>
          <p className="text-sm text-gray-500 mb-4">Drag & drop your CSV file here or click to browse</p>
          
          {file && (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-lg text-sm text-gray-700 font-medium">
              <span>{file.name}</span>
              <span className="text-xs text-gray-500">({(file.size / 1024).toFixed(1)} KB)</span>
            </div>
          )}
        </div>

        {/* Actions & Status */}
        <div className="flex-1 w-full flex flex-col justify-center">
          <button
            onClick={uploadFile}
            disabled={!file || uploadStatus === 'uploading'}
            className="w-full md:w-auto px-8 py-3 bg-brand-600 hover:bg-brand-700 text-white font-medium rounded-xl transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {uploadStatus === 'uploading' && <Loader2 size={20} className="animate-spin" />}
            {uploadStatus === 'uploading' ? 'Processing...' : 'Upload & Process Data'}
          </button>

          {/* Status Messages */}
          {uploadStatus === 'success' && (
            <div className="mt-6 flex items-start gap-3 p-4 bg-green-50 text-green-700 rounded-xl">
              <CheckCircle size={20} className="shrink-0 mt-0.5" />
              <p className="text-sm font-medium">{message}</p>
            </div>
          )}
          
          {uploadStatus === 'error' && (
            <div className="mt-6 flex items-start gap-3 p-4 bg-red-50 text-red-700 rounded-xl">
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <p className="text-sm font-medium">{message}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileUpload;
