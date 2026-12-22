import React, { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import {
  Terminal as TerminalIcon,
  AlertTriangle,
  AlertCircle,
  Info,
  FileText,
  Trash2,
  RotateCcw,
  Maximize2,
  Minimize2,
  X,
  Play,
  Square,
  Cpu,
  ChevronDown,
  ChevronRight,
  Bug,
  Plus,
  Copy,
  Check,
  ClipboardPaste,
} from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useFileStore } from '../../stores/fileStore';
import { useEditorStore } from '../../stores/editorStore';
import { useDiagnosticsStore, DiagnosticItem } from '../../stores/diagnosticsStore';
import { useBuildStore } from '../../stores/buildStore';
import { useTerminalStore } from '../../stores/terminalStore';
import { FileIcon } from '../common/FileIcon';
import { renderAnsi, formatOutputTimestamp } from '../../utils/ansi';
import { writeClipboardText, readClipboardText } from '../../utils/clipboard';
import { DebugConsolePane } from './DebugConsolePane';

function getTerminalBufferText(term: XTerm): string {
  const buffer = term.buffer.active;
  const lines: string[] = [];
  for (let i = 0; i < buffer.length; i++) {
    const line = buffer.getLine(i);
    if (!line) continue;
    const text = line.translateToString(true);
    if (line.isWrapped && lines.length > 0) {
      lines[lines.length - 1] += text;
    } else {
      lines.push(text);
    }
  }
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }
  return lines.join('\n');
}

