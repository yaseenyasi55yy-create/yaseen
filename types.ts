
export type BlockType = 'text' | 'h1' | 'h2' | 'bullet' | 'todo' | 'code';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  completed?: boolean;
}

export interface Note {
  id: string;
  parentId: string | null; // For nesting
  folderId: string | null;
  title: string;
  blocks: Block[];
  updatedAt: number;
  isFavorite: boolean;
}

export interface Folder {
  id: string;
  name: string;
  color?: string;
}

export type ViewMode = 'all' | 'favorites' | 'folder';
