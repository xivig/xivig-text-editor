import React, { useState, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Plus, X } from 'lucide-react';
import { useEditorStore } from '../../stores/editorStore';
import { useFileStore } from '../../stores/fileStore';
import {
  extractHtmlLinks,
  resolveLinkPath,
  checkFileExists,
  createAndOpenLinkedFile,
  HtmlLink,
} from './htmlLinkedFiles';
import { FileIcon } from '../common/FileIcon';

export const LinkedFileBanner: React.FC = () => {
  const activeMeta = useEditorStore(
    useShallow((state) => {
      const doc = state.documents.find((d) => d.id === state.activeDocumentId);
      if (!doc) return null;
      const docName = (doc.name || doc.language || '').toLowerCase();
      const isHtml = docName.endsWith('.html') || docName.endsWith('.htm') || doc.language === 'html';
      return {
        id: doc.id,
        path: doc.path,
        isHtml,
        // Only subscribe to content for HTML files so edits in non-HTML files never re-render this banner
        content: isHtml ? doc.content : '',
      };
    })
  );
  const workspaceRoot = useFileStore((state) => state.currentFolderPath);

  const [missingLinks, setMissingLinks] = useState<HtmlLink[]>([]);
  const [dismissedUrls, setDismissedUrls] = useState<Set<string>>(new Set());
  const lastLinkSigRef = useRef<string>('');

  useEffect(() => {
    if (!activeMeta || !activeMeta.isHtml || !activeMeta.content) {
      lastLinkSigRef.current = '';
      setMissingLinks((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    let isMounted = true;
    // Debounce link scanning & disk IPC checks while user is typing in HTML files
    const timer = setTimeout(() => {
      const links = extractHtmlLinks(activeMeta.content);
      if (links.length === 0) {
        lastLinkSigRef.current = '';
        if (isMounted) setMissingLinks((prev) => (prev.length === 0 ? prev : []));
        return;
      }

      const sig = `${activeMeta.path || ''}|${workspaceRoot || ''}|${links.map((l) => l.url).join('|')}|${Array.from(dismissedUrls).join(',')}`;
      if (sig === lastLinkSigRef.current) return;
      lastLinkSigRef.current = sig;

      (async () => {
        const missing: HtmlLink[] = [];
        const currentPath = activeMeta.path || null;

        for (const link of links) {
          if (dismissedUrls.has(link.url)) continue;

          const resolved = resolveLinkPath(link.url, currentPath, workspaceRoot);
          const exists = await checkFileExists(resolved);
          if (!exists) {
            missing.push(link);
          }
        }

        if (isMounted) {
          setMissingLinks(missing);
        }
      })();
    }, 450);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [activeMeta?.id, activeMeta?.isHtml, activeMeta?.content, activeMeta?.path, workspaceRoot, dismissedUrls]);

  if (missingLinks.length === 0) return null;

  const firstMissing = missingLinks[0];
  const fileName = firstMissing.url.split('/').pop() || firstMissing.url;

  const handleCreate = async () => {
    await createAndOpenLinkedFile(
      firstMissing.url,
      activeMeta?.path || null,
      workspaceRoot || null
    );
    setDismissedUrls((prev) => new Set([...prev, firstMissing.url]));
  };

  const handleDismiss = () => {
    setDismissedUrls((prev) => new Set([...prev, firstMissing.url]));
  };

  return (
    <div style={bannerContainerStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <FileIcon filename={fileName} size={15} />
        <span style={{ fontSize: '12px', color: 'var(--xivig-text)' }}>
          Missing linked {firstMissing.type === 'stylesheet' ? 'stylesheet' : 'script'}:{' '}
          <strong style={{ color: 'var(--xivig-accent)', fontFamily: 'var(--xivig-font-mono)' }}>
            {firstMissing.url}
          </strong>
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <button onClick={handleCreate} style={createBtnStyle}>
          <Plus size={12} style={{ marginRight: '4px' }} />
          <span>Create {fileName}</span>
        </button>
        <button onClick={handleDismiss} title="Dismiss notification" style={dismissBtnStyle}>
          <X size={13} />
        </button>
      </div>
    </div>
  );
};

const bannerContainerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '6px 14px',
  backgroundColor: 'var(--xivig-surface)',
  borderBottom: '1px solid var(--xivig-border)',
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
  zIndex: 10,
  userSelect: 'none',
};

const createBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '3px 10px',
  borderRadius: '3px',
  backgroundColor: 'var(--xivig-accent)',
  color: '#ffffff',
  fontSize: '11.5px',
  fontWeight: 600,
  cursor: 'pointer',
};

const dismissBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '4px',
  borderRadius: '3px',
  color: 'var(--xivig-text-dim)',
  cursor: 'pointer',
};
