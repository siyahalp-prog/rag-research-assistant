import { useState, useEffect, useRef, useCallback } from 'react';
import type { Message, DocumentInfo } from './types';
import { uploadPdf, queryDocuments, getDocuments, deleteDocument } from './api';

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [expandedSource, setExpandedSource] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadDocuments = useCallback(async () => {
    try {
      setDocuments(await getDocuments());
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => { loadDocuments(); }, [loadDocuments]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const result = await uploadPdf(file);
      await loadDocuments();
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: `✅ **${file.name}** uploaded — ${result.chunk_count} chunks indexed. Ask me anything about it!`,
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: `❌ Upload failed: ${(err as Error).message}`,
      }]);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleQuery() {
    const question = input.trim();
    if (!question || loading) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: question };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await queryDocuments(question);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.answer,
        sources: response.sources,
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `❌ Error: ${(err as Error).message}`,
      }]);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteDocument(id);
      await loadDocuments();
    } catch {
      // silently ignore
    }
  }

  return (
    <div style={styles.layout}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.logo}>
          <span style={styles.logoIcon}>📚</span>
          <span style={styles.logoText}>RAG Assistant</span>
        </div>

        <button
          style={{ ...styles.uploadBtn, opacity: uploading ? 0.6 : 1 }}
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? '⏳ Uploading...' : '+ Upload PDF'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          style={{ display: 'none' }}
          onChange={handleUpload}
        />

        <div style={styles.docsSection}>
          <p style={styles.docsLabel}>Uploaded Documents</p>
          {documents.length === 0 && (
            <p style={styles.emptyDocs}>No PDFs yet</p>
          )}
          {documents.map(doc => (
            <div key={doc.id} style={styles.docItem}>
              <div style={styles.docInfo}>
                <span style={styles.docName} title={doc.name}>{doc.name}</span>
                <span style={styles.docChunks}>{doc.chunk_count} chunks</span>
              </div>
              <button style={styles.deleteBtn} onClick={() => handleDelete(doc.id)} title="Remove">✕</button>
            </div>
          ))}
        </div>

        <div style={styles.sidebarFooter}>
          <p style={styles.footerText}>Powered by</p>
          <p style={styles.footerBadges}>Groq · ChromaDB · FastAPI</p>
        </div>
      </aside>

      {/* Main chat area */}
      <main style={styles.main}>
        <div style={styles.messages}>
          {messages.length === 0 && (
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>🔍</div>
              <h2 style={styles.emptyTitle}>Research Assistant</h2>
              <p style={styles.emptySubtitle}>Upload a PDF and ask questions about its content.<br />I'll find the relevant sections and answer with citations.</p>
            </div>
          )}

          {messages.map(msg => (
            <div key={msg.id} style={msg.role === 'user' ? styles.userBubbleWrap : styles.botBubbleWrap}>
              <div style={msg.role === 'user' ? styles.userBubble : styles.botBubble}>
                <MessageContent content={msg.content} />
              </div>

              {msg.sources && msg.sources.length > 0 && (
                <div style={styles.sources}>
                  <button
                    style={styles.sourcesToggle}
                    onClick={() => setExpandedSource(expandedSource === msg.id ? null : msg.id)}
                  >
                    📎 {msg.sources.length} source{msg.sources.length > 1 ? 's' : ''}
                    {expandedSource === msg.id ? ' ▲' : ' ▼'}
                  </button>

                  {expandedSource === msg.id && (
                    <div style={styles.sourcesPanel}>
                      {msg.sources.map((src, i) => (
                        <div key={i} style={styles.sourceCard}>
                          <div style={styles.sourceHeader}>
                            <span style={styles.sourceFile}>📄 {src.document_name}</span>
                            <span style={styles.sourcePage}>Page {src.page}</span>
                          </div>
                          <p style={styles.sourceText}>{src.chunk}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div style={styles.botBubbleWrap}>
              <div style={styles.botBubble}>
                <span style={styles.typing}>Thinking</span>
                <span style={styles.dots}>...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div style={styles.inputArea}>
          <textarea
            style={styles.textarea}
            placeholder="Ask a question about your documents..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleQuery();
              }
            }}
            rows={2}
          />
          <button
            style={{ ...styles.sendBtn, opacity: loading || !input.trim() ? 0.5 : 1 }}
            onClick={handleQuery}
            disabled={loading || !input.trim()}
          >
            ↑
          </button>
        </div>
        <p style={styles.hint}>Enter to send · Shift+Enter for new line</p>
      </main>
    </div>
  );
}

function MessageContent({ content }: { content: string }) {
  // Render **bold** text
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**')
          ? <strong key={i}>{part.slice(2, -2)}</strong>
          : <span key={i}>{part}</span>
      )}
    </span>
  );
}

const styles: Record<string, React.CSSProperties> = {
  layout: { display: 'flex', height: '100vh', overflow: 'hidden' },

  // Sidebar
  sidebar: {
    width: 260, flexShrink: 0,
    background: 'var(--surface)', borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column', padding: '20px 16px', gap: 16,
  },
  logo: { display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 4 },
  logoIcon: { fontSize: 22 },
  logoText: { fontWeight: 700, fontSize: 16, color: 'var(--text)' },
  uploadBtn: {
    background: 'var(--accent)', color: '#fff', border: 'none',
    borderRadius: 8, padding: '10px 14px', fontWeight: 600, fontSize: 14,
    transition: 'background 0.15s',
  },
  docsSection: { flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6 },
  docsLabel: { fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', marginBottom: 4 },
  emptyDocs: { fontSize: 13, color: 'var(--muted)', fontStyle: 'italic' },
  docItem: {
    display: 'flex', alignItems: 'center', gap: 8,
    background: 'var(--surface2)', borderRadius: 8, padding: '8px 10px',
  },
  docInfo: { flex: 1, overflow: 'hidden' },
  docName: { display: 'block', fontSize: 13, fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  docChunks: { fontSize: 11, color: 'var(--muted)' },
  deleteBtn: {
    background: 'none', border: 'none', color: 'var(--muted)',
    fontSize: 12, padding: '2px 4px', borderRadius: 4, flexShrink: 0,
  },
  sidebarFooter: { borderTop: '1px solid var(--border)', paddingTop: 12 },
  footerText: { fontSize: 11, color: 'var(--muted)' },
  footerBadges: { fontSize: 12, color: 'var(--accent-hover)', fontWeight: 500 },

  // Main
  main: {
    flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden',
    background: 'var(--bg)',
  },
  messages: { flex: 1, overflow: 'auto', padding: '24px 24px 8px' },

  emptyState: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, textAlign: 'center' },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 22, fontWeight: 700 },
  emptySubtitle: { color: 'var(--muted)', fontSize: 15, lineHeight: 1.7 },

  userBubbleWrap: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginBottom: 16 },
  botBubbleWrap: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', marginBottom: 16 },
  userBubble: {
    background: 'var(--accent)', color: '#fff',
    borderRadius: '14px 14px 2px 14px',
    padding: '10px 14px', maxWidth: '72%', fontSize: 14, lineHeight: 1.6,
  },
  botBubble: {
    background: 'var(--surface)', color: 'var(--text)',
    borderRadius: '14px 14px 14px 2px', border: '1px solid var(--border)',
    padding: '10px 14px', maxWidth: '80%', fontSize: 14, lineHeight: 1.6,
  },
  typing: { color: 'var(--muted)', fontStyle: 'italic' },
  dots: { color: 'var(--accent)', animation: 'pulse 1s infinite' },

  sources: { marginTop: 6, maxWidth: '80%' },
  sourcesToggle: {
    background: 'none', border: '1px solid var(--border)',
    borderRadius: 6, padding: '4px 10px', fontSize: 12,
    color: 'var(--muted)', cursor: 'pointer',
  },
  sourcesPanel: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 },
  sourceCard: {
    background: 'var(--surface2)', border: '1px solid var(--border)',
    borderRadius: 8, padding: '10px 12px',
  },
  sourceHeader: { display: 'flex', justifyContent: 'space-between', marginBottom: 6 },
  sourceFile: { fontSize: 12, fontWeight: 600, color: 'var(--accent-hover)' },
  sourcePage: { fontSize: 11, color: 'var(--muted)' },
  sourceText: { fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 },

  // Input
  inputArea: {
    margin: '8px 24px 4px',
    display: 'flex', gap: 8, alignItems: 'flex-end',
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: 12, padding: '8px 8px 8px 14px',
  },
  textarea: {
    flex: 1, background: 'none', border: 'none', outline: 'none',
    color: 'var(--text)', fontSize: 14, resize: 'none', lineHeight: 1.5,
  },
  sendBtn: {
    background: 'var(--accent)', color: '#fff', border: 'none',
    borderRadius: 8, width: 36, height: 36, fontSize: 18, fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  hint: { textAlign: 'center', fontSize: 11, color: 'var(--muted)', padding: '4px 0 12px' },
};
