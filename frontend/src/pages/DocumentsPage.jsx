import React, { useState, useEffect, useRef } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import api from '../services/api';
import ChunkModal from '../components/ChunkModal';
import { 
  UploadCloud, 
  FileText, 
  Trash2, 
  RotateCw, 
  Eye, 
  AlertCircle, 
  CheckCircle2, 
  Clock,
  Search
} from 'lucide-react';

export default function DocumentsPage() {
  const { activeWorkspace } = useWorkspace();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef(null);

  const fetchDocuments = async () => {
    if (!activeWorkspace) return;
    try {
      const res = await api.get(`/documents?workspace_id=${activeWorkspace.id}`);
      setDocuments(res.data.documents);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
    // Poll every 4 seconds if any document is processing
    const interval = setInterval(() => {
      const hasProcessing = documents.some((d) => d.status === 'PROCESSING' || d.status === 'PENDING');
      if (hasProcessing) {
        fetchDocuments();
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [activeWorkspace]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeWorkspace) return;

    setUploadError('');
    setUploading(true);

    const formData = new FormData();
    formData.append('workspace_id', activeWorkspace.id);
    formData.append('file', file);

    try {
      await api.post('/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await fetchDocuments();
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setUploadError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId) => {
    if (!window.confirm('Are you sure you want to delete this document and its vector chunks?')) return;
    try {
      await api.delete(`/documents/${docId}`);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      alert('Failed to delete document');
    }
  };

  const handleReprocess = async (docId) => {
    try {
      await api.post(`/documents/${docId}/reprocess`);
      await fetchDocuments();
    } catch (err) {
      alert('Failed to reprocess document');
    }
  };

  const filteredDocs = documents.filter((d) =>
    d.filename.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Enterprise Documents</h1>
        <p className="text-sm text-slate-500 mt-1">
          Upload PDFs, DOCX, and TXT files for semantic chunking, dense vector embeddings, and hybrid retrieval.
        </p>
      </div>

      {/* Upload Zone */}
      <div className="bg-white border-2 border-dashed border-slate-300 hover:border-brand-500 rounded-2xl p-8 text-center transition-all shadow-sm">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt,.md"
          onChange={handleFileUpload}
          className="hidden"
          id="doc-upload"
          disabled={uploading}
        />
        <label htmlFor="doc-upload" className="cursor-pointer flex flex-col items-center">
          <div className="w-12 h-12 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            {uploading ? 'Uploading & parsing document...' : 'Click to upload or drag company documents here'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Supports PDF, DOCX, and TXT up to 25MB. Text is parsed into 1000-char chunks with pgvector embeddings.
          </p>
        </label>

        {uploadError && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 text-red-700 text-xs inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Search bar */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/50">
          <div className="relative w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <button
            onClick={fetchDocuments}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors"
            title="Refresh documents"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Document</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">Chunks</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Uploaded</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400">
                    No documents uploaded yet.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate max-w-xs" title={doc.filename}>{doc.filename}</span>
                    </td>
                    <td className="py-3 px-4 uppercase font-semibold text-slate-500">
                      {doc.file_type}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {(doc.file_size / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-semibold">
                      {doc.chunk_count}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium ${
                          doc.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : doc.status === 'PROCESSING'
                            ? 'bg-blue-100 text-blue-800'
                            : doc.status === 'FAILED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {doc.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
                        {doc.status === 'PROCESSING' && <RotateCw className="w-3 h-3 animate-spin" />}
                        {doc.status === 'FAILED' && <AlertCircle className="w-3 h-3" />}
                        {doc.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {new Date(doc.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedDoc(doc)}
                        className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded"
                        title="Inspect Chunks"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleReprocess(doc.id)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                        title="Reprocess Document"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(doc.id)}
                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                        title="Delete Document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Chunk Modal */}
      {selectedDoc && (
        <ChunkModal document={selectedDoc} onClose={() => setSelectedDoc(null)} />
      )}
    </div>
  );
}
