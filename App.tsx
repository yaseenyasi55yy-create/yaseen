import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Plus, Search, Folder as FolderIcon, Star, Trash2, Sun, Moon, 
  ChevronLeft, Sparkles, Menu, X, StickyNote, Clock, Layers, 
  Zap, ChevronRight, CheckSquare, Type, List, Hash, Code, Square,
  Wand2
} from 'lucide-react';
import { Note, Folder, ViewMode, Block, BlockType } from './types';
import { aiAction } from './services/geminiService';

const App: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>(() => {
    const saved = localStorage.getItem('notely_v2_notes');
    if (saved) return JSON.parse(saved);
    return [];
  });
  
  const [folders, setFolders] = useState<Folder[]>(() => {
    const saved = localStorage.getItem('notely_v2_folders');
    return saved ? JSON.parse(saved) : [{ id: '1', name: 'Personal' }, { id: '2', name: 'Work' }];
  });

  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('theme') !== 'light');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Default closed on mobile
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState<string | null>(null);
  const [slashMenu, setSlashMenu] = useState<{ visible: boolean; x: number; y: number; blockId: string | null }>({ visible: false, x: 0, y: 0, blockId: null });

  // Responsive state for sidebar behavior
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsSidebarOpen(true);
      else setIsSidebarOpen(false);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => { localStorage.setItem('notely_v2_notes', JSON.stringify(notes)); }, [notes]);
  useEffect(() => { localStorage.setItem('notely_v2_folders', JSON.stringify(folders)); }, [folders]);
  useEffect(() => { document.documentElement.classList.toggle('dark', isDarkMode); localStorage.setItem('theme', isDarkMode ? 'dark' : 'light'); }, [isDarkMode]);

  const activeNote = useMemo(() => notes.find(n => n.id === activeNoteId), [notes, activeNoteId]);

  const filteredNotes = useMemo(() => {
    let result = notes.filter(n => !n.parentId);
    if (viewMode === 'favorites') result = notes.filter(n => n.isFavorite);
    else if (viewMode === 'folder' && activeFolderId) result = notes.filter(n => n.folderId === activeFolderId);
    
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = notes.filter(n => n.title.toLowerCase().includes(q) || n.blocks.some(b => b.content.toLowerCase().includes(q)));
    }
    return result.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notes, viewMode, activeFolderId, searchQuery]);

  const createNote = useCallback((parentId: string | null = null) => {
    const newNote: Note = {
      id: crypto.randomUUID(),
      parentId,
      folderId: activeFolderId,
      title: '',
      blocks: [{ id: crypto.randomUUID(), type: 'text', content: '' }],
      updatedAt: Date.now(),
      isFavorite: false,
    };
    setNotes(prev => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  }, [activeFolderId]);

  const updateNote = useCallback((id: string, updates: Partial<Note>) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, ...updates, updatedAt: Date.now() } : n));
  }, []);

  const updateBlock = (noteId: string, blockId: string, updates: Partial<Block>) => {
    setNotes(prev => prev.map(n => {
      if (n.id !== noteId) return n;
      return { ...n, blocks: n.blocks.map(b => b.id === blockId ? { ...b, ...updates } : b), updatedAt: Date.now() };
    }));
  };

  const addBlock = (noteId: string, afterBlockId: string, type: BlockType = 'text') => {
    setNotes(prev => prev.map(n => {
      if (n.id !== noteId) return n;
      const index = n.blocks.findIndex(b => b.id === afterBlockId);
      const newBlocks = [...n.blocks];
      newBlocks.splice(index + 1, 0, { id: crypto.randomUUID(), type, content: '' });
      return { ...n, blocks: newBlocks, updatedAt: Date.now() };
    }));
  };

  const deleteBlock = (noteId: string, blockId: string) => {
    setNotes(prev => prev.map(n => {
      if (n.id !== noteId || n.blocks.length <= 1) return n;
      return { ...n, blocks: n.blocks.filter(b => b.id !== blockId), updatedAt: Date.now() };
    }));
  };

  const handleAi = async (action: 'summarize' | 'rewrite' | 'bullets') => {
    if (!activeNote) return;
    setIsAiLoading(true);
    try {
      const fullText = activeNote.blocks.map(b => b.content).join('\n');
      const res = await aiAction(action, activeNote.title, fullText);
      setAiOutput(res);
    } catch (e: any) { alert(e.message); }
    finally { setIsAiLoading(false); }
  };

  const onKeyDown = (e: React.KeyboardEvent, block: Block) => {
    if (e.key === '/') {
      const rect = (e.target as HTMLElement).getBoundingClientRect();
      const x = Math.min(rect.left, window.innerWidth - 240); // Prevent overflow
      setSlashMenu({ visible: true, x, y: rect.bottom + window.scrollY, blockId: block.id });
    } else if (e.key === 'Enter' && !e.shiftKey && !slashMenu.visible) {
      e.preventDefault();
      addBlock(activeNoteId!, block.id);
    } else if (e.key === 'Backspace' && block.content === '' && activeNote!.blocks.length > 1) {
      e.preventDefault();
      deleteBlock(activeNoteId!, block.id);
    }
  };

  const changeBlockType = (type: BlockType) => {
    if (slashMenu.blockId) {
      updateBlock(activeNoteId!, slashMenu.blockId, { type });
      setSlashMenu({ ...slashMenu, visible: false });
    }
  };

  const subPages = useMemo(() => notes.filter(n => n.parentId === activeNoteId), [notes, activeNoteId]);

  return (
    <div className="flex flex-col h-screen w-full bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-500 overflow-hidden relative">
      
      {/* Header */}
      <header className="flex items-center justify-between px-4 lg:px-8 py-4 border-b border-zinc-100 dark:border-zinc-900 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-2xl z-[60]">
        <div className="flex items-center gap-3 lg:gap-6">
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-lg lg:hidden">
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2 select-none cursor-pointer" onClick={() => setActiveNoteId(null)}>
            <div className="p-1.5 bg-zinc-900 dark:bg-zinc-100 rounded-lg text-white dark:text-zinc-950">
              <StickyNote size={16} strokeWidth={2.5} />
            </div>
            <span className="font-black text-lg tracking-tighter hidden xs:block">Notely</span>
          </div>
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="hidden lg:block p-2 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-lg">
            <Menu size={16} />
          </button>
        </div>
        
        <div className="flex items-center gap-2 lg:gap-4 flex-1 justify-end max-w-3xl">
          <div className="relative w-full max-w-[140px] xs:max-w-[200px] lg:max-w-[300px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={12} />
            <input 
              type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 bg-zinc-100 dark:bg-zinc-900/50 border-none rounded-full text-[10px] lg:text-[11px] font-bold outline-none focus:ring-1 focus:ring-zinc-200 dark:focus:ring-zinc-800 transition-all"
            />
          </div>
          <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-full transition-all">
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile Sidebar Overlay */}
        {isSidebarOpen && window.innerWidth < 1024 && (
          <div className="fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-sm z-40 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
        )}

        {/* Sidebar */}
        <aside className={`
          fixed lg:static inset-y-0 left-0 z-50 lg:z-30
          ${isSidebarOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0 lg:w-0'} 
          transition-all duration-300 border-r border-zinc-100 dark:border-zinc-900 bg-white dark:bg-zinc-950 lg:bg-zinc-50/30 lg:dark:bg-zinc-950/50 flex flex-col overflow-hidden
        `}>
          <div className="p-6">
            <button onClick={() => createNote()} className="w-full flex items-center justify-center gap-2 py-3 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg">
              <Plus size={14} strokeWidth={3} /> New Page
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-4 space-y-6">
            <div className="space-y-1">
              <button onClick={() => { setViewMode('all'); setActiveFolderId(null); if(window.innerWidth < 1024) setIsSidebarOpen(false); }} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[11px] font-bold ${viewMode === 'all' && !activeFolderId ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm' : 'text-zinc-400'}`}>
                <Layers size={14} /> Universe
              </button>
              <button onClick={() => { setViewMode('favorites'); if(window.innerWidth < 1024) setIsSidebarOpen(false); }} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[11px] font-bold ${viewMode === 'favorites' ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm' : 'text-zinc-400'}`}>
                <Star size={14} /> Starred
              </button>
            </div>
            <div>
              <span className="px-3 text-[9px] font-black uppercase tracking-widest text-zinc-400">Collections</span>
              <div className="mt-2 space-y-0.5">
                {folders.map(f => (
                  <button key={f.id} onClick={() => { setViewMode('folder'); setActiveFolderId(f.id); if(window.innerWidth < 1024) setIsSidebarOpen(false); }} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[11px] font-bold ${activeFolderId === f.id ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm' : 'text-zinc-400'}`}>
                    <FolderIcon size={14} className="opacity-40" /> {f.name}
                  </button>
                ))}
              </div>
            </div>
          </nav>
        </aside>

        {/* Page List - Hidden on mobile when editor is open */}
        <section className={`
          ${activeNoteId ? 'hidden lg:flex' : 'flex'} 
          flex-col w-full lg:w-[320px] border-r border-zinc-100 dark:border-zinc-900 bg-white dark:bg-zinc-950 overflow-hidden
        `}>
          <div className="p-4 lg:p-6 pb-2 flex items-center justify-between">
            <h2 className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Pages</h2>
            <div className="px-2 py-0.5 bg-zinc-50 dark:bg-zinc-900 text-[10px] font-black text-zinc-400 rounded-lg">{filteredNotes.length}</div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 lg:p-4 space-y-2">
            {filteredNotes.map(n => (
              <button key={n.id} onClick={() => setActiveNoteId(n.id)} className={`w-full text-left p-4 rounded-xl transition-all ${activeNoteId === n.id ? 'bg-zinc-50 dark:bg-zinc-900' : 'hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30'}`}>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-sm lg:text-xs truncate text-zinc-800 dark:text-zinc-200">{n.title || 'Untitled'}</h3>
                  {n.isFavorite && <Star size={10} className="fill-current text-zinc-400" />}
                </div>
                <p className="text-[10px] text-zinc-400 line-clamp-1">{n.blocks[0]?.content || 'Empty page'}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Editor - Shown on mobile only when a note is active */}
        <main className={`
          ${activeNoteId ? 'flex' : 'hidden lg:flex'} 
          flex-1 flex-col h-full bg-white dark:bg-zinc-950 overflow-hidden relative
        `}>
          {activeNote ? (
            <div className="flex flex-col h-full animate-in fade-in duration-500 overflow-y-auto">
              {/* Toolbar */}
              <div className="px-4 lg:px-8 py-3 flex items-center justify-between border-b border-zinc-50 dark:border-zinc-900 sticky top-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-10">
                <div className="flex items-center gap-2 lg:gap-4 overflow-x-auto no-scrollbar">
                  <button onClick={() => setActiveNoteId(null)} className="lg:hidden p-2 -ml-2 text-zinc-400"><ChevronLeft size={20} /></button>
                  <button onClick={() => updateNote(activeNote.id, { isFavorite: !activeNote.isFavorite })} className={activeNote.isFavorite ? 'text-zinc-950 dark:text-white' : 'text-zinc-300'}>
                    <Star size={18} fill={activeNote.isFavorite ? 'currentColor' : 'none'} />
                  </button>
                  <div className="flex gap-1">
                    {['summarize', 'rewrite'].map((action) => (
                      <button 
                        key={action}
                        onClick={() => handleAi(action as any)}
                        disabled={isAiLoading}
                        className="whitespace-nowrap px-3 py-1 bg-zinc-50 dark:bg-zinc-900 text-[9px] font-black uppercase tracking-tighter rounded-full border border-zinc-100 dark:border-zinc-800 flex items-center gap-1"
                      >
                        <Wand2 size={10} /> {action}
                      </button>
                    ))}
                  </div>
                </div>
                <button onClick={() => { if(confirm('Delete page?')) { setNotes(notes.filter(n => n.id !== activeNote.id)); setActiveNoteId(null); } }} className="text-zinc-300 hover:text-red-500 p-2"><Trash2 size={16} /></button>
              </div>

              {/* Editor Canvas */}
              <div className="flex-1 max-w-[800px] mx-auto w-full px-6 py-10 lg:py-20 space-y-8 lg:space-y-10">
                {aiOutput && (
                  <div className="p-6 lg:p-8 bg-zinc-50 dark:bg-zinc-900 rounded-3xl relative animate-in slide-in-from-top-4">
                    <div className="flex items-center gap-2 mb-3 text-[9px] font-black uppercase tracking-widest text-zinc-400"><Sparkles size={12} /> AI Workspace</div>
                    <p className="text-xs lg:text-sm font-medium italic text-zinc-700 dark:text-zinc-300 leading-relaxed">{aiOutput}</p>
                    <button onClick={() => setAiOutput(null)} className="absolute top-4 right-4 text-zinc-300"><X size={14} /></button>
                  </div>
                )}

                <div className="space-y-4">
                  <input 
                    type="text" placeholder="Page Title" value={activeNote.title} 
                    onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                    className="w-full text-4xl lg:text-5xl font-black tracking-tighter bg-transparent border-none outline-none placeholder:text-zinc-100 dark:placeholder:text-zinc-900"
                  />
                  
                  <div className="space-y-1 pt-4 lg:pt-8 min-h-[50vh]">
                    {activeNote.blocks.map(block => (
                      <div key={block.id} className="group relative flex items-start gap-2 py-0.5">
                        {block.type === 'todo' && (
                          <button 
                            onClick={() => updateBlock(activeNote.id, block.id, { completed: !block.completed })}
                            className="mt-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white touch-none"
                          >
                            {block.completed ? <CheckSquare size={18} className="text-zinc-950 dark:text-white" /> : <Square size={18} />}
                          </button>
                        )}
                        {block.type === 'bullet' && <div className="mt-2.5 w-1.5 h-1.5 rounded-full bg-zinc-300 flex-shrink-0" />}
                        
                        <div className="flex-1">
                          <textarea
                            value={block.content}
                            onChange={(e) => updateBlock(activeNote.id, block.id, { content: e.target.value })}
                            onKeyDown={(e) => onKeyDown(e, block)}
                            placeholder={block.content === '' ? 'Type "/"' : ''}
                            className={`
                              w-full bg-transparent border-none outline-none resize-none font-medium leading-relaxed block py-1
                              ${block.type === 'h1' ? 'text-2xl lg:text-3xl font-black' : ''}
                              ${block.type === 'h2' ? 'text-lg lg:text-xl font-bold' : ''}
                              ${block.type === 'code' ? 'font-mono text-xs bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-xl border border-zinc-100 dark:border-zinc-800' : 'text-sm lg:text-base'}
                              ${block.type === 'todo' && block.completed ? 'line-through text-zinc-400' : ''}
                            `}
                            rows={block.content.split('\n').length || 1}
                          />
                        </div>
                        <button onClick={() => deleteBlock(activeNote.id, block.id)} className="lg:opacity-0 group-hover:opacity-100 p-1 text-zinc-300 hover:text-red-400 transition-opacity"><X size={14} /></button>
                      </div>
                    ))}
                  </div>

                  {/* Sub-pages */}
                  <div className="mt-12 lg:mt-20 pt-10 border-t border-zinc-50 dark:border-zinc-900">
                    <div className="flex items-center justify-between mb-4 lg:mb-6">
                      <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Sub-pages</span>
                      <button onClick={() => createNote(activeNote.id)} className="text-[10px] font-black uppercase text-zinc-950 dark:text-white flex items-center gap-1 hover:underline"><Plus size={12} /> New</button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-4 pb-20">
                      {subPages.map(sp => (
                        <button key={sp.id} onClick={() => setActiveNoteId(sp.id)} className="flex items-center gap-3 p-4 bg-zinc-50 dark:bg-zinc-900/40 rounded-2xl border border-zinc-100 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-600 transition-all text-left">
                          <StickyNote size={14} className="text-zinc-400" />
                          <span className="text-xs font-bold truncate">{sp.title || 'Untitled'}</span>
                          <ChevronRight size={14} className="ml-auto text-zinc-300" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 lg:p-8 text-center bg-zinc-50/10 dark:bg-zinc-950">
               <div className="mb-8 lg:mb-12 p-10 lg:p-14 bg-white dark:bg-zinc-900 rounded-[44px] border border-zinc-100 dark:border-zinc-800 shadow-2xl shadow-zinc-950/5">
                 <Zap size={48} lg:size={64} strokeWidth={1} className="text-zinc-200 dark:text-zinc-800 animate-pulse" />
               </div>
               <h2 className="text-sm font-black uppercase tracking-[0.5em] text-zinc-950 dark:text-white">Empty Space</h2>
               <p className="text-[10px] lg:text-[11px] mt-4 max-w-[240px] font-bold text-zinc-400 uppercase leading-loose tracking-widest">Select an entry or initialize a new project stream.</p>
               <button onClick={() => createNote()} className="mt-10 lg:mt-14 px-10 lg:px-12 py-3 lg:py-4 bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 rounded-2xl font-black text-[10px] lg:text-[11px] uppercase tracking-widest shadow-xl">Initialize Page</button>
            </div>
          )}
        </main>
      </div>

      {/* Slash Menu */}
      {slashMenu.visible && (
        <div 
          className="fixed z-[100] w-48 lg:w-56 bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-100 dark:border-zinc-800 p-2 animate-in zoom-in-95"
          style={{ 
            top: Math.min(slashMenu.y, window.innerHeight - 300), 
            left: slashMenu.x 
          }}
          onMouseLeave={() => setSlashMenu({ ...slashMenu, visible: false })}
        >
          <span className="block px-3 py-1 text-[9px] font-black text-zinc-400 uppercase tracking-widest mb-1">Blocks</span>
          {[
            { id: 'text', icon: <Type size={14} />, label: 'Text' },
            { id: 'h1', icon: <Hash size={14} />, label: 'H1' },
            { id: 'h2', icon: <Hash size={14} />, label: 'H2' },
            { id: 'bullet', icon: <List size={14} />, label: 'List' },
            { id: 'todo', icon: <CheckSquare size={14} />, label: 'To-do' },
            { id: 'code', icon: <Code size={14} />, label: 'Code' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => changeBlockType(item.id as BlockType)}
              className="w-full flex items-center gap-3 px-3 py-2 text-[11px] font-bold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl transition-all"
            >
              <div className="w-8 h-8 flex items-center justify-center bg-zinc-100 dark:bg-zinc-950 rounded-lg">{item.icon}</div>
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default App;