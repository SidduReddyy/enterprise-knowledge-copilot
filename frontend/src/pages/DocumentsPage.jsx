import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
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
  Search,
  Check,
  FileCheck,
  Filter
} from 'lucide-react';

export default function DocumentsPage() {
  const { activeWorkspace } = useWorkspace();
  const { addToast } = useToast();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const fetchDocuments = useCallback(async () => {
    if (!activeWorkspace) return;
    try {
      const res = await api.get(`/documents?workspace_id=${activeWorkspace.id}`);
      setDocuments(res.data.documents || []);
    } catch (err) {
      console.error('Error fetching documents:', err);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    fetchDocuments();
    // Poll every 3 seconds if any document is processing or pending
    const interval = setInterval(() => {
      const hasProcessing = documents.some((d) => d.status === 'PROCESSING' || d.status === 'PENDING');
      if (hasProcessing) {
        fetchDocuments();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [activeWorkspace, documents, fetchDocuments]);

  const processFile = async (file) => {
    if (!file || !activeWorkspace) return;

    // Client-side file type validation
    const validExtensions = ['.pdf', '.docx', '.doc', '.txt', '.md'];
    const fileExt = '.' + file.name.split('.').pop().toLowerCase();
    if (!validExtensions.includes(fileExt)) {
      const err = `Unsupported file format "${fileExt}". Please upload PDF, DOCX, or TXT documents.`;
      setUploadError(err);
      addToast(err, 'error');
      return;
    }

    // Client-side file size validation (25 MB max)
    const maxSizeBytes = 25 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      const err = `File exceeds 25MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`;
      setUploadError(err);
      addToast(err, 'error');
      return;
    }

    setUploadError('');
    setUploading(true);
    addToast(`Uploading "${file.name}"... Ingestion started.`, 'info');

    const formData = new FormData();
    formData.append('workspace_id', activeWorkspace.id);
    formData.append('file', file);

    try {
      const res = await api.post('/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      addToast(`"${file.name}" uploaded. Processing chunks and embeddings...`, 'success');
      await fetchDocuments();
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to upload document.';
      setUploadError(msg);
      addToast(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  // Drag-and-drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleDelete = async (docId, filename) => {
    if (!window.confirm(`Are you sure you want to delete "${filename}" and its vector embeddings?`)) return;
    try {
      await api.delete(`/documents/${docId}`);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      addToast(`Document "${filename}" deleted.`, 'info');
    } catch (err) {
      addToast('Failed to delete document', 'error');
    }
  };

  const handleReprocess = async (docId, filename) => {
    try {
      await api.post(`/documents/${docId}/reprocess`);
      addToast(`Reprocessing triggered for "${filename}".`, 'info');
      await fetchDocuments();
    } catch (err) {
      addToast('Failed to reprocess document', 'error');
    }
  };

  const filteredDocs = documents.filter((d) =>
    d.filename.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Enterprise Document Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Secure multi-tenant repository. Ingested files undergo token-aware semantic chunking and pgvector embedding.
          </p>
        </div>
        <div className="text-xs text-slate-500 font-medium bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm flex items-center gap-2">
          <FileCheck className="w-4 h-4 text-emerald-600" />
          <span>{documents.filter((d) => d.status === 'COMPLETED').length} Active Documents Indexed</span>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`bg-white border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-200 shadow-sm relative ${
          isDragging
            ? 'border-brand-500 bg-brand-50/50 scale-[1.01]'
            : 'border-slate-300 hover:border-brand-400 bg-white'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt,.md"
          onChange={handleFileInputChange}
          className="hidden"
          id="doc-upload"
          disabled={uploading}
        />
        <label htmlFor="doc-upload" className="cursor-pointer flex flex-col items-center">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 transition-colors ${
              isDragging ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-600'
            }`}
          >
            <UploadCloud className="w-7 h-7" />
          </div>
          <p className="text-sm font-bold text-slate-800">
            {uploading ? (
              <span className="flex items-center gap-2 text-brand-600">
                <RotateCw className="w-4 h-4 animate-spin" /> Ingesting & embedding document chunks...
              </span>
            ) : isDragging ? (
              <span className="text-brand-600">Release document to upload into workspace</span>
            ) : (
              'Click to browse or drag and drop company documents here'
            )}
          </p>
          <p className="text-xs text-slate-400 mt-1.5 max-w-md">
            Accepted formats: <strong>PDF, DOCX, TXT, Markdown</strong> up to 25MB. Chunks are embedded with OpenAI <code className="text-slate-600 font-mono">text-embedding-3-small</code> and indexed into PostgreSQL pgvector.
          </p>
        </label>

        {uploadError && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Documents Table Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Filter/Search Header */}
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50/50">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents by filename..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={fetchDocuments}
              className="px-3 py-1.5 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 shadow-sm"
              title="Refresh document statuses"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/70 text-slate-600 uppercase font-bold text-[11px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-5">Document</th>
                <th className="py-3.5 px-4">Format</th>
                <th className="py-3.5 px-4">Size</th>
                <th className="py-3.5 px-4">Chunks</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Uploaded</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RotateCw className="w-5 h-5 animate-spin text-brand-600" />
                      <span>Loading workspace documents...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <p className="font-medium text-slate-600">No documents found in this workspace.</p>
                    <p className="text-xs text-slate-400 mt-1">Upload a PDF, DOCX, or TXT file above to get started.</p>
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="truncate max-w-xs sm:max-w-md">
                          <p className="truncate font-semibold text-slate-900" title={doc.filename}>
                            {doc.filename}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono">{doc.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded font-bold uppercase tracking-wider text-[10px] bg-slate-100 text-slate-700">
                        {doc.file_type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-medium">
                      {(doc.file_size / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-800 bg-brand-50 text-brand-700 px-2 py-0.5 rounded text-[11px]">
                        {doc.chunk_count} chunks
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold text-[11px] ${
                          doc.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : doc.status === 'PROCESSING'
                            ? 'bg-blue-100 text-blue-800'
                            : doc.status === 'FAILED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {doc.status === 'COMPLETED' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                        {doc.status === 'PROCESSING' && <RotateCw className="w-3.5 h-3.5 animate-spin text-blue-600" />}
                        {doc.status === 'FAILED' && <AlertCircle className="w-3.5 h-3.5 text-red-600" />}
                        {doc.status === 'PENDING' && <Clock className="w-3.5 h-3.5 text-amber-600" />}
                        {doc.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 font-medium">
                      {new Date(doc.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-1">
                      <button
                        onClick={() => setSelectedDoc(doc)}
                        className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                        title="Inspect Vector Chunks"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleReprocess(doc.id, doc.filename)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Reprocess & Re-embed"
                      >
                        <RotateCw className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(doc.id, doc.filename)}
                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Document"
                      >
                        <Trash2 className="w-4 h-4" />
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
