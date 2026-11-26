import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import ChunkModal from '../components/ChunkModal';
import { motion } from 'framer-motion';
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
  Filter,
  Sparkles,
  Layers,
  ArrowUpRight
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
      const err = `Unsupported file format "${fileExt}". Please upload PDF, DOCX, TXT, or MD documents.`;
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

  const getFormatBadgeStyle = (ext) => {
    switch (ext?.toLowerCase()) {
      case 'pdf':
        return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
      case 'docx':
      case 'doc':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      case 'txt':
        return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
      case 'md':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      default:
        return 'text-slate-400 bg-white/5 border-white/10';
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-8 max-w-7xl mx-auto space-y-8 relative z-10"
    >
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 border border-cyan-500/25 px-2 py-0.5 rounded-full">
              Tenant Partition
            </span>
            <span className="text-slate-500 text-xs font-mono">&bull;</span>
            <span className="text-slate-400 text-xs font-mono">{activeWorkspace?.name}</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-cyan-300">
            Document Repository
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1 max-w-2xl leading-relaxed">
            Multi-format ingestion pipeline with automated token-aware recursive chunking, text cleaning, and 1536-dim pgvector indexing.
          </p>
        </div>

        <div className="text-xs font-mono text-slate-300 bg-cyber-900/80 px-3.5 py-2 rounded-xl border border-white/[0.08] shadow-glass flex items-center gap-2.5">
          <FileCheck className="w-4 h-4 text-emerald-400" />
          <span>
            <strong className="text-emerald-400">{documents.filter((d) => d.status === 'COMPLETED').length}</strong> Indexed Documents
          </span>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-2xl p-8 text-center transition-all duration-300 backdrop-blur-xl relative overflow-hidden border-2 border-dashed ${
          isDragging
            ? 'border-cyan-400 bg-cyan-500/10 shadow-neon-cyan scale-[1.01]'
            : 'border-white/[0.12] hover:border-cyan-500/40 bg-cyber-900/60 shadow-glass group'
        }`}
      >
        <div className="absolute -top-12 -left-12 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
        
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
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3.5 transition-all duration-300 shadow-glass ${
              isDragging 
                ? 'bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-neon-cyan scale-110' 
                : 'bg-white/[0.04] text-cyan-400 border border-white/[0.08] group-hover:border-cyan-500/40 group-hover:scale-105'
            }`}
          >
            <UploadCloud className="w-7 h-7" />
          </div>

          <p className="text-sm font-bold text-white tracking-tight">
            {uploading ? (
              <span className="flex items-center gap-2 text-cyan-300 font-mono">
                <RotateCw className="w-4 h-4 animate-spin text-cyan-400" /> Ingesting & embedding document chunks...
              </span>
            ) : isDragging ? (
              <span className="text-cyan-300 font-mono">Release document to ingest into active workspace</span>
            ) : (
              'Click to browse or drag and drop enterprise documents'
            )}
          </p>

          <p className="text-xs font-mono text-slate-400 mt-2 max-w-lg leading-relaxed">
            Supported: <span className="text-rose-400 font-semibold">PDF</span>, <span className="text-blue-400 font-semibold">DOCX</span>, <span className="text-cyan-400 font-semibold">TXT</span>, <span className="text-emerald-400 font-semibold">MD</span> up to 25MB. Chunks are embedded with <code className="text-cyan-300">text-embedding-3-small</code> and indexed into PostgreSQL pgvector.
          </p>
        </label>

        {uploadError && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs inline-flex items-center gap-2 font-mono">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Documents Table Container */}
      <div className="rounded-2xl bg-cyber-900/80 border border-white/[0.08] backdrop-blur-xl shadow-glass overflow-hidden">
        {/* Table Filter/Search Header */}
        <div className="p-4 border-b border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 bg-white/[0.02]">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter repository by filename..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-cyber-950/90 border border-white/10 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 font-mono transition-colors shadow-inner"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={fetchDocuments}
              className="px-3.5 py-2 text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-cyan-500/30 rounded-xl text-xs font-mono font-semibold transition-all flex items-center gap-2 shadow-glass"
              title="Refresh document statuses"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-white/[0.02] text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-white/[0.06] whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-5">Document</th>
                <th className="py-3.5 px-4">Format</th>
                <th className="py-3.5 px-4">Size</th>
                <th className="py-3.5 px-4">Chunks</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Ingested At</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RotateCw className="w-5 h-5 animate-spin text-cyan-400" />
                      <span>Loading workspace documents...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-slate-500 font-mono">
                    <p className="font-semibold text-slate-300 text-sm">No documents found in this workspace.</p>
                    <p className="text-xs text-slate-500 mt-1">Upload a PDF, DOCX, TXT, or MD file above to index chunks.</p>
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-white/[0.02] transition-colors group whitespace-nowrap">
                    <td className="py-3.5 px-5 font-semibold text-white">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] text-cyan-400 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="truncate max-w-xs sm:max-w-md">
                          <p className="truncate font-semibold text-slate-200 group-hover:text-cyan-300 transition-colors" title={doc.filename}>
                            {doc.filename}
                          </p>
                          <p className="text-[10px] text-slate-500 font-mono">{doc.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded-lg font-bold uppercase tracking-wider text-[10px] border ${getFormatBadgeStyle(doc.file_type)}`}>
                        {doc.file_type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 font-medium">
                      {(doc.file_size / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/25 px-2 py-0.5 rounded-lg text-[10px] whitespace-nowrap">
                        {doc.chunk_count} chunks
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold text-[10px] border whitespace-nowrap ${
                          doc.status === 'COMPLETED'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : doc.status === 'PROCESSING'
                            ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 animate-pulse'
                            : doc.status === 'FAILED'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {doc.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                        {doc.status === 'PROCESSING' && <RotateCw className="w-3 h-3 animate-spin text-cyan-400" />}
                        {doc.status === 'FAILED' && <AlertCircle className="w-3 h-3 text-rose-400" />}
                        {doc.status === 'PENDING' && <Clock className="w-3 h-3 text-amber-400" />}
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
                    <td className="py-3.5 px-5 text-right space-x-1 whitespace-nowrap">
                      <button
                        onClick={() => setSelectedDoc(doc)}
                        className="p-1.5 text-slate-400 hover:text-cyan-300 hover:bg-cyan-500/10 rounded-lg transition-colors border border-transparent hover:border-cyan-500/25"
                        title="Inspect Vector Chunks"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleReprocess(doc.id, doc.filename)}
                        className="p-1.5 text-slate-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors border border-transparent hover:border-blue-500/25"
                        title="Reprocess & Re-embed"
                      >
                        <RotateCw className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(doc.id, doc.filename)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors border border-transparent hover:border-rose-500/25"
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
    </motion.div>
  );
}