export const BottomPanel: React.FC = () => {
  const isOpen = useUIStore((state) => state.isBottomPanelOpen);
  const activeTab = useUIStore((state) => state.activeBottomTab);
  const setBottomTab = useUIStore((state) => state.setBottomTab);
  const toggleBottomPanel = useUIStore((state) => state.toggleBottomPanel);
  const openBuildSystemModal = useUIStore((state) => state.openBuildSystemModal);
  const currentFolderPath = useFileStore((state) => state.currentFolderPath);

  // Diagnostics store
  const allDiagnostics = useDiagnosticsStore((state) => state.allDiagnostics);
  const totalErrors = useDiagnosticsStore((state) => state.totalErrors);
  const totalWarnings = useDiagnosticsStore((state) => state.totalWarnings);

  // Build store
  const isRunning = useBuildStore((state) => state.isRunning);
  const activeTarget = useBuildStore((state) => state.activeTarget);
  const outputLines = useBuildStore((state) => state.outputLines);
  const exitCode = useBuildStore((state) => state.exitCode);
  const executeBuild = useBuildStore((state) => state.executeBuild);
  const stopBuild = useBuildStore((state) => state.stopBuild);
  const clearOutput = useBuildStore((state) => state.clearOutput);
  const detectDefaultTarget = useBuildStore((state) => state.detectDefaultTarget);

  // Terminal store (multi-tab + shell profiles)
  const termTabs = useTerminalStore((state) => state.tabs);
  const activeTermTabId = useTerminalStore((state) => state.activeTabId);
  const availableShells = useTerminalStore((state) => state.availableShells);
  const addTermTab = useTerminalStore((state) => state.addTab);
  const closeTermTab = useTerminalStore((state) => state.closeTab);
  const setActiveTermTabId = useTerminalStore((state) => state.setActiveTabId);
  const loadAvailableShells = useTerminalStore((state) => state.loadAvailableShells);
  const terminalFontFamily = useTerminalStore((state) => state.fontFamily);
  const terminalFontSize = useTerminalStore((state) => state.fontSize);

  const termContainersRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const xtermInstancesRef = useRef<Map<string, { term: XTerm; fitAddon: FitAddon; shell?: string }>>(new Map());
  const outputTerminalRef = useRef<HTMLDivElement>(null);
  const shellMenuRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [terminalMounted, setTerminalMounted] = useState(false);
  const [shellMenuOpen, setShellMenuOpen] = useState(false);
  const [collapsedFiles, setCollapsedFiles] = useState<Record<string, boolean>>({});
  const [problemFilter, setProblemFilter] = useState<'all' | 'errors' | 'warnings'>('all');
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);
  const [termContextMenu, setTermContextMenu] = useState<{ x: number; y: number; hasSelection: boolean } | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const termContextMenuRef = useRef<HTMLDivElement>(null);
  const currentFolderPathRef = useRef(currentFolderPath);
  currentFolderPathRef.current = currentFolderPath;
  const activeTermTabIdRef = useRef(activeTermTabId);
  activeTermTabIdRef.current = activeTermTabId;

  const flashCopied = (target: string) => {
    setCopiedTarget(target);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
      copyTimerRef.current = null;
    }, 1500);
  };

  // Group diagnostics by file (Keep hooks at the very top of component)
  const filteredDiagnostics = React.useMemo(() => {
    return allDiagnostics.filter((d) => {
      if (problemFilter === 'errors') return d.severity === 'error';
      if (problemFilter === 'warnings') return d.severity === 'warning';
      return true;
    });
  }, [allDiagnostics, problemFilter]);

  const groupedProblems = React.useMemo(() => {
    return filteredDiagnostics.reduce<Record<string, DiagnosticItem[]>>((acc, d) => {
      const key = d.fileName || 'Untitled';
      if (!acc[key]) acc[key] = [];
      acc[key].push(d);
      return acc;
    }, {});
  }, [filteredDiagnostics]);

  const activeDoc = useEditorStore((state) => state.getActiveDocument());
  const currentBuildTarget = React.useMemo(() => {
    if (activeTarget && activeDoc && activeTarget.name.includes(activeDoc.name)) {
      return activeTarget;
    }
    return detectDefaultTarget();
  }, [activeTarget, activeDoc, detectDefaultTarget]);

  // Auto-scroll output to bottom without horizontal displacement or parent shifting
  useEffect(() => {
    if (activeTab === 'output' && outputTerminalRef.current) {
      outputTerminalRef.current.scrollTop = outputTerminalRef.current.scrollHeight;
    }
  }, [outputLines, activeTab]);

  // Close shell profile dropdown on outside click
  useEffect(() => {
    if (!shellMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (shellMenuRef.current && !shellMenuRef.current.contains(e.target as Node)) {
        setShellMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [shellMenuOpen]);

  // Close terminal context menu on outside click or Escape
  useEffect(() => {
    if (!termContextMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (termContextMenuRef.current && !termContextMenuRef.current.contains(e.target as Node)) {
        setTermContextMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTermContextMenu(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [termContextMenu]);

  // Track when the terminal tab has been opened at least once so we can keep all sessions alive when closed
  useEffect(() => {
    if (isOpen && activeTab === 'terminal' && !terminalMounted) {
      setTerminalMounted(true);
      loadAvailableShells();
    }
  }, [isOpen, activeTab, terminalMounted, loadAvailableShells]);

  // Subscribe to per-terminal stdout/stderr for the lifetime of the mounted terminal panel
  useEffect(() => {
    if (!terminalMounted) return;
    if (window.xivig?.onTerminalDataWithId) {
      const unsubscribe = window.xivig.onTerminalDataWithId(({ terminalId, data }) => {
        const entry = xtermInstancesRef.current.get(terminalId);
        if (entry) {
          entry.term.write(data);
        } else {
          // Fallback to active tab if id isn't mapped yet
          xtermInstancesRef.current.get(activeTermTabIdRef.current)?.term.write(data);
        }
      });
      return () => {
        unsubscribe?.();
      };
    }
    const unsubscribe = window.xivig?.onTerminalData?.((data) => {
      xtermInstancesRef.current.get(activeTermTabIdRef.current)?.term.write(data);
    });
    return () => {
      unsubscribe?.();
    };
  }, [terminalMounted]);

  // Initialize xterm.js instances for any new terminal tabs and keep the active one sized & focused
  useEffect(() => {
    if (!isOpen || activeTab !== 'terminal' || !terminalMounted) return;

    const currentIds = new Set(termTabs.map((t) => t.id));
    // Dispose xterm instances for closed tabs
    for (const [id, entry] of xtermInstancesRef.current.entries()) {
      if (!currentIds.has(id)) {
        try {
          entry.term.dispose();
        } catch {}
        xtermInstancesRef.current.delete(id);
      }
    }

    const fitActive = () => {
      const entry = xtermInstancesRef.current.get(activeTermTabIdRef.current);
      const container = termContainersRef.current.get(activeTermTabIdRef.current);
      if (!entry || !container) return;
      if (container.clientWidth === 0 || container.clientHeight === 0) return;
      try {
        entry.fitAddon.fit();
        const { cols, rows } = entry.term;
        if (cols && rows) {
          window.xivig?.terminalResize?.({ cols, rows, terminalId: activeTermTabIdRef.current });
        }
      } catch {}
    };

    for (const tab of termTabs) {
      const container = termContainersRef.current.get(tab.id);
      if (!container) continue;

      const existing = xtermInstancesRef.current.get(tab.id);
      if (existing && (!existing.term.element || !container.contains(existing.term.element))) {
        try {
          existing.term.dispose();
        } catch {}
        xtermInstancesRef.current.delete(tab.id);
      }

      if (!xtermInstancesRef.current.has(tab.id)) {
        const term = new XTerm({
          cursorBlink: true,
          cursorStyle: 'bar',
          customGlyphs: true,
          scrollback: 5000,
          rightClickSelectsWord: false,
          fontSize: terminalFontSize || 13,
          fontFamily: terminalFontFamily,
          lineHeight: 1.15,
          theme: {
            background: '#13151a',
            foreground: '#e5e7eb',
            cursor: '#6c8cff',
            selectionBackground: 'rgba(108, 140, 255, 0.35)',
            black: '#191b22',
            red: '#ef6464',
            green: '#35b779',
            yellow: '#e6ad45',
            blue: '#61afef',
            magenta: '#c678dd',
            cyan: '#56b6c2',
            white: '#e5e7eb',
          },
        });

        const fitAddon = new FitAddon();
        term.loadAddon(fitAddon);

        const tabId = tab.id;

        // Handle clipboard shortcuts (Ctrl+C with selection, Ctrl+Shift+C, Ctrl+V, Ctrl+Shift+V, Ctrl+Shift+A)
        // and allow panel toggle shortcuts (Ctrl+`, Ctrl+~, Ctrl+J) to bubble up to the app window
        term.attachCustomKeyEventHandler((event) => {
          const isMod = event.ctrlKey || event.metaKey;
          const lowerKey = event.key.toLowerCase();

          // Panel toggle shortcuts bubble up to the app
          if (isMod && (event.key === '`' || event.key === '~' || (!event.shiftKey && lowerKey === 'j'))) {
            return false;
          }

          if (isMod && !event.altKey) {
            // Ctrl+Shift+C: always copy active selection
            if (event.shiftKey && lowerKey === 'c') {
              if (event.type === 'keydown') {
                const selection = term.getSelection();
                if (selection) {
                  writeClipboardText(selection).then((ok) => {
                    if (ok) flashCopied('terminal');
                  });
                }
                event.preventDefault();
              }
              return false;
            }

            // Ctrl+C with active selection: copy instead of sending SIGINT
            if (!event.shiftKey && lowerKey === 'c' && term.hasSelection()) {
              if (event.type === 'keydown') {
                const selection = term.getSelection();
                if (selection) {
                  writeClipboardText(selection).then((ok) => {
                    if (ok) flashCopied('terminal');
                  });
                }
                event.preventDefault();
              }
              return false;
            }

            // Ctrl+V / Ctrl+Shift+V: paste from native clipboard
            if (lowerKey === 'v') {
              if (event.type === 'keydown') {
                readClipboardText().then((text) => {
                  if (text) {
                    term.paste(text);
                  }
                });
                event.preventDefault();
              }
              return false;
            }

            // Ctrl+Shift+A (or Cmd+A on macOS): select all terminal output
            if (lowerKey === 'a' && (event.shiftKey || event.metaKey)) {
              if (event.type === 'keydown') {
                term.selectAll();
                event.preventDefault();
              }
              return false;
            }
          }

          return true;
        });

        term.open(container);
        if (container.clientWidth > 0 && container.clientHeight > 0) {
          try {
            fitAddon.fit();
          } catch {}
        }

        term.onData((data) => {
          window.xivig?.terminalWrite?.({ data, terminalId: tabId });
        });

        xtermInstancesRef.current.set(tab.id, { term, fitAddon, shell: tab.shell });

        window.xivig?.terminalInit?.({
          terminalId: tab.id,
          shell: tab.shell,
          cwd: tab.cwd || currentFolderPathRef.current || undefined,
          cols: term.cols || 80,
          rows: term.rows || 24,
        });
      }
    }

    const activeContainer = termContainersRef.current.get(activeTermTabId);
    let resizeObserver: ResizeObserver | null = null;
    if (activeContainer) {
      resizeObserver = new ResizeObserver(() => {
        requestAnimationFrame(fitActive);
      });
      resizeObserver.observe(activeContainer);
    }

    window.addEventListener('resize', fitActive);
    const t1 = setTimeout(() => {
      fitActive();
      xtermInstancesRef.current.get(activeTermTabIdRef.current)?.term.focus();
    }, 50);
    const t2 = setTimeout(fitActive, 200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', fitActive);
    };
  }, [isOpen, activeTab, terminalMounted, termTabs, activeTermTabId]);

  // Clean up all terminal instances on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      for (const entry of xtermInstancesRef.current.values()) {
        try {
          entry.term.dispose();
        } catch {}
      }
      xtermInstancesRef.current.clear();
    };
  }, []);

  if (!isOpen && !terminalMounted) return null;

  const panelHeight = isExpanded ? '460px' : '230px';

  const handleClear = () => {
    xtermInstancesRef.current.get(activeTermTabId)?.term.clear();
  };

  const handleCopyTerminal = async (forceAll = false) => {
    const entry = xtermInstancesRef.current.get(activeTermTabIdRef.current);
    if (!entry) return;
    const selection = !forceAll && entry.term.hasSelection() ? entry.term.getSelection() : '';
    const text = selection || getTerminalBufferText(entry.term);
    if (!text) return;
    const ok = await writeClipboardText(text);
    if (ok) flashCopied('terminal');
  };

  const handlePasteTerminal = async () => {
    const entry = xtermInstancesRef.current.get(activeTermTabIdRef.current);
    if (!entry) return;
    const text = await readClipboardText();
    if (text) {
      entry.term.paste(text);
      entry.term.focus();
    }
  };

  const handleCopyOutput = async () => {
    if (outputLines.length === 0) return;
    const text = outputLines.map((l) => l.text).join('\n');
    const ok = await writeClipboardText(text);
    if (ok) flashCopied('output');
  };

  const formatProblemText = (p: DiagnosticItem) =>
    `[${p.severity.toUpperCase()}] ${p.fileName || p.filePath || 'Untitled'} [${p.line}, ${p.col}]: ${p.message}${p.source ? ` (${p.source})` : ''}`;

  const handleCopyProblem = async (p: DiagnosticItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await writeClipboardText(formatProblemText(p));
    if (ok) flashCopied(`problem:${p.id}`);
  };

  const handleCopyAllProblems = async () => {
    if (filteredDiagnostics.length === 0) return;
    const ok = await writeClipboardText(filteredDiagnostics.map(formatProblemText).join('\n'));
    if (ok) flashCopied('problems');
  };

  const handleRestart = () => {
    const entry = xtermInstancesRef.current.get(activeTermTabId);
    const tab = termTabs.find((t) => t.id === activeTermTabId);
    entry?.term.clear();
    const cols = entry?.term.cols || 80;
    const rows = entry?.term.rows || 24;
    window.xivig?.terminalInit?.({
      terminalId: activeTermTabId,
      shell: tab?.shell,
      cwd: tab?.cwd || currentFolderPathRef.current || undefined,
      cols,
      rows,
    });
    entry?.term.focus();
  };

  const handleNewTerminalTab = (shellPath?: string, shellName?: string) => {
    const label = shellName ? `${shellName}` : undefined;
    addTermTab(label, shellPath, currentFolderPathRef.current || undefined);
    setShellMenuOpen(false);
    setBottomTab('terminal');
  };

  const handleJumpToProblem = (p: DiagnosticItem) => {
    const editorStore = useEditorStore.getState();
    const doc = editorStore.documents.find((d) => d.id === p.docId || d.path === p.filePath);

    if (doc) {
      editorStore.setActiveDocument(doc.id);
    }
  };

  const toggleFileCollapse = (fileName: string) => {
    setCollapsedFiles((prev) => ({
      ...prev,
      [fileName]: !prev[fileName],
    }));
  };

  return (
    <div style={{ ...panelContainerStyle, height: panelHeight, display: isOpen ? 'flex' : 'none' }}>
      {/* Header bar */}
      <div style={panelHeaderStyle}>
        {/* Tabs */}
        <div style={tabsGroupStyle}>
          {/* Terminal Tab */}
          <button
            onClick={() => setBottomTab('terminal')}
            style={{
              ...tabBtnStyle,
              borderBottom: activeTab === 'terminal' ? '2px solid var(--xivig-accent)' : '2px solid transparent',
              color: activeTab === 'terminal' ? 'var(--xivig-text)' : 'var(--xivig-text-dim)',
            }}
          >
            <TerminalIcon size={13} style={{ marginRight: '6px' }} />
            <span>Terminal</span>
          </button>

          {/* Problems Tab */}
          <button
            onClick={() => setBottomTab('problems')}
            style={{
              ...tabBtnStyle,
              borderBottom: activeTab === 'problems' ? '2px solid var(--xivig-accent)' : '2px solid transparent',
              color: activeTab === 'problems' ? 'var(--xivig-text)' : 'var(--xivig-text-dim)',
            }}
          >
            <AlertTriangle
              size={13}
              style={{
                marginRight: '6px',
                color: totalErrors > 0 ? '#ef6464' : totalWarnings > 0 ? '#e6ad45' : 'inherit',
              }}
            />
            <span>Problems</span>
            {(totalErrors > 0 || totalWarnings > 0) && (
              <span
                style={{
                  marginLeft: '6px',
                  padding: '1px 5px',
                  borderRadius: '10px',
                  fontSize: '10px',
                  fontWeight: 700,
                  backgroundColor: totalErrors > 0 ? '#ef6464' : '#e6ad45',
                  color: '#ffffff',
                }}
              >
                {totalErrors + totalWarnings}
              </span>
            )}
          </button>

          {/* Output Tab */}
          <button
            onClick={() => setBottomTab('output')}
            style={{
              ...tabBtnStyle,
              borderBottom: activeTab === 'output' ? '2px solid var(--xivig-accent)' : '2px solid transparent',
              color: activeTab === 'output' ? 'var(--xivig-text)' : 'var(--xivig-text-dim)',
            }}
          >
            <FileText size={13} style={{ marginRight: '6px' }} />
            <span>Output</span>
            {isRunning && (
              <span
                style={{
                  marginLeft: '6px',
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: '#35b779',
                  display: 'inline-block',
                }}
              />
            )}
          </button>

          {/* Debug Console Tab */}
          <button
            onClick={() => setBottomTab('debugConsole')}
            style={{
              ...tabBtnStyle,
              borderBottom: activeTab === 'debugConsole' ? '2px solid var(--xivig-accent)' : '2px solid transparent',
              color: activeTab === 'debugConsole' ? 'var(--xivig-text)' : 'var(--xivig-text-dim)',
            }}
          >
            <Bug size={13} style={{ marginRight: '6px' }} />
            <span>Debug Console</span>
          </button>
        </div>

        {/* Action Controls */}
        <div style={actionsGroupStyle}>
          {activeTab === 'terminal' && (
            <>
              <div ref={shellMenuRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <button
                  onClick={() => handleNewTerminalTab()}
                  style={iconBtnStyle}
                  title="New Terminal Tab"
                >
                  <Plus size={13} />
                </button>
                <button
                  onClick={() => setShellMenuOpen((prev) => !prev)}
                  style={{ ...iconBtnStyle, padding: '4px 3px' }}
                  title="Select Shell Profile"
                >
                  <ChevronDown size={12} />
                </button>
                {shellMenuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      right: 0,
                      marginTop: '4px',
                      minWidth: '170px',
                      backgroundColor: '#202228',
                      border: '1px solid #363945',
                      borderRadius: '6px',
                      padding: '4px 0',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
                      zIndex: 1000,
                    }}
                  >
                    <div style={{ padding: '4px 10px', fontSize: '10px', fontWeight: 700, color: '#8b92a2', textTransform: 'uppercase' }}>
                      Launch Profile
                    </div>
                    {availableShells.length > 0 ? (
                      availableShells.map((sh) => (
                        <button
                          key={sh.path}
                          onClick={() => handleNewTerminalTab(sh.path, sh.name)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '5px 12px',
                            fontSize: '12px',
                            color: '#e5e7eb',
                            backgroundColor: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#2c303c')}
                          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                        >
                          <span>{sh.name}</span>
                          <span style={{ fontSize: '10px', color: '#8b92a2' }}>{sh.executable}</span>
                        </button>
                      ))
                    ) : (
                      <button
                        onClick={() => handleNewTerminalTab()}
                        style={{
                          width: '100%',
                          padding: '5px 12px',
                          fontSize: '12px',
                          color: '#e5e7eb',
                          backgroundColor: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        Default Shell
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleCopyTerminal(false)}
                style={{ ...iconBtnStyle, color: copiedTarget === 'terminal' ? '#35b779' : iconBtnStyle.color }}
                title={copiedTarget === 'terminal' ? 'Copied!' : 'Copy Selection or Terminal Output (Ctrl+C / Ctrl+Shift+C)'}
              >
                {copiedTarget === 'terminal' ? <Check size={13} /> : <Copy size={13} />}
              </button>
              <button onClick={handleClear} style={iconBtnStyle} title="Clear Terminal">
                <Trash2 size={13} />
              </button>
              <button onClick={handleRestart} style={iconBtnStyle} title="Restart Terminal">
                <RotateCcw size={13} />
              </button>
            </>
          )}

          {activeTab === 'output' && (
            <>
              {isRunning ? (
                <button
                  onClick={() => stopBuild()}
                  style={{ ...iconBtnStyle, color: '#ef6464' }}
                  title="Stop Running Task"
                >
                  <Square size={12} fill="#ef6464" />
                </button>
              ) : (
                <button
                  onClick={() => executeBuild()}
                  style={{ ...iconBtnStyle, color: '#35b779' }}
                  title={`Run Task: ${currentBuildTarget.name} (Ctrl+Shift+B / F7)`}
                >
                  <Play size={12} fill="#35b779" />
                </button>
              )}
              <button
                onClick={() => openBuildSystemModal()}
                style={iconBtnStyle}
                title="Select Build Target (Ctrl+Shift+B)"
              >
                <Cpu size={13} />
              </button>
              <button
                onClick={handleCopyOutput}
                style={{ ...iconBtnStyle, color: copiedTarget === 'output' ? '#35b779' : iconBtnStyle.color }}
                title={copiedTarget === 'output' ? 'Copied!' : 'Copy All Output'}
              >
                {copiedTarget === 'output' ? <Check size={13} /> : <Copy size={13} />}
              </button>
              <button onClick={() => clearOutput()} style={iconBtnStyle} title="Clear Output">
                <Trash2 size={13} />
              </button>
            </>
          )}

          <button
            onClick={() => {
              setIsExpanded(!isExpanded);
              setTimeout(() => {
                const entry = xtermInstancesRef.current.get(activeTermTabIdRef.current);
                entry?.fitAddon.fit();
              }, 50);
            }}
            style={iconBtnStyle}
            title={isExpanded ? 'Restore Height' : 'Maximize Panel'}
          >
            {isExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
          <button onClick={() => toggleBottomPanel(activeTab)} style={iconBtnStyle} title="Close Panel (Ctrl+`)">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div style={panelBodyStyle}>
        {/* Terminal Surface (multi-tab, kept mounted once opened so closing/switching preserves live sessions) */}
        {(terminalMounted || activeTab === 'terminal') && (
          <div
            style={{
              width: '100%',
              height: '100%',
              boxSizing: 'border-box',
              backgroundColor: '#13151a',
              overflow: 'hidden',
              display: activeTab === 'terminal' ? 'flex' : 'none',
              flexDirection: 'row',
            }}
          >
            {/* Active terminal viewport stack */}
            <div
              onContextMenu={(e) => {
                e.preventDefault();
                const entry = xtermInstancesRef.current.get(activeTermTabIdRef.current);
                setTermContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  hasSelection: Boolean(entry?.term.hasSelection()),
                });
              }}
              style={{ flex: 1, minWidth: 0, height: '100%', padding: '2px 8px 8px 8px', boxSizing: 'border-box', position: 'relative' }}
            >
              {termTabs.map((tab) => (
                <div
                  key={tab.id}
                  ref={(el) => {
                    if (el) termContainersRef.current.set(tab.id, el);
                    else termContainersRef.current.delete(tab.id);
                  }}
                  style={{
                    width: '100%',
                    height: '100%',
                    display: tab.id === activeTermTabId ? 'block' : 'none',
                    overflow: 'hidden',
                  }}
                />
              ))}
            </div>

            {termContextMenu && (
              <div
                ref={termContextMenuRef}
                style={{
                  position: 'fixed',
                  left: Math.min(termContextMenu.x, window.innerWidth - 190),
                  top: Math.min(termContextMenu.y, window.innerHeight - 180),
                  minWidth: '170px',
                  backgroundColor: '#202228',
                  border: '1px solid #363945',
                  borderRadius: '6px',
                  padding: '4px 0',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
                  zIndex: 2000,
                }}
              >
                <button
                  disabled={!termContextMenu.hasSelection}
                  onClick={() => {
                    handleCopyTerminal(false);
                    setTermContextMenu(null);
                  }}
                  style={{
                    ...termMenuBtnStyle,
                    opacity: termContextMenu.hasSelection ? 1 : 0.45,
                    cursor: termContextMenu.hasSelection ? 'pointer' : 'default',
                  }}
                  onMouseEnter={(e) => {
                    if (termContextMenu.hasSelection) e.currentTarget.style.backgroundColor = '#2c303c';
                  }}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Copy size={12} /> Copy Selection
                  </span>
                  <span style={{ fontSize: '10px', color: '#8b92a2' }}>Ctrl+C</span>
                </button>
                <button
                  onClick={() => {
                    handleCopyTerminal(true);
                    setTermContextMenu(null);
                  }}
                  style={termMenuBtnStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#2c303c')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Copy size={12} /> Copy All Output
                  </span>
                </button>
                <button
                  onClick={() => {
                    handlePasteTerminal();
                    setTermContextMenu(null);
                  }}
                  style={termMenuBtnStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#2c303c')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClipboardPaste size={12} /> Paste
                  </span>
                  <span style={{ fontSize: '10px', color: '#8b92a2' }}>Ctrl+V</span>
                </button>
                <button
                  onClick={() => {
                    xtermInstancesRef.current.get(activeTermTabIdRef.current)?.term.selectAll();
                    setTermContextMenu(null);
                  }}
                  style={termMenuBtnStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#2c303c')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <span>Select All</span>
                  <span style={{ fontSize: '10px', color: '#8b92a2' }}>Ctrl+Shift+A</span>
                </button>
                <div style={{ height: '1px', backgroundColor: '#363945', margin: '4px 0' }} />
                <button
                  onClick={() => {
                    handleClear();
                    setTermContextMenu(null);
                  }}
                  style={termMenuBtnStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#2c303c')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Trash2 size={12} /> Clear Terminal
                  </span>
                </button>
              </div>
            )}

            {/* Right-side compact tab list when more than one terminal exists */}
            {termTabs.length > 1 && (
              <div
                style={{
                  width: '150px',
                  borderLeft: '1px solid var(--xivig-border-subtle)',
                  backgroundColor: 'var(--xivig-statusbar)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflowY: 'auto',
                  padding: '4px',
                  gap: '2px',
                  flexShrink: 0,
                }}
              >
                {termTabs.map((tab) => {
                  const isActiveTerm = tab.id === activeTermTabId;
                  return (
                    <div
                      key={tab.id}
                      onClick={() => setActiveTermTabId(tab.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '4px 6px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        backgroundColor: isActiveTerm ? 'var(--xivig-surface-hover)' : 'transparent',
                        color: isActiveTerm ? 'var(--xivig-text)' : 'var(--xivig-text-dim)',
                      }}
                      title={tab.shell || tab.title}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <TerminalIcon size={11} style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tab.title}</span>
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTermTab(tab.id);
                        }}
                        style={{ color: 'var(--xivig-text-dim)', padding: '1px', cursor: 'pointer', display: 'flex', flexShrink: 0 }}
                        title="Kill Terminal"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Problems Surface */}
        {activeTab === 'problems' && (
          <div style={problemsContainerStyle}>
            {/* Filter Sub-header */}
            <div style={problemsSubHeaderStyle}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={() => setProblemFilter('all')}
                  style={{
                    ...filterBtnStyle,
                    backgroundColor: problemFilter === 'all' ? 'var(--xivig-surface-hover)' : 'transparent',
                    color: problemFilter === 'all' ? 'var(--xivig-text)' : 'var(--xivig-text-dim)',
                  }}
                >
                  All ({allDiagnostics.length})
                </button>
                <button
                  onClick={() => setProblemFilter('errors')}
                  style={{
                    ...filterBtnStyle,
                    backgroundColor: problemFilter === 'errors' ? 'rgba(239, 100, 100, 0.15)' : 'transparent',
                    color: problemFilter === 'errors' ? '#ef6464' : 'var(--xivig-text-dim)',
                  }}
                >
                  <AlertCircle size={11} style={{ marginRight: '4px' }} />
                  Errors ({totalErrors})
                </button>
                <button
                  onClick={() => setProblemFilter('warnings')}
                  style={{
                    ...filterBtnStyle,
                    backgroundColor: problemFilter === 'warnings' ? 'rgba(230, 173, 69, 0.15)' : 'transparent',
                    color: problemFilter === 'warnings' ? '#e6ad45' : 'var(--xivig-text-dim)',
                  }}
                >
                  <AlertTriangle size={11} style={{ marginRight: '4px' }} />
                  Warnings ({totalWarnings})
                </button>
              </div>
              {filteredDiagnostics.length > 0 && (
                <button
                  onClick={handleCopyAllProblems}
                  style={{
                    ...btnActionStyle,
                    color: copiedTarget === 'problems' ? '#35b779' : btnActionStyle.color,
                  }}
                  title="Copy all displayed problems"
                >
                  {copiedTarget === 'problems' ? (
                    <Check size={11} style={{ marginRight: '4px' }} />
                  ) : (
                    <Copy size={11} style={{ marginRight: '4px' }} />
                  )}
                  {copiedTarget === 'problems' ? 'Copied' : 'Copy All'}
                </button>
              )}
            </div>

            {/* List */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '4px 8px' }}>
              {Object.keys(groupedProblems).length > 0 ? (
                Object.entries(groupedProblems).map(([fileName, items]) => {
                  const isCollapsed = collapsedFiles[fileName];

                  return (
                    <div key={fileName} style={{ marginBottom: '6px' }}>
                      {/* File Group Header */}
                      <div
                        onClick={() => toggleFileCollapse(fileName)}
                        style={fileGroupHeaderStyle}
                      >
                        {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                        <FileIcon filename={fileName} size={14} style={{ margin: '0 6px' }} />
                        <span style={{ fontWeight: 600, color: 'var(--xivig-text)', fontSize: '12px' }}>
                          {fileName}
                        </span>
                        <span
                          style={{
                            marginLeft: '8px',
                            fontSize: '10.5px',
                            color: 'var(--xivig-text-dim)',
                            backgroundColor: 'var(--xivig-activity-bar)',
                            padding: '1px 6px',
                            borderRadius: '10px',
                          }}
                        >
                          {items.length}
                        </span>
                      </div>

                      {/* Items */}
                      {!isCollapsed && (
                        <div style={{ paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          {items.map((prob) => {
                            const isError = prob.severity === 'error';
                            const isWarning = prob.severity === 'warning';
                            const IconComponent = isError ? AlertCircle : isWarning ? AlertTriangle : Info;
                            const iconColor = isError ? '#ef6464' : isWarning ? '#e6ad45' : '#56b6c2';

                            return (
                              <div
                                key={prob.id}
                                onClick={() => handleJumpToProblem(prob)}
                                style={problemRowStyle}
                              >
                                <IconComponent size={12} color={iconColor} style={{ marginRight: '8px', flexShrink: 0 }} />
                                <span
                                  className="xivig-selectable"
                                  style={{ flex: 1, color: 'var(--xivig-text)', fontSize: '12px', marginRight: '8px', userSelect: 'text' }}
                                >
                                  {prob.message}
                                </span>
                                <span style={{ fontSize: '11px', color: 'var(--xivig-text-dim)', flexShrink: 0 }}>
                                  [{prob.line}, {prob.col}]
                                </span>
                                <span
                                  style={{
                                    fontSize: '10px',
                                    color: 'var(--xivig-text-muted)',
                                    backgroundColor: 'var(--xivig-activity-bar)',
                                    padding: '1px 5px',
                                    borderRadius: '3px',
                                    marginLeft: '8px',
                                    flexShrink: 0,
                                  }}
                                >
                                  {prob.source}
                                </span>
                                <button
                                  onClick={(e) => handleCopyProblem(prob, e)}
                                  title={copiedTarget === `problem:${prob.id}` ? 'Copied!' : 'Copy error message'}
                                  style={{
                                    marginLeft: '6px',
                                    padding: '2px 4px',
                                    borderRadius: '3px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    color: copiedTarget === `problem:${prob.id}` ? '#35b779' : 'var(--xivig-text-dim)',
                                    flexShrink: 0,
                                  }}
                                >
                                  {copiedTarget === `problem:${prob.id}` ? <Check size={11} /> : <Copy size={11} />}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div style={emptyPanelContentStyle}>
                  <p style={{ color: 'var(--xivig-text-dim)', fontSize: '12px' }}>
                    No problems detected in open documents. Clean workspace!
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Output Surface (Build System & Task Runner) */}
        {activeTab === 'output' && (
          <div style={outputContainerStyle}>
            {/* Output Sub-header Bar */}
            <div style={outputSubHeaderStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', overflow: 'hidden' }}>
                <span style={{ color: 'var(--xivig-text-dim)', flexShrink: 0 }}>Runner:</span>
                <span style={{ fontWeight: 600, color: 'var(--xivig-accent)', flexShrink: 0 }}>
                  {currentBuildTarget.name}
                </span>
                <code
                  style={{
                    backgroundColor: 'var(--xivig-surface)',
                    padding: '2px 6px',
                    borderRadius: '3px',
                    fontSize: '11px',
                    color: 'var(--xivig-text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={`${currentBuildTarget.command} ${currentBuildTarget.args.join(' ')}${currentBuildTarget.secondaryCommand ? ` && ${currentBuildTarget.secondaryCommand.command}` : ''}`}
                >
                  {currentBuildTarget.command} {currentBuildTarget.args.slice(0, 3).join(' ')}
                  {currentBuildTarget.secondaryCommand ? ` → ${currentBuildTarget.secondaryCommand.command}` : ''}
                </code>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={handleCopyOutput}
                  style={{
                    ...btnActionStyle,
                    color: copiedTarget === 'output' ? '#35b779' : btnActionStyle.color,
                  }}
                  title="Copy Output Log"
                >
                  {copiedTarget === 'output' ? (
                    <Check size={12} style={{ marginRight: '4px' }} />
                  ) : (
                    <Copy size={12} style={{ marginRight: '4px' }} />
                  )}
                  {copiedTarget === 'output' ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={() => clearOutput()}
                  style={btnActionStyle}
                  title="Clear Output Log"
                >
                  <Trash2 size={12} style={{ marginRight: '4px' }} />
                  Clear
                </button>
                <button
                  onClick={() => openBuildSystemModal()}
                  style={btnActionStyle}
                  title="Select / Configure Target (Ctrl+Shift+B)"
                >
                  <Cpu size={12} style={{ marginRight: '4px' }} />
                  Change Target
                </button>
                {isRunning ? (
                  <button
                    onClick={() => stopBuild()}
                    style={{ ...btnActionStyle, backgroundColor: '#ef6464', color: '#ffffff' }}
                  >
                    <Square size={11} style={{ marginRight: '4px' }} fill="#ffffff" />
                    Stop
                  </button>
                ) : (
                  <button
                    onClick={() => executeBuild()}
                    style={{ ...btnActionStyle, backgroundColor: 'var(--xivig-accent)', color: '#ffffff' }}
                  >
                    <Play size={11} style={{ marginRight: '4px' }} fill="#ffffff" />
                    Run (Ctrl+Shift+B / F7)
                  </button>
                )}
              </div>
            </div>

            {/* Console Log Lines */}
            <div ref={outputTerminalRef} style={outputTerminalAreaStyle}>
              {outputLines.length === 0 ? (
                <div style={emptyPanelContentStyle}>
                  <p style={{ color: 'var(--xivig-text-dim)', fontSize: '12px' }}>
                    Output log is empty. Press Run (Ctrl+Shift+B / F7) to execute a task.
                  </p>
                </div>
              ) : (
                outputLines.map((line) => {
                  let color = 'var(--xivig-text)';
                  if (line.type === 'system') color = '#56b6c2';
                  else if (line.type === 'stderr' || line.type === 'error') color = '#ef6464';
                  else if (line.type === 'success') color = '#35b779';

                  return (
                    <div
                      key={line.id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '10px',
                        lineHeight: 1.5,
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          color: 'var(--xivig-text-dim)',
                          fontSize: '11px',
                          fontFamily: 'var(--xivig-font-mono)',
                          userSelect: 'none',
                          flexShrink: 0,
                          width: '82px',
                          minWidth: '82px',
                          letterSpacing: '0.2px',
                        }}
                      >
                        {formatOutputTimestamp(line.timestamp)}
                      </span>
                      <pre
                        className="xivig-selectable"
                        style={{
                          margin: 0,
                          flex: 1,
                          color,
                          fontFamily: 'var(--xivig-font-mono)',
                          fontSize: '12px',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-all',
                          minWidth: 0,
                          userSelect: 'text',
                        }}
                      >
                        {renderAnsi(line.text, color)}
                      </pre>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Debug Console Surface */}
        {activeTab === 'debugConsole' && <DebugConsolePane />}
      </div>
    </div>
  );
};

const panelContainerStyle: React.CSSProperties = {
  backgroundColor: 'var(--xivig-statusbar)',
  borderTop: '1px solid var(--xivig-border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  transition: 'height 0.15s ease',
  flexShrink: 0,
};

const termMenuBtnStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '5px 12px',
  fontSize: '12px',
  color: '#e5e7eb',
  backgroundColor: 'transparent',
  border: 'none',
  cursor: 'pointer',
  textAlign: 'left',
};

const panelHeaderStyle: React.CSSProperties = {
  height: '32px',
  backgroundColor: 'var(--xivig-activity-bar)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '0 8px',
  borderBottom: '1px solid var(--xivig-border-subtle)',
  userSelect: 'none',
};

const tabsGroupStyle: React.CSSProperties = {
  display: 'flex',
  height: '100%',
};

const tabBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '0 14px',
  fontSize: '11.5px',
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
};

const actionsGroupStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  paddingRight: '6px',
};

const iconBtnStyle: React.CSSProperties = {
  padding: '4px 6px',
  borderRadius: '4px',
  color: 'var(--xivig-text-dim)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 0.12s ease',
};

const panelBodyStyle: React.CSSProperties = {
  flex: 1,
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
};

const emptyPanelContentStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '100%',
  padding: '16px',
};

const problemsContainerStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  backgroundColor: '#13151a',
};

const problemsSubHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '4px 10px',
  borderBottom: '1px solid var(--xivig-border-subtle)',
  backgroundColor: 'var(--xivig-statusbar)',
};

const filterBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  fontSize: '11px',
  padding: '2px 8px',
  borderRadius: '4px',
  cursor: 'pointer',
  border: 'none',
};

const fileGroupHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '4px 6px',
  cursor: 'pointer',
  borderRadius: '3px',
};

const problemRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '3px 8px',
  borderRadius: '3px',
  cursor: 'pointer',
  transition: 'background-color 0.1s',
};

const outputContainerStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  backgroundColor: '#13151a',
};

const outputSubHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '5px 12px',
  borderBottom: '1px solid var(--xivig-border-subtle)',
  backgroundColor: 'var(--xivig-statusbar)',
  flexShrink: 0,
};

const btnActionStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '3px 8px',
  borderRadius: '4px',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
  border: '1px solid var(--xivig-border-subtle)',
  backgroundColor: 'var(--xivig-surface)',
  color: 'var(--xivig-text)',
};

const outputTerminalAreaStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  overflowX: 'hidden',
  padding: '8px 12px',
  display: 'flex',
  flexDirection: 'column',
  gap: '3px',
};
